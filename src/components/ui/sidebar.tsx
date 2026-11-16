'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  Menu as MenuIcon,
  ChevronDown,
  Users,
  Home,
  Layers,
  Bug,
  Shield,
  QrCode,
  PanelsTopLeft,
  Sticker,
  Bot,
  ListChecks,
  FileText,
  BarChart3,
  FlaskConical,
  KeyRound,
  LogOut,
  Settings,
  ContactRound,
} from 'lucide-react'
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
import { OVERVIEW_HREF, SECTIONS, isNavActive } from '@/config/admin-nav'

type Item = {
  label: string
  href?: string
  icon?: React.ReactNode
  children?: Item[]
}

const NAV: Item[] = [
  { label: 'Overview', href: OVERVIEW_HREF, icon: <Home className="h-4 w-4" /> },
  ...SECTIONS.map((section) => ({
    label: section.label,
    icon: <section.icon className="h-4 w-4" />,
    children: section.items.map((item) => ({ label: item.label, href: item.href })),
  })),
]

const isActive = isNavActive

export default function Sidebar() {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [collapsed, setCollapsed] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [showLogout, setShowLogout] = useState(false)
  const publicRoutes = ['/', '/sign-in', '/forgot-password', '/reset-password']
  const isAdminRoute =
    Boolean(pathname) &&
    !publicRoutes.includes(pathname) &&
    !pathname.startsWith('/auth')

  useEffect(() => {
    const c = localStorage.getItem('sidebar.collapsed');
    const o = localStorage.getItem('sidebar.groups');
    if (c) setCollapsed(c === 'true');
    if (o) setOpenGroups(JSON.parse(o));

    const handleState = (e: Event) => {
      const d = (e as CustomEvent).detail as { collapsed?: boolean };
      if (typeof d?.collapsed === 'boolean') {
        setCollapsed(d.collapsed);
      }
    };
    window.addEventListener('sidebar:state', handleState as EventListener);
    return () => {
      window.removeEventListener('sidebar:state', handleState as EventListener);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('sidebar.collapsed', String(collapsed))
    window.dispatchEvent(
      new CustomEvent('sidebar:state', { detail: { collapsed } })
    )
  }, [collapsed])

  useEffect(() => {
    localStorage.setItem('sidebar.groups', JSON.stringify(openGroups))
  }, [openGroups])

  useEffect(() => {
    NAV.forEach((item) => {
      if (item.children?.some((ch) => isActive(pathname, ch.href))) {
        setOpenGroups((prev) => ({ ...prev, [item.label]: true }))
      }
    })
  }, [pathname])

  useEffect(() => {
    const checkSession = async () => {
      try {
        const { user } = await checkAuth();
        setShowLogout(!!user || isAdminRoute);
      } catch (error) {
        console.error("Failed to fetch user session in Sidebar:", error);
        setShowLogout(isAdminRoute);
      }
    };
    checkSession();
  }, [isAdminRoute]);

  const toggleGroup = (label: string) =>
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }))

  return (
    <aside
      className={cn(
        'fixed left-0 top-14 z-30 h-[calc(100vh-3.5rem)] flex flex-col border-r bg-sidebar text-sidebar-foreground border-sidebar-border',
        collapsed ? 'w-16' : 'w-64',
        'transition-[width] duration-200'
      )}
    >
      {/* nav */}
      <nav
        className="flex-1 px-2 py-4 space-y-1 overflow-y-auto custom-scroll"
        style={{
          maxHeight: 'calc(100vh - 112px)',
        }}
      >
        {NAV.map((item) => {
          const activeParent =
            isActive(pathname, item.href) ||
            item.children?.some((ch) => isActive(pathname, ch.href))
          const open = openGroups[item.label] ?? false

          // leaf link
          if (!item.children) {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.label}
                href={item.href!}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  active
                    ? 'bg-primary/10 text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70'
                )}
              >
                {/* active accent bar */}
                <span
                  className={cn(
                    'absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full',
                    active ? 'bg-primary' : 'bg-transparent'
                  )}
                />
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            )
          }

          // auto-expand if sidebar is collapsed
          return (
            <div key={item.label}>
              <button
                onClick={() => {
                  if (collapsed) {
                    setCollapsed(false)
                    setOpenGroups((prev) => ({ ...prev, [item.label]: true }))
                    return
                  }
                  toggleGroup(item.label)
                }}
                aria-expanded={open}
                className={cn(
                  'w-full relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  activeParent
                    ? 'bg-primary/10 text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/80'
                )}
              >
                <span
                  className={cn(
                    'absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full',
                    activeParent ? 'bg-primary' : 'bg-transparent'
                  )}
                />
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left truncate">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        'transition-transform',
                        open ? 'rotate-180' : ''
                      )}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </>
                )}
              </button>

              {!collapsed && open && (
                <div className="ml-7 mt-1 space-y-1 border-l pl-3 border-sidebar-border">
                  {item.children.map((ch) => {
                    const chActive = isActive(pathname, ch.href, true)
                    return (
                      <Link
                        key={ch.label}
                        href={ch.href!}
                        aria-current={chActive ? 'page' : undefined}
                        className={cn(
                          'block rounded-md px-2 py-1.5 text-sm',
                          'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                          chActive
                            ? 'bg-primary/10 text-sidebar-accent-foreground'
                            : 'text-sidebar-foreground/70'
                        )}
                      >
                        {ch.label}
                      </Link>
                    )
                  })}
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
