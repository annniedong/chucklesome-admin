// What an admin has picked while working through a task (a study, an image set, a
// humor flavor), and which pages can be opened with those already selected.

export const PICK_KINDS = ['study', 'imageSet', 'flavor'] as const
export type PickKind = (typeof PICK_KINDS)[number]

export const PICK_LABELS: Record<PickKind, string> = { study: 'Study', imageSet: 'Image set', flavor: 'Flavor' }

export type Pick = { id: number; label: string }
export type Picks = Partial<Record<PickKind, Pick>>

// Choices to apply to a page. A flavor of 0 means the current humor mix.
export type FillValues = Partial<Record<PickKind, number>>

export const FILL_PAGES = {
  generate_captions: { label: 'Generate captions', href: '/study/generate-captions', accepts: ['study', 'imageSet', 'flavor'] },
  caption_mappings: { label: 'Caption mappings', href: '/study-caption-mappings', accepts: ['study'] },
  study_wizard: { label: 'Study wizard', href: '/study/wizard', accepts: ['imageSet', 'flavor'] },
} as const satisfies Record<string, { label: string; href: string; accepts: readonly PickKind[] }>

export type FillPage = keyof typeof FILL_PAGES

export function isFillPage(value: unknown): value is FillPage {
  return typeof value === 'string' && Object.hasOwn(FILL_PAGES, value)
}

/** Accepts anything (stored JSON, a request body) and keeps only well-formed picks. */
export function sanitizePicks(raw: unknown): Picks {
  const out: Picks = {}
  if (!raw || typeof raw !== 'object') return out
  for (const kind of PICK_KINDS) {
    const pick = (raw as Record<string, unknown>)[kind] as Partial<Pick> | undefined
    if (pick && Number.isInteger(pick.id) && (pick.id as number) > 0 && typeof pick.label === 'string' && pick.label.trim()) {
      out[kind] = { id: pick.id as number, label: pick.label.trim().slice(0, 120) }
    }
  }
  return out
}
