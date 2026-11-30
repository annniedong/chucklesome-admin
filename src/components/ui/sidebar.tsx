'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Home, ListChecks, LogOut, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import TimezoneSelect from '@/components/TimezoneSelect'
import { Button } from '@/components/ui/button'
import { signOutAction } from '@/app/actions'
import { checkAuth } from '@/utils/auth'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from 'next-themes'
import {
  ALL_WORKFLOWS,
  OVERVIEW_HREF,
  SECTIONS,
  isNavActive,
  sidebarGroups,
} from '@/config/admin-nav'
import { useDataHealth } from '@/components/overview/DataHealthContext'
import { useWorkflow } from '@/components/workflow/WorkflowContext'
import { findingTitle, problemsForNav } from '@/lib/data-health'
import type { DataHealthFinding } from '@/types/data-health'

const TASKS_GROUP = 'Tasks'

// Red for critical problems, amber when every problem is a warning.
function ProblemBadge({ problems, dot = false }: { problems?: DataHealthFinding[]; dot?: boolean }) {
  if (!problems?.length) return null
  const critical = problems.some((p) => p.severity === 'critical')
  const label = `${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}: ${problems.map(findingTitle).join('; ')}`
  if (dot) {
    return (
      <span
        title={label}
        aria-label={label}
        className={cn(
          'absolute right-1.5 top-1.5 h-2 w-2 rounded-full',
          critical ? 'bg-destructive' : 'bg-amber-500',
        )}
      />
    )
  }
  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        'ml-auto shrink-0 rounded-full px-1.5 text-[11px] font-semibold leading-5',
        critical ? 'bg-destructive/15 text-destructive' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      )}
    >
      {problems.length}
    </span>
  )
}

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { problems } = useDataHealth()
  const { active: activeTask, start: startTask, lastStep: lastTaskStep } = useWorkflow()
  const navProblems = useMemo(() => problemsForNav(problems), [problems])
  const [collapsed, setCollapsed] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [showLogout, setShowLogout] = useState(false)
  const publicRoutes = ['/', '/sign-in', '/forgot-password', '/reset-password']
  const isAdminRoute =
    Boolean(pathname) &&
    !publicRoutes.includes(pathname) &&
    !pathname.startsWith('/auth')

  useEffect(() => {
    try {
      const c = localStorage.getItem('sidebar.collapsed')
      const o = localStorage.getItem('sidebar.groups')
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring saved layout after mount
      if (c) setCollapsed(c === 'true')
      if (o) setOpenGroups(JSON.parse(o))
    } catch {
      // Storage unavailable: use the default layout.
    }

    const handleState = (e: Event) => {
      const d = (e as CustomEvent).detail as { collapsed?: boolean }
      if (typeof d?.collapsed === 'boolean') {
        setCollapsed(d.collapsed)
      }
    }
    window.addEventListener('sidebar:state', handleState as EventListener)
    return () => {
      window.removeEventListener('sidebar:state', handleState as EventListener)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('sidebar.collapsed', String(collapsed))
    } catch {
      // Ignore.
    }
    window.dispatchEvent(new CustomEvent('sidebar:state', { detail: { collapsed } }))
  }, [collapsed])

  useEffect(() => {
    try {
      localStorage.setItem('sidebar.groups', JSON.stringify(openGroups))
    } catch {
      // Ignore.
    }
  }, [openGroups])

  // Open the section that holds the current page.
  useEffect(() => {
    const section = SECTIONS.find((s) => s.items.some((item) => isNavActive(pathname, item.href)))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows navigation
    if (section) setOpenGroups((prev) => (prev[section.label] ? prev : { ...prev, [section.label]: true }))
  }, [pathname])

  useEffect(() => {
    const checkSession = async () => {
      try {
        const { user } = await checkAuth()
        setShowLogout(!!user || isAdminRoute)
      } catch (error) {
        console.error('Failed to fetch user session in Sidebar:', error)
        setShowLogout(isAdminRoute)
      }
    }
    checkSession()
  }, [isAdminRoute])

  const toggleGroup = (label: string) => {
    if (collapsed) {
      setCollapsed(false)
      setOpenGroups((prev) => ({ ...prev, [label]: true }))
      return
    }
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }))
  }

  const overviewActive = isNavActive(pathname, OVERVIEW_HREF)
  const tasksOpen = openGroups[TASKS_GROUP] ?? false

  return (
    <aside
      className={cn(
        'fixed left-0 top-14 z-30 h-[calc(100vh-3.5rem)] flex flex-col border-r bg-sidebar text-sidebar-foreground border-sidebar-border',
        collapsed ? 'w-16' : 'w-64',
        'transition-[width] duration-200'
      )}
    >
      <nav
        aria-label="Admin sections"
        className="flex-1 px-2 py-4 space-y-1 overflow-y-auto custom-scroll"
        style={{ maxHeight: 'calc(100vh - 112px)' }}
      >
        {/* Overview */}
        <Link
          href={OVERVIEW_HREF}
          title={collapsed ? 'Overview' : undefined}
          aria-current={overviewActive ? 'page' : undefined}
          className={cn(
            'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
            'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            overviewActive ? 'bg-primary/10 text-sidebar-accent-foreground' : 'text-sidebar-foreground/70'
          )}
        >
          <ActiveBar active={overviewActive} />
          <Home className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">Overview</span>}
          {!collapsed ? <ProblemBadge problems={problems} /> : <ProblemBadge problems={problems} dot />}
        </Link>

        {/* Tasks: start a common workflow from any page */}
        <div>
          <GroupButton
            label={TASKS_GROUP}
            icon={<ListChecks className="h-4 w-4" />}
            open={tasksOpen}
            active={Boolean(activeTask)}
            collapsed={collapsed}
            onClick={() => toggleGroup(TASKS_GROUP)}
            trailing={
              activeTask && !collapsed ? (
                <span className="ml-auto rounded-full bg-primary/15 px-1.5 text-[11px] font-semibold leading-5 text-primary">
                  1 open
                </span>
              ) : null
            }
          />
          {!collapsed && tasksOpen && (
            <ul className="ml-7 mt-1 space-y-0.5 border-l border-sidebar-border pl-3">
              {ALL_WORKFLOWS.map((w) => {
                const isActiveTask = activeTask?.id === w.id
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => {
                        // A task already in progress resumes at its current step.
                        if (!isActiveTask) startTask(w.id)
                        router.push(w.steps[isActiveTask ? lastTaskStep : 0].href)
                      }}
                      title={`${w.description} (${w.steps.length} steps)`}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                        'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                        isActiveTask ? 'bg-primary/10 text-sidebar-accent-foreground' : 'text-sidebar-foreground/70'
                      )}
                    >
                      <span className="flex-1 truncate">{w.label}</span>
                      {isActiveTask ? (
                        <span className="text-[11px] font-medium text-primary">In progress</span>
                      ) : (
                        <span className="text-[11px] text-sidebar-foreground/50">{w.steps.length} steps</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div aria-hidden className="mx-3 my-2 border-t border-sidebar-border" />

        {SECTIONS.map((section) => {
          const activeParent = section.items.some((item) => isNavActive(pathname, item.href))
          const open = openGroups[section.label] ?? false
          const sectionProblems = navProblems.bySection[section.id]

          return (
            <div key={section.id}>
              <GroupButton
                label={section.label}
                hint={section.summary}
                icon={<section.icon className="h-4 w-4" />}
                open={open}
                active={activeParent}
                collapsed={collapsed}
                onClick={() => toggleGroup(section.label)}
                trailing={<ProblemBadge problems={sectionProblems} dot={collapsed} />}
              />

              {!collapsed && open && (
                <div className="ml-7 mt-1 border-l border-sidebar-border pl-3">
                  {sidebarGroups(section).map((group, gi) => (
                    <div key={group.heading ?? gi} className={cn(gi > 0 && 'mt-2')}>
                      {group.heading && (
                        <p className="px-2 pb-0.5 pt-1 text-[11px] font-medium text-sidebar-foreground/50">
                          {group.heading}
                        </p>
                      )}
                      <ul className="space-y-0.5">
                        {group.items.map((item) => {
                          const chActive = isNavActive(pathname, item.href, true)
                          return (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                title={item.description}
                                aria-current={chActive ? 'page' : undefined}
                                className={cn(
                                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                                  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                  chActive
                                    ? 'bg-primary/10 font-medium text-sidebar-accent-foreground'
                                    : 'text-sidebar-foreground/70'
                                )}
                              >
                                <span className="truncate">{item.sidebarLabel ?? item.label}</span>
                                <ProblemBadge problems={navProblems.byHref[item.href]} />
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div
        className={cn(
          'mt-auto border-t border-sidebar-border px-3 py-4',
          collapsed ? 'flex flex-col items-center gap-3' : 'flex flex-col gap-3'
        )}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className={cn('gap-2', collapsed ? '' : 'w-full justify-start')}
              size={collapsed ? 'icon' : 'default'}
              variant="secondary"
              aria-label="Open settings menu"
            >
              <Settings className="h-4 w-4" />
              {collapsed ? (
                <span className="sr-only">Settings</span>
              ) : (
                <span>Settings</span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align={collapsed ? 'center' : 'start'}
            side="top"
            className="w-72 p-2"
          >
            <div className="px-2 py-2">
              <TimezoneSelect />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme ?? 'system'}
              onValueChange={(value) => setTheme(value)}
            >
              <DropdownMenuRadioItem value="light">
                Light Mode
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                Dark Mode
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                System Default
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            {showLogout && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await signOutAction()
                    setShowLogout(false)
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  Log Out
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: rgba(120, 120, 120, 0.3);
          border-radius: 8px;
        }
        .custom-scroll:hover::-webkit-scrollbar-thumb {
          background: rgba(120, 120, 120, 0.5);
        }
      `}</style>
    </aside>
  )
}

function ActiveBar({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        'absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full',
        active ? 'bg-primary' : 'bg-transparent'
      )}
    />
  )
}

// A section or the Tasks group: icon, name, an optional badge, and a chevron.
// Collapsed to icons, it shows its name (and what it holds) on hover.
function GroupButton({
  label,
  hint,
  icon,
  open,
  active,
  collapsed,
  onClick,
  trailing,
}: {
  label: string
  hint?: string
  icon: React.ReactNode
  open: boolean
  active: boolean
  collapsed: boolean
  onClick: () => void
  trailing?: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={collapsed ? undefined : open}
      title={collapsed ? (hint ? `${label}: ${hint}` : label) : hint}
      className={cn(
        'w-full relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
        'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        active ? 'bg-primary/10 text-sidebar-accent-foreground' : 'text-sidebar-foreground/80'
      )}
    >
      <ActiveBar active={active} />
      <span className="shrink-0">{icon}</span>
      {collapsed ? (
        <>
          <span className="sr-only">{label}</span>
          {trailing}
        </>
      ) : (
        <>
          <span className="flex-1 truncate text-left">{label}</span>
          {trailing}
          <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
        </>
      )}
    </button>
  )
}
