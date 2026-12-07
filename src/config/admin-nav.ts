import {
  Bot,
  Images,
  FlaskConical,
  Activity,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

// The single source of truth for the admin console's navigation. The sidebar,
// the ⌘K search and the Overview launchpad are all generated from SECTIONS, so a
// tool added here shows up in all three and cannot be forgotten.

export type NavItem = {
  label: string
  href: string
  // One line that says what the page is for. Shown on the Overview launchpad.
  description: string
  // Also reachable from the sidebar, but a filtered view of another page.
  view?: boolean
  // Small heading the sidebar shows above this item and the ones after it.
  group?: string
  // Shorter name for the sidebar, where the group heading supplies the context
  // ("Questions" under "Participant questions"). Search and the Overview use label.
  sidebarLabel?: string
}

export type WorkflowStep = {
  label: string
  href: string
  // What the admin does on this page, as one short sentence.
  does: string
}

export type Workflow = {
  // Stable id, remembered while an admin works through the task.
  id: string
  label: string
  description: string
  // What the admin has once the last step is done.
  outcome: string
  steps: WorkflowStep[]
}

export type NavSection = {
  id: string
  label: string
  summary: string
  icon: LucideIcon
  items: NavItem[]
  workflows?: Workflow[]
}

export const SECTIONS: NavSection[] = [
  {
    id: 'content',
    label: 'Content',
    summary: 'Images, captions and the communities they belong to.',
    icon: Images,
    items: [
      { group: 'Images', label: 'All images', href: '/images', description: 'Browse every image, common-use and user-uploaded.' },
      { label: 'Common-use images', sidebarLabel: 'Common-use', href: '/images/common-use', view: true, description: 'Only the shared, curated images.' },
      { label: 'User uploads', href: '/images/user-uploaded', view: true, description: 'Only images uploaded by users.' },
      { label: 'Upload images', href: '/common-use/upload', description: 'Add new common-use images, with duplicate checking.' },
      { label: 'Image categories', sidebarLabel: 'Categories', href: '/image-categories', description: 'Organize images into categories.' },
      { label: 'Image replacement jobs', sidebarLabel: 'Replacement jobs', href: '/external-image-replacement-jobs', description: 'Track externally hosted images being re-hosted.' },
      { group: 'Captions', label: 'Captions', sidebarLabel: 'All captions', href: '/captions', description: 'Search and review every caption.' },
      { label: 'Caption examples', sidebarLabel: 'Examples', href: '/caption-examples', description: 'Example captions that steer the AI.' },
      { group: 'Communities', label: 'Communities', sidebarLabel: 'All communities', href: '/communities', description: 'The communities that use Crackd.' },
      { label: 'Community contexts', sidebarLabel: 'Contexts', href: '/community-contexts', description: 'Background context each community supplies.' },
      { label: 'Context tags', href: '/community-context-tags', description: 'Tags that group community contexts.' },
    ],
    workflows: [
      {
        id: 'add-images',
        label: 'Add new images',
        description: 'Upload, categorise, then check the captions they produce.',
        outcome: 'New images in the right categories, with captions you have read.',
        steps: [
          { label: 'Upload', href: '/common-use/upload', does: 'Upload the image files. Exact duplicates are caught and reused.' },
          { label: 'Categorise', href: '/image-categories', does: 'Put the new images into the right categories.' },
          { label: 'Review captions', href: '/captions', does: 'Read the captions the AI wrote for them.' },
        ],
      },
    ],
  },
  {
    id: 'ai-humor',
    label: 'AI & Humor',
    summary: 'How captions are written: flavors, prompts, models and vocabulary.',
    icon: Bot,
    items: [
      { group: 'Humor', label: 'Humor flavors', sidebarLabel: 'Flavors', href: '/humor-flavors', description: 'Flavors and the steps each one runs.' },
      { label: 'Humor mix', sidebarLabel: 'Mix', href: '/humor-mix', description: 'How often each flavor is chosen.' },
      { label: 'Humor themes', sidebarLabel: 'Themes', href: '/humor-themes', description: 'Themes a flavor can lean on.' },
      { label: 'Humor potential prompts', sidebarLabel: 'Potential prompts', href: '/image-humor-potential-prompts', description: 'Prompts that judge how funny an image could be.' },
      { group: 'Models and prompts', label: 'LLM prompt chains', sidebarLabel: 'Prompt chains', href: '/llm-prompt-chains', description: 'The chains of prompts behind each flavor.' },
      { label: 'LLM responses', sidebarLabel: 'Responses', href: '/llm-responses', description: 'What the models actually answered.' },
      { label: 'LLM models', sidebarLabel: 'Models', href: '/llm-models', description: 'Which models can be used.' },
      { label: 'LLM providers', sidebarLabel: 'Providers', href: '/llm-providers', description: 'The companies the models come from.' },
      { group: 'Vocabulary', label: 'Terms', href: '/terms', description: 'Slang and vocabulary the AI may use.' },
      { label: 'Term types', href: '/term-types', description: 'Categories for terms.' },
    ],
    workflows: [
      {
        id: 'tune-flavor',
        label: 'Tune a flavor',
        description: 'Change a flavor, see how it is mixed, then inspect real model output.',
        outcome: 'A flavor that writes the kind of captions you want.',
        steps: [
          { label: 'Edit flavor', href: '/humor-flavors', does: 'Open the flavor and change its steps or prompts.' },
          { label: 'Check the mix', href: '/humor-mix', does: 'Make sure the mix asks this flavor for captions, and how often.' },
          { label: 'Read responses', href: '/llm-responses', does: 'Read what the model actually wrote after your change.' },
        ],
      },
    ],
  },
  {
    id: 'studies',
    label: 'Studies',
    summary: 'Run humor studies and collect who rated what.',
    icon: FlaskConical,
    items: [
      { group: 'Set up', label: 'Study wizard', href: '/study/wizard', description: 'Guided setup for a new study.' },
      { label: 'Quick study', href: '/study-quick', description: 'Create a study from a file of images, fast.' },
      { label: 'Image sets', href: '/study-image-sets', description: 'The groups of images a study uses.' },
      { label: 'Generate captions', href: '/study/generate-captions', description: 'Create captions for a study.' },
      { label: 'Caption mappings', href: '/study-caption-mappings', description: 'Which captions belong to which study.' },
      { group: 'Results', label: 'Studies', sidebarLabel: 'All studies', href: '/studies', description: 'All studies and their results.' },
      { label: 'Experiments', href: '/experiments', description: 'Compare variations side by side.' },
      { group: 'Participant questions', label: 'Demographic questions', sidebarLabel: 'Questions', href: '/demographics', description: 'Questions asked of participants.' },
      { label: 'Demographic answers', sidebarLabel: 'Answers', href: '/demographics/answers', description: 'The answer choices.' },
      { label: 'Question–answer mapping', href: '/demographics/mappings', description: 'Which answers belong to which question.' },
      { label: 'Participant responses', sidebarLabel: 'Responses', href: '/demographics/responses', description: 'What participants answered.' },
    ],
    workflows: [
      {
        id: 'run-study',
        label: 'Run a study',
        description: 'The Study wizard picks images, writes captions and launches in one place.',
        outcome: 'A live study with captions that participants can rate.',
        steps: [
          { label: 'Study wizard', href: '/study/wizard', does: 'Pick images, generate captions, name the study and launch it.' },
          { label: 'Check mappings', href: '/study-caption-mappings', does: 'Confirm the right captions are attached to the study.' },
          { label: 'All studies', href: '/studies', does: 'See the study in the list and follow its results.' },
        ],
      },
      {
        id: 'add-captions',
        label: 'Add captions to a study',
        description: 'Give a study you already have more captions from an image set.',
        outcome: 'New captions attached to your study.',
        steps: [
          { label: 'Image set', href: '/study-image-sets', does: 'Press "Use in task" on the set with the images you want captioned.' },
          { label: 'Generate captions', href: '/study/generate-captions', does: 'Choose the study, then have the AI write captions for those images.' },
          { label: 'Check mappings', href: '/study-caption-mappings', does: 'Confirm the new captions are attached to the study.' },
        ],
      },
    ],
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    summary: 'Is everything running, and is anything being reported?',
    icon: Activity,
    items: [
      { group: 'Activity', label: 'Caption jobs', href: '/caption-jobs', description: 'Queued, running and failed caption jobs.' },
      { label: 'Caption requests', href: '/caption-requests', description: 'Each request users made for captions.' },
      { group: 'Insights', label: 'Caption insights', sidebarLabel: 'Captions', href: '/insights', description: 'Trends in captions and ratings.' },
      { label: 'User insights', sidebarLabel: 'Users', href: '/insights/user', description: 'Who is using Crackd and how.' },
      { label: 'Sharing insights', sidebarLabel: 'Sharing', href: '/insights/sharing', description: 'What gets shared.' },
      { group: 'Reports from users', label: 'Reported captions', href: '/reported-captions', description: 'Captions users flagged.' },
      { label: 'Reported images', href: '/reported-images', description: 'Images users flagged.' },
      { label: 'Bug reports', href: '/bug-reports', description: 'Problems users reported.' },
    ],
    workflows: [
      {
        id: 'triage-problem',
        label: 'Triage a problem',
        description: 'Find the failing job, then the request and responses behind it.',
        outcome: 'You know what failed and why, and can retry or fix it.',
        steps: [
          { label: 'Caption jobs', href: '/caption-jobs', does: 'Find the job that failed or got stuck, and read its error.' },
          { label: 'Caption requests', href: '/caption-requests', does: 'Open the request behind it to see what was asked for.' },
          { label: 'LLM responses', href: '/llm-responses', does: "Read the model's raw answers to see where it went wrong." },
        ],
      },
    ],
  },
  {
    id: 'people-access',
    label: 'People & Access',
    summary: 'Who can sign in and what they can do.',
    icon: ShieldCheck,
    items: [
      { label: 'Users', href: '/users', description: 'Everyone with an account.' },
      { label: 'Bulk permissions', href: '/users/bulk-permissions', description: 'Grant or remove access for many users.' },
      { label: 'API clients', href: '/clients', description: 'Apps allowed to call the Crackd API.' },
      { label: 'Allowed domains', href: '/allowed-domains', description: 'Email domains that may sign up.' },
      { label: 'Allowed emails', href: '/whitelist-email-addresses', description: 'Individual emails that may sign up.' },
    ],
  },
  {
    id: 'tools',
    label: 'Tools',
    summary: 'Handy utilities that do not belong anywhere else.',
    icon: Wrench,
    items: [{ label: 'QR generator', href: '/qr-generator', description: 'Make QR codes that link to Crackd.' }],
  },
]

export const OVERVIEW_HREF = '/overview'

export const ALL_ITEMS = SECTIONS.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.label, sectionId: section.id })),
)

