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
}

export type Workflow = {
  label: string
  description: string
  steps: { label: string; href: string }[]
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
      { label: 'All Images', href: '/images', description: 'Browse every image, common-use and user-uploaded.' },
      { label: 'Common-use Images', href: '/images/common-use', view: true, description: 'Only the shared, curated images.' },
      { label: 'User Uploads', href: '/images/user-uploaded', view: true, description: 'Only images uploaded by users.' },
      { label: 'Upload Images', href: '/common-use/upload', description: 'Add new common-use images, with duplicate checking.' },
      { label: 'Image Categories', href: '/image-categories', description: 'Organize images into categories.' },
      { label: 'Image Replacement Jobs', href: '/external-image-replacement-jobs', description: 'Track externally hosted images being re-hosted.' },
      { label: 'Captions', href: '/captions', description: 'Search and review every caption.' },
      { label: 'Caption Examples', href: '/caption-examples', description: 'Example captions that steer the AI.' },
      { label: 'Communities', href: '/communities', description: 'The communities that use Crackd.' },
      { label: 'Community Contexts', href: '/community-contexts', description: 'Background context each community supplies.' },
      { label: 'Context Tags', href: '/community-context-tags', description: 'Tags that group community contexts.' },
    ],
    workflows: [
      {
        label: 'Add new images',
        description: 'Upload, categorise, then check the captions they produce.',
        steps: [
          { label: 'Upload', href: '/common-use/upload' },
          { label: 'Categorise', href: '/image-categories' },
          { label: 'Review captions', href: '/captions' },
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
      { label: 'Humor Flavors', href: '/humor-flavors', description: 'Flavors and the steps each one runs.' },
      { label: 'Humor Themes', href: '/humor-themes', description: 'Themes a flavor can lean on.' },
      { label: 'Humor Mix', href: '/humor-mix', description: 'How often each flavor is chosen.' },
      { label: 'Humor Potential Prompts', href: '/image-humor-potential-prompts', description: 'Prompts that judge how funny an image could be.' },
      { label: 'LLM Prompt Chains', href: '/llm-prompt-chains', description: 'The chains of prompts behind each flavor.' },
      { label: 'LLM Models', href: '/llm-models', description: 'Which models can be used.' },
      { label: 'LLM Providers', href: '/llm-providers', description: 'The companies the models come from.' },
      { label: 'LLM Responses', href: '/llm-responses', description: 'What the models actually answered.' },
      { label: 'Terms', href: '/terms', description: 'Slang and vocabulary the AI may use.' },
      { label: 'Term Types', href: '/term-types', description: 'Categories for terms.' },
    ],
    workflows: [
      {
        label: 'Tune a flavor',
        description: 'Change a flavor, see how it is mixed, then inspect real model output.',
        steps: [
          { label: 'Edit flavor', href: '/humor-flavors' },
          { label: 'Check the mix', href: '/humor-mix' },
          { label: 'Read responses', href: '/llm-responses' },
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
      { label: 'Study Wizard', href: '/study/wizard', description: 'Guided setup for a new study.' },
      { label: 'Quick Study', href: '/study-quick', description: 'Create a study from a file of images, fast.' },
      { label: 'Studies', href: '/studies', description: 'All studies and their results.' },
      { label: 'Experiments', href: '/experiments', description: 'Compare variations side by side.' },
      { label: 'Image Sets', href: '/study-image-sets', description: 'The groups of images a study uses.' },
      { label: 'Caption Mappings', href: '/study-caption-mappings', description: 'Which captions belong to which study.' },
      { label: 'Generate Captions', href: '/study/generate-captions', description: 'Create captions for a study.' },
      { label: 'Demographic Questions', href: '/demographics', description: 'Questions asked of participants.' },
      { label: 'Demographic Answers', href: '/demographics/answers', description: 'The answer choices.' },
      { label: 'Question–Answer Mapping', href: '/demographics/mappings', description: 'Which answers belong to which question.' },
      { label: 'User Responses', href: '/demographics/responses', description: 'What participants answered.' },
    ],
    workflows: [
      {
        label: 'Run a study',
        description: 'Build the image set, generate and map captions, then launch.',
        steps: [
          { label: 'Image set', href: '/study-image-sets' },
          { label: 'Generate captions', href: '/study/generate-captions' },
          { label: 'Check mappings', href: '/study-caption-mappings' },
          { label: 'Study wizard', href: '/study/wizard' },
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
      { label: 'Caption Jobs', href: '/caption-jobs', description: 'Queued, running and failed caption jobs.' },
      { label: 'Caption Requests', href: '/caption-requests', description: 'Each request users made for captions.' },
      { label: 'Caption Insights', href: '/insights', description: 'Trends in captions and ratings.' },
      { label: 'User Insights', href: '/insights/user', description: 'Who is using Crackd and how.' },
      { label: 'Sharing Insights', href: '/insights/sharing', description: 'What gets shared.' },
      { label: 'Reported Captions', href: '/reported-captions', description: 'Captions users flagged.' },
      { label: 'Reported Images', href: '/reported-images', description: 'Images users flagged.' },
      { label: 'Bug Reports', href: '/bug-reports', description: 'Problems users reported.' },
    ],
    workflows: [
      {
        label: 'Triage a problem',
        description: 'Find the failing job, then the request and responses behind it.',
        steps: [
          { label: 'Caption jobs', href: '/caption-jobs' },
          { label: 'Caption requests', href: '/caption-requests' },
          { label: 'LLM responses', href: '/llm-responses' },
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
      { label: 'Bulk Permissions', href: '/users/bulk-permissions', description: 'Grant or remove access for many users.' },
      { label: 'API Clients', href: '/clients', description: 'Apps allowed to call the Crackd API.' },
      { label: 'Allowed Domains', href: '/allowed-domains', description: 'Email domains that may sign up.' },
      { label: 'Allowed Emails', href: '/whitelist-email-addresses', description: 'Individual emails that may sign up.' },
    ],
  },
  {
    id: 'tools',
    label: 'Tools',
    summary: 'Handy utilities that do not belong anywhere else.',
    icon: Wrench,
    items: [{ label: 'QR Generator', href: '/qr-generator', description: 'Make QR codes that link to Crackd.' }],
  },
]

export const OVERVIEW_HREF = '/overview'

export const ALL_ITEMS = SECTIONS.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.label })),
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

// The section a page belongs to, used to open its group in the sidebar.
export function sectionForPath(pathname: string): NavSection | undefined {
  return SECTIONS.find((section) =>
    section.items.some((item) => isNavActive(pathname, item.href, true)),
  )
}
