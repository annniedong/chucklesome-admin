import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { applyUpdateAuditFields } from '@/utils/supabase/audit'
import { quickStudyJobApi } from '@/utils/quick-study-job-api'
import {
  ACTION_TOOLS,
  FILL_TOOL,
  READ_TOOLS,
  START_TASK_TOOL,
  countMetric,
  readToolArgs,
  type ActionName,
  type ChatMessage,
  type FillOffer,
  type ReadToolName,
  type ToolDef,
} from '@/lib/assistant'
import { FILL_PAGES, PICK_LABELS, type FillPage, type FillValues } from '@/lib/picks'
import type { CaptionJobDetail, CaptionJobList } from '@/types/caption-job'
import type { DataHealthFinding } from '@/types/data-health'
import type { ExternalImageReplacementJobs } from '@/types/external-image-replacement-job'

type Db = SupabaseClient<Database>

export class AssistantError extends Error {
  constructor(
    message: string,
    readonly status = 500,
  ) {
    super(message)
  }
}

// ---------------------------------------------------------------------------
// Gemini

type Part = {
  text?: string
  functionCall?: { name: string; args?: Record<string, unknown> }
  functionResponse?: { name: string; response: Record<string, unknown> }
  thought?: boolean
  thoughtSignature?: string
}
export type Content = { role: 'user' | 'model'; parts: Part[] }

function declaration(tool: ToolDef) {
  const names = Object.keys(tool.params)
  return {
    name: tool.name,
    description: tool.description,
    // Gemini rejects an OBJECT schema with no properties, so tools without inputs omit it.
    ...(names.length
      ? { parameters: { type: 'OBJECT', properties: tool.params, ...(tool.required ? { required: tool.required } : {}) } }
      : {}),
  }
}

export const TOOL_DECLARATIONS = [...Object.values(READ_TOOLS), START_TASK_TOOL, FILL_TOOL, ...Object.values(ACTION_TOOLS)].map(declaration)

export function toContents(messages: ChatMessage[]): Content[] {
  return messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }))
}

export function geminiConfigured() {
  return !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY)
}

// Fast model first; the next one is used when a model is busy, retired or slow.
// ASSISTANT_MODEL (comma-separated) overrides the list.
export function modelList(): string[] {
  const configured = (process.env.ASSISTANT_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return configured.length ? configured : ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
}

// Errors where another model may still answer: busy, rate-limited, retired, or a server fault.
const TRY_NEXT = new Set([404, 429, 500, 502, 503, 504])

/**
 * One model turn. Returns the model's content (text and/or function calls) and the
 * model that answered. Pass that model back as `prefer` on the next turn of the same
 * question: a model's function calls carry signatures only it can read.
 */
export async function generate(
  system: string,
  contents: Content[],
  withTools: boolean,
  prefer?: string,
): Promise<{ content: Content; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY
  if (!apiKey) throw new AssistantError('The help assistant is not set up yet: the server has no GEMINI_API_KEY.', 503)
  const models = prefer ? [prefer] : modelList()
  let busy = false
  const started = Date.now()
  // "High demand" errors are usually brief, so try the whole list once more after a
  // short pause, unless the first pass was already slow.
  for (const [attempt, model] of [...models, ...models].entries()) {
    if (attempt === models.length) {
      if (!busy || Date.now() - started > 10_000) break
      await new Promise((resolve) => setTimeout(resolve, 2_000))
    }
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      // The key goes in a header, not the URL, so it stays out of request logs.
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(withTools ? { tools: [{ functionDeclarations: TOOL_DECLARATIONS }] } : {}),
        // Short help answers do not need long reasoning, and low thinking keeps replies quick.
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: 'low' } },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    }).catch((error: unknown) => {
      console.error('Assistant model unreachable', model, error instanceof Error ? error.name : error)
      return null
    })
    if (!response) {
      busy = true
      continue
    }
    const body = (await response.json().catch(() => null)) as {
      candidates?: { content?: Content; finishReason?: string }[]
      error?: { message?: string }
    } | null
    if (!response.ok) {
      console.error('Assistant model error', model, response.status, body?.error?.message)
      if (TRY_NEXT.has(response.status)) {
        busy ||= response.status === 429 || response.status === 503
        continue
      }
      throw new AssistantError('The assistant could not answer that. Try again.', 502)
    }
    const content = body?.candidates?.[0]?.content
    if (!content?.parts?.length) {
      const reason = body?.candidates?.[0]?.finishReason
      throw new AssistantError(reason === 'SAFETY' ? 'The assistant could not answer that question.' : 'The assistant returned an empty answer. Try again.', 502)
    }
    return { content: { role: 'model', parts: content.parts }, model }
  }
  throw new AssistantError(
    busy ? 'The assistant is busy right now. Try again in a minute.' : 'The assistant is unavailable right now. Try again later.',
    503,
  )
}

export function textOf(content: Content): string {
  return content.parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim()
}

// ---------------------------------------------------------------------------
// Read tools. Every query runs with the admin's own session, so row-level
// security decides what the assistant can see. Results leave out user ids and
// emails: the model does not need them.