// Detail pages live under a different path from the list they belong to. This says
// which sidebar entry should stay highlighted on them.
export function isNavActive(pathname: string, href?: string, exact = false) {
  if (!href) return false
  if (href === '/caption-jobs' && pathname.startsWith('/caption-job/')) return true
  if (href === '/humor-flavors' && pathname.startsWith('/humor-flavor/')) return true
  if (
    href === '/studies' &&
    pathname.startsWith('/study/') &&
    !pathname.startsWith('/study/generate-captions') &&
    !pathname.startsWith('/study/wizard')
  ) {
    return true
  }
  if (href === '/study-image-sets' && pathname.startsWith('/study-image-set/')) return true
  if (href === '/captions' && pathname.startsWith('/caption/')) return true
  if (href === '/captions' && pathname.startsWith('/user/') && pathname.endsWith('/captions')) return true
  if (href === '/caption-requests' && pathname.startsWith('/caption-request/')) return true
  if (href === '/llm-prompt-chains' && pathname.startsWith('/llm-prompt-chain/')) return true
  if (href === '/images' && pathname.startsWith('/image/')) return true
  if (href === '/images' && pathname.startsWith('/user/') && pathname.endsWith('/images')) return true
  if (exact) return pathname === href
  return pathname === href || pathname.startsWith(href)
}

