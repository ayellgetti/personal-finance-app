import { type ReactNode, useState } from "react";
import { Menu, Briefcase, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { NAV, NAV_GROUPS, visibleNavItems } from "@/components/layout/nav";
import { PageHeaderContext } from "@/components/layout/page-header";
import type { CrmViewId } from "@/types/crm";

function NavList({
  active,
  permissions,
  onSelect,
}: {
  active: CrmViewId;
  permissions: readonly string[];
  onSelect: (id: CrmViewId) => void;
}) {
  const items = visibleNavItems(permissions);

  return (
    <nav className="flex flex-col divide-y divide-sidebar-border px-4">
      {NAV_GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.group === group);
        if (!groupItems.length) return null;
        return (
          <div key={group} className="py-4">
            <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">{group}</p>
            <div className="flex flex-col gap-0.5">
              {groupItems.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                        : "text-sidebar-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className={cn("h-[18px] w-[18px]", isActive ? "text-primary" : "text-muted-foreground")} />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-6">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
        <Briefcase className="h-4 w-4 text-primary-foreground" />
      </div>
      <p className="text-lg font-bold tracking-tight text-primary">Sales CRM</p>
    </div>
  );
}

export function AppLayout({
  active,
  permissions,
  onSelect,
  title,
  description,
  actions,
  children,
}: {
  active: CrmViewId;
  permissions: readonly string[];
  onSelect: (id: CrmViewId) => void;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const group = NAV.find((item) => item.id === active)?.group;
  const crumbs = ["Home", ...(group ? [group] : []), title];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <NavList active={active} permissions={permissions} onSelect={onSelect} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/90 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg lg:hidden" aria-label="Open navigation">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex h-full w-72 flex-col gap-0 overflow-hidden p-0">
                <div className="shrink-0">
                  <Brand />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                  <NavList
                    active={active}
                    permissions={permissions}
                    onSelect={(id) => {
                      onSelect(id);
                      setMobileOpen(false);
                    }}
                  />
                </div>
              </SheetContent>
            </Sheet>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1;
                return (
                  <span key={`${index}-${crumb}`} className="flex min-w-0 items-center gap-2">
                    {index > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /> : null}
                    <span className={cn("truncate", last ? "font-medium text-foreground" : "text-muted-foreground")}>
                      {crumb}
                    </span>
                  </span>
                );
              })}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <NotificationBell />
            <ThemeToggle />
            <UserMenu onProfile={() => onSelect("profile")} />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <PageHeaderContext.Provider value={{ title, description }}>{children}</PageHeaderContext.Provider>
        </main>
      </div>
    </div>
  );
}