function clip(value: unknown, length = 300) {
  return typeof value === 'string' && value.length > length ? `${value.slice(0, length)}…` : value
}

export async function runReadTool(db: Db, name: ReadToolName, rawArgs: unknown): Promise<Record<string, unknown>> {
  switch (name) {
    case 'get_data_health': {
      const { data, error } = await db.from('data_health_findings' as never).select('*').order('check_key')
      if (error) throw new Error(`Could not load data health: ${error.message}`)
      const rows = (data ?? []) as unknown as DataHealthFinding[]
      if (!rows.length) return { note: 'No checks have run yet.', page: '/overview' }
      return {
        checked_at: rows.map((r) => r.checked_at).sort().at(-1),
        last_run: rows[0]?.run_source ?? 'nightly',
        nightly_schedule: 'Every day at 07:00 UTC',
        checks: rows.map((r) => ({
          check: r.check_key,
          passing: r.affected_count === 0,
          affected: r.affected_count,
          severity: r.affected_count ? r.severity : undefined,
          summary: r.title,
          why_it_matters: r.why_it_matters,
          how_checked: clip(r.detail, 400),
          fix: r.affected_count ? { label: r.fix_label ?? 'Fix', page: r.fix_path } : undefined,
          open_since: r.first_seen_at ?? undefined,
          examples: r.affected_count ? r.sample_ids.slice(0, 3) : undefined,
        })),
      }
    }
    case 'list_caption_jobs': {
      const args = readToolArgs(name, rawArgs) as { status?: string; days: number }
      const { data, error } = await db.rpc('admin_list_caption_jobs', {
        p_since: new Date(Date.now() - args.days * 86_400_000).toISOString(),
        p_status: args.status,
        p_search: '',
        p_offset: 0,
        p_limit: 10,
      })
      if (error) throw new Error(`Could not load caption jobs: ${error.message}`)
      const list = data as unknown as CaptionJobList
      return {
        days: args.days,
        counts: list.counts,
        matching: list.filtered_count,
        jobs: list.jobs.map((j) => ({
          id: j.id,
          page: `/caption-job/${j.id}`,
          status: j.status,
          created_at: j.created_at,
          tasks: j.task_count,
          completed_tasks: j.completed_tasks,
          failed_tasks: j.failed_tasks,
          retrying_tasks: j.retrying_tasks,
          captions_written: j.caption_count,
        })),
        list_page: '/caption-jobs',
      }
    }
    case 'get_caption_job': {
      const { job_id } = readToolArgs(name, rawArgs) as { job_id: string }
      if (!/^[0-9a-f-]{36}$/i.test(job_id)) return { error: 'That is not a valid job id.' }
      const { data, error } = await db.rpc('admin_get_caption_job', { p_job_id: job_id.toLowerCase() })
      if (error) throw new Error(`Could not load the caption job: ${error.message}`)
      const job = data as unknown as CaptionJobDetail | null
      if (!job) return { error: 'No caption job has that id.' }
      const byStatus: Record<string, number> = {}
      for (const t of job.tasks) byStatus[t.status] = (byStatus[t.status] ?? 0) + 1
      return {
        id: job.id,
        page: `/caption-job/${job.id}`,
        created_at: job.created_at,
        study: job.study_id ? { id: job.study_id, page: `/study/${job.study_id}` } : undefined,
        tasks_by_status: byStatus,
        failed_tasks: job.tasks
          .filter((t) => t.status === 'failed' || t.error)
          .slice(0, 5)
          .map((t) => ({
            status: t.status,
            humor_flavor: t.humor_flavor_slug ?? t.humor_flavor_id,
            attempts: t.attempts,
            steps_done: `${t.completed_steps} of ${t.total_steps}`,
            error: clip(t.error),
          })),
      }
    }
    case 'find_studies': {
      const { search } = readToolArgs(name, rawArgs) as { search: string }
      let query = db
        .from('studies')
        .select('id, slug, description, is_hidden, is_private, start_datetime_utc, end_datetime_utc, created_datetime_utc')
        .order('created_datetime_utc', { ascending: false })
        .limit(15)
      // Strip characters that have meaning in a PostgREST filter.
      const safe = search.replace(/[,()*%\\]/g, ' ').trim()
      if (safe) query = query.or(`slug.ilike.*${safe}*,description.ilike.*${safe}*`)
      const { data, error } = await query
      if (error) throw new Error(`Could not load studies: ${error.message}`)
      return {
        studies: (data ?? []).map((s) => ({
          id: s.id,
          page: `/study/${s.id}`,
          slug: s.slug,
          description: clip(s.description, 160),
          hidden: s.is_hidden,
          private: s.is_private,
          starts: s.start_datetime_utc,
          ends: s.end_datetime_utc,
        })),
        list_page: '/studies',
      }
    }
    case 'find_image_sets':
    case 'find_flavors': {
      const { search } = readToolArgs(name, rawArgs) as { search: string }
      const table = name === 'find_image_sets' ? 'study_image_sets' : 'humor_flavors'
      let query = db.from(table).select('id, slug, description, created_datetime_utc').order('created_datetime_utc', { ascending: false }).limit(15)
      const safe = search.replace(/[,()*%\\]/g, ' ').trim()
      if (safe) query = query.or(`slug.ilike.*${safe}*,description.ilike.*${safe}*`)
      const { data, error } = await query
      if (error) throw new Error(`Could not load ${name === 'find_image_sets' ? 'image sets' : 'flavors'}: ${error.message}`)
      return {
        results: (data ?? []).map((row) => ({ id: row.id, name: row.slug, description: clip(row.description, 160), created: row.created_datetime_utc })),
        list_page: name === 'find_image_sets' ? '/study-image-sets' : '/humor-flavors',
      }
    }
    case 'list_image_replacement_jobs': {
      const { status } = readToolArgs(name, rawArgs) as { status?: string }
      const params = new URLSearchParams({ offset: '0', mine: 'false' })
      if (status) params.set('status', status)
      const result = (await quickStudyJobApi(`?${params}`, undefined, 'external-image-replacement-jobs')) as ExternalImageReplacementJobs
      return {
        counts: result.counts,
        jobs: result.jobs.slice(0, 10).map((j) => ({
          id: j.id,
          status: j.status,
          attempts: j.attempts,
          error: clip(j.error),
          can_retry: j.can_retry,
          image_page: `/image/${j.image_id}`,
          updated_at: j.updated_at,
        })),
        list_page: '/external-image-replacement-jobs',
      }
    }
    case 'count_records': {
      const { metric: id, days } = readToolArgs(name, rawArgs) as { metric: string; days?: number }
      const metric = countMetric(id)
      if (!metric) return { error: 'Unknown metric.' }
      let query = db.from(metric.table as never).select('*', { count: 'exact', head: true })
      if (days) query = query.gte(metric.timeColumn as never, new Date(Date.now() - days * 86_400_000).toISOString() as never)
      const { count, error } = await query
      if (error) throw new Error(`Could not count ${metric.label.toLowerCase()}: ${error.message}`)
      return { metric: metric.label, count: count ?? 0, period: days ? `last ${days} days` : 'all time', page: metric.href }
    }
  }
}