// A section's items split at each group heading, in order. Items before the first
// heading (or in a section with none) come back in one untitled group.
export function sidebarGroups(section: NavSection): { heading?: string; items: NavItem[] }[] {
  const groups: { heading?: string; items: NavItem[] }[] = []
  for (const item of section.items) {
    if (item.group || groups.length === 0) groups.push({ heading: item.group, items: [] })
    groups[groups.length - 1].items.push(item)
  }
  return groups
}

// The sidebar entry a page belongs to: an exact match, else the most specific entry
// that isNavActive says owns it ("/study/41" belongs to "/studies").
export function navItemForPath(pathname: string) {
  const exact = ALL_ITEMS.find((item) => item.href === pathname)
  if (exact) return exact
  return ALL_ITEMS.filter((item) => isNavActive(pathname, item.href)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0]
}

export const ALL_WORKFLOWS = SECTIONS.flatMap((section) =>
  (section.workflows ?? []).map((workflow) => ({ ...workflow, section })),
)

export function findWorkflow(id: string | null | undefined) {
  return ALL_WORKFLOWS.find((workflow) => workflow.id === id)
}

// Which step of a workflow the current page is, or -1 if the page is not part of it.
// Detail pages count as their list page ("/caption-job/abc" is the Caption jobs step).
export function workflowStepIndex(workflow: Workflow, pathname: string) {
  const exact = workflow.steps.findIndex((step) => pathname === step.href)
  if (exact !== -1) return exact
  return workflow.steps.findIndex((step) => isNavActive(pathname, step.href))
}

// The section a page belongs to, used to open its group in the sidebar.
export function sectionForPath(pathname: string): NavSection | undefined {
  return SECTIONS.find((section) =>
    section.items.some((item) => isNavActive(pathname, item.href, true)),
  )
}
