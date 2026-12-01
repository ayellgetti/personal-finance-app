import { LogOut, Briefcase } from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SIDEBAR_GROUPS, visibleSidebarItems } from "@/components/layout/nav";
import { useAuth } from "@/lib/auth/store";

export function AppDrawer({
  open,
  onOpenChange,
  permissions,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  permissions: readonly string[];
}) {
  const { logout } = useAuth();
  const items = visibleSidebarItems(permissions);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="left-[max(0px,calc(50%-24rem))] flex w-72 flex-col gap-0 overflow-hidden p-0 pt-safe">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5 pr-16">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Briefcase className="h-4 w-4 text-primary-foreground" aria-hidden />
          </div>
          <div className="min-w-0 leading-tight">
            <SheetTitle className="truncate text-base font-bold text-primary">Sales CRM</SheetTitle>
            <SheetDescription className="truncate text-xs">Pipeline & collections</SheetDescription>
          </div>
        </div>

        <nav aria-label="Sales CRM" className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-3 py-4">
          {SIDEBAR_GROUPS.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            if (!groupItems.length) return null;
            return (
              <div key={group}>
                <p className="px-3 pb-2 text-xs font-medium text-muted-foreground">{group}</p>
                <div className="flex flex-col gap-1">
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === "/"}
                        onClick={() => onOpenChange(false)}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                            isActive
                              ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                              : "text-sidebar-foreground hover:bg-muted",
                          )
                        }
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden />
                        {item.label}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 pb-safe">
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            className="rounded-lg"
            onClick={() => {
              onOpenChange(false);
              void logout();
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