// ---------------------------------------------------------------------------
// Actions. Only called after the admin pressed Confirm, with validated arguments.

export async function runAction(db: Db, userId: string, name: ActionName, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  switch (name) {
    case 'run_data_health_check': {
      const { error } = await db.rpc('run_data_health_checks' as never)
      if (error) throw new AssistantError(`The checks could not run: ${error.message}`)
      const health = await runReadTool(db, 'get_data_health', {})
      const checks = (health.checks as { passing: boolean; summary: string }[] | undefined) ?? []
      return {
        done: true,
        passing: checks.filter((c) => c.passing).length,
        total: checks.length,
        problems: checks.filter((c) => !c.passing).map((c) => c.summary),
        page: '/overview',
      }
    }
    case 'set_study_visibility': {
      const { data, error } = await db
        .from('studies')
        .update(applyUpdateAuditFields({ is_hidden: args.hidden as boolean }, userId))
        .eq('id', args.study_id as number)
        .select('id, slug, is_hidden')
        .maybeSingle()
      if (error) throw new AssistantError(`The study could not be updated: ${error.message}`)
      if (!data) throw new AssistantError(`There is no study ${args.study_id}.`, 404)
      return { done: true, study: data.id, slug: data.slug, hidden: data.is_hidden, page: `/study/${data.id}` }
    }
    case 'retry_image_replacement_job': {
      try {
        await quickStudyJobApi(`/${args.job_id}/retry`, {}, 'external-image-replacement-jobs')
      } catch (error) {
        throw new AssistantError(`The job could not be retried: ${error instanceof Error ? error.message : 'unknown error'}`)
      }
      return { done: true, job: args.job_id, page: '/external-image-replacement-jobs' }
    }
  }
}

// ---------------------------------------------------------------------------
// Filling in a page. Looks up each chosen record, so the button names real things
// and the model hears about an id that does not exist.

const FILL_TABLES = { study: 'studies', imageSet: 'study_image_sets', flavor: 'humor_flavors' } as const

export async function buildFillOffer(db: Db, page: FillPage, values: FillValues): Promise<FillOffer> {
  const names: string[] = []
  for (const kind of Object.keys(values) as (keyof FillValues)[]) {
    const id = values[kind]!
    if (kind === 'flavor' && id === 0) {
      names.push('current humor mix')
      continue
    }
    const { data, error } = await db.from(FILL_TABLES[kind]).select('id, slug').eq('id', id).maybeSingle()
    if (error) throw new Error(`Could not check that ${PICK_LABELS[kind].toLowerCase()}: ${error.message}`)
    if (!data) throw new Error(`There is no ${PICK_LABELS[kind].toLowerCase()} with id ${id}.`)
    names.push(`${PICK_LABELS[kind].toLowerCase()} ${data.slug || id}`)
  }
  return { page, values, label: `Open ${FILL_PAGES[page].label} with ${names.join(', ')}` }
}
