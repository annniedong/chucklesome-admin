import { createClient } from '@/utils/supabase/server'
import {
  describeAction,
  isAction,
  isReadTool,
  isWorkflowId,
  sanitizeMessages,
  systemPrompt,
  validateAction,
  validateFill,
  workflowMentioned,
  type AssistantReply,
  type FillOffer,
  type PendingAction,
} from '@/lib/assistant'
import { sanitizePicks } from '@/lib/picks'
import {
  AssistantError,
  buildFillOffer,
  generate,
  runAction,
  runReadTool,
  textOf,
  toContents,
  type Content,
} from '@/utils/assistant-server'

export const maxDuration = 60

// Model turns allowed per question: enough to look something up and follow up once or twice.
const MAX_TURNS = 5

type Body = { messages?: unknown; pathname?: unknown; taskId?: unknown; picks?: unknown; confirm?: { name?: unknown; args?: unknown } }

function json(body: AssistantReply | { error: string }, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  let body: Body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid request.' }, 400)
  }

  // Same rule as the rest of the console: signed in, and a superadmin.
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return json({ error: 'Please sign in again.' }, 401)
  const { data: profile } = await db.from('profiles').select('is_superadmin, first_name').eq('id', user.id).maybeSingle()
  if (!profile?.is_superadmin) return json({ error: 'Superadmin access is required.' }, 403)

  const messages = sanitizeMessages(body.messages)
  if (!messages.length) return json({ error: 'Ask a question first.' }, 400)
  const pathname = typeof body.pathname === 'string' && body.pathname.startsWith('/') ? body.pathname.slice(0, 200) : undefined
  const taskId = isWorkflowId(body.taskId) ? body.taskId : undefined
  const system = systemPrompt({ pathname, firstName: profile.first_name, now: new Date(), taskId, picks: sanitizePicks(body.picks) })

  try {
    // The admin pressed Confirm on an action the assistant proposed.
    if (body.confirm) {
      const name = typeof body.confirm.name === 'string' ? body.confirm.name : ''
      const valid = validateAction(name, body.confirm.args)
      if (!isAction(name) || !valid.ok) return json({ error: valid.ok ? 'That action is not available.' : valid.error }, 400)
      const result = await runAction(db, user.id, name, valid.args)
      const note = `(Console note, not from the admin: the admin confirmed "${describeAction(name, valid.args).summary}" and it ran. Result: ${JSON.stringify(result)}. Tell the admin what happened in one or two sentences, with a link if useful.)`
      const reply = await generate(system, [...toContents(messages), { role: 'user', parts: [{ text: note }] }], false)
        .then((r) => textOf(r.content))
        .catch(() => '')
      return json({ reply: reply || 'Done.' })
    }

    const contents: Content[] = toContents(messages)
    let startTask: string | undefined
    let model: string | undefined
    let pending: PendingAction | undefined
    let fill: FillOffer | undefined
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      // Let the last turn answer in words rather than call more tools.
      const result = await generate(system, contents, turn < MAX_TURNS - 1, model)
      const content = result.content
      model = result.model
      const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall!)
      if (!calls.length) {
        const reply = textOf(content) || (pending ? 'I can do that. Please confirm:' : 'Sorry, I don’t have an answer for that.')
        // A filled-in page is more specific than a whole task, so offer only that.
        return json({ reply, pending, fill, startTask: fill ? startTask : (startTask ?? workflowMentioned(reply)) })
      }

      contents.push(content)
      const responses = await Promise.all(
        calls.map(async (call) => {
          let response: Record<string, unknown>
          if (isReadTool(call.name)) {
            response = await runReadTool(db, call.name, call.args).catch((error: unknown) => ({
              error: error instanceof Error ? error.message : 'The lookup failed.',
            }))
          } else if (call.name === 'start_task' && isWorkflowId(call.args?.workflow_id)) {
            startTask = call.args.workflow_id
            response = { shown: 'The admin now sees a "Start this task" button.' }
          } else if (call.name === 'open_filled_in') {
            const valid = validateFill(call.args)
            if (!valid.ok) response = { error: valid.error }
            else {
              try {
                fill = await buildFillOffer(db, valid.args.page, valid.args.values)
                response = { shown: `The admin now sees a button: "${fill.label}". Nothing runs until they use the page.` }
              } catch (error) {
                response = { error: error instanceof Error ? error.message : 'Could not prepare that page.' }
              }
            }
          } else if (isAction(call.name)) {
            // A data-changing tool is never run here. The first valid one becomes a
            // confirm card for the admin, and the model finishes its answer around it.
            const valid = validateAction(call.name, call.args)
            if (!valid.ok) response = { error: valid.error }
            else if (pending) response = { error: 'Only one change can wait for confirmation at a time. Mention the rest in words.' }
            else {
              pending = { name: call.name, args: valid.args, ...describeAction(call.name, valid.args) }
              response = {
                status: 'Not done yet. The admin now sees a confirm card with this summary and must press it.',
                summary: pending.summary,
              }
            }
          } else {
            response = { error: 'Unknown tool.' }
          }
          return { functionResponse: { name: call.name, response } }
        }),
      )
      contents.push({ role: 'user', parts: responses })
    }
    return json({
      reply: pending ? 'Please confirm:' : 'That took too many steps. Try asking a more specific question.',
      pending,
      fill,
      startTask,
    })
  } catch (error) {
    if (error instanceof AssistantError) return json({ error: error.message }, error.status)
    console.error('Assistant error', error)
    return json({ error: 'Something went wrong. Try again.' }, 500)
  }
}
