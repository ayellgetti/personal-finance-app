import { ReactNode, useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  Receipt,
  Landmark,
  TrendingUp,
  ShieldCheck,
  Target,
  Rocket,
  Sparkles,
  FileText,
  Menu,
  Gem,
  GraduationCap,
  BookMarked,
  ClipboardList,
  Calculator,
  Percent,
  CreditCard,
  CalendarClock,
  FileSpreadsheet,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth/store";
import type { CalculatorType } from "@/lib/finance/calculator-remote";

export type ViewId =
  | "dashboard"
  | "setup"
  | "profile"
  | "income"
  | "expenses"
  | "daily"
  | "loans"
  | "creditCards"
  | "investments"
  | "insurance"
  | "goals"
  | "statements"
  | "tax"
  | "calculators"
  | "freedom"
  | "advisor"
  | "chat"
  | "learn"
  | "course"
  | "report"
  | "progress";

type NavItem = {
  id: ViewId;
  label: string;
  icon: typeof LayoutDashboard;
  calculatorType?: CalculatorType;
};

type NavSection = {
  label: string;
  icon: typeof LayoutDashboard;
  items: NavItem[];
};

// Six top-level sections. Sections with several screens expand in place.
// AI Chat stays routable but is not listed until it can quote the user's own numbers.
const NAV_SECTIONS: NavSection[] = [
  {
    label: "Home",
    icon: LayoutDashboard,
    items: [
      { id: "dashboard", label: "Overview", icon: LayoutDashboard },
      { id: "setup", label: "Quick Setup", icon: ClipboardList },
      { id: "progress", label: "Progress", icon: TrendingUp },
      { id: "report", label: "Summary Report", icon: FileText },
    ],
  },
  {
    label: "Money In/Out",
    icon: Wallet,
    items: [
      { id: "income", label: "Income", icon: Wallet },
      { id: "expenses", label: "Expenses", icon: Receipt },
      { id: "loans", label: "Loans", icon: Landmark },
      { id: "creditCards", label: "Credit Card", icon: CreditCard },
      { id: "investments", label: "Investments", icon: TrendingUp },
      { id: "insurance", label: "Insurance", icon: ShieldCheck },
    ],
  },
  { label: "Goals", icon: Target, items: [{ id: "goals", label: "Goals", icon: Target }] },
  { label: "Advisor", icon: Sparkles, items: [{ id: "advisor", label: "AI Advisor", icon: Sparkles }] },
  {
    label: "Learn",
    icon: GraduationCap,
    items: [
      { id: "learn", label: "Learning Hub", icon: GraduationCap },
      { id: "course", label: "Course", icon: BookMarked },
    ],
  },
  {
    label: "Tools",
    icon: Calculator,
    items: [
      { id: "freedom", label: "Freedom Calculator", icon: Rocket },
      { id: "tax", label: "Tax", icon: Percent },
      { id: "daily", label: "Budget Tracker", icon: CalendarClock },
      { id: "statements", label: "Statement Analyzer", icon: FileSpreadsheet },
      { id: "calculators", label: "SIP", icon: Calculator, calculatorType: "sip" },
      { id: "calculators", label: "Step Up SIP", icon: Calculator, calculatorType: "step_up_sip" },
      { id: "calculators", label: "Lumpsum", icon: Calculator, calculatorType: "lumpsum" },
      { id: "calculators", label: "EMI", icon: Calculator, calculatorType: "emi" },
      { id: "calculators", label: "Loan", icon: Calculator, calculatorType: "loan" },
      { id: "calculators", label: "Future Value", icon: Calculator, calculatorType: "future" },
      { id: "calculators", label: "IRR", icon: Calculator, calculatorType: "irr" },
    ],
  },
];

function NavList({
  active,
  activeCalculator,
  onSelect,
}: {
  active: ViewId;
  activeCalculator?: CalculatorType;
  onSelect: (id: ViewId, calculatorType?: CalculatorType) => void;
}) {
  const { user } = useAuth();
  const hideSetup = user?.quickStep === 1;
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const isItemActive = (item: NavItem) =>
    active === item.id && (!item.calculatorType || item.calculatorType === activeCalculator);

  return (
    <nav className="flex flex-col gap-0.5 px-4 py-4" aria-label="Main">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter((n) => !(hideSetup && n.id === "setup"));
        if (!items.length) return null;
        const SectionIcon = section.icon;
        const containsActive = items.some(isItemActive);
        const buttonClass = (on: boolean) =>
          cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
            on
              ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
              : "text-sidebar-foreground hover:bg-muted",
          );

        const [only] = items;
        if (items.length === 1 && only) {
          return (
            <button
              key={section.label}
              onClick={() => onSelect(only.id, only.calculatorType)}
              aria-current={isItemActive(only) ? "page" : undefined}
              className={buttonClass(isItemActive(only))}
            >
              <SectionIcon className={cn("h-[18px] w-[18px]", isItemActive(only) ? "text-primary" : "text-muted-foreground")} />
              {section.label}
            </button>
          );
        }

        const open = openSections[section.label] ?? containsActive;
        return (
          <div key={section.label}>
            <button
              aria-expanded={open}
              onClick={() => setOpenSections((prev) => ({ ...prev, [section.label]: !open }))}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted",
                containsActive ? "font-semibold text-foreground" : "text-sidebar-foreground",
              )}
            >
              <SectionIcon className={cn("h-[18px] w-[18px]", containsActive ? "text-primary" : "text-muted-foreground")} />
              <span className="flex-1 text-left">{section.label}</span>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
            </button>
            {open && (
              <div className="ml-[21px] mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border pl-3">
                {items.map((item) => (
                  <button
                    key={`${item.id}-${item.calculatorType ?? item.label}`}
                    onClick={() => onSelect(item.id, item.calculatorType)}
                    aria-current={isItemActive(item) ? "page" : undefined}
                    className={buttonClass(isItemActive(item))}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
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
        <Gem className="h-4 w-4 text-primary-foreground" />
      </div>
      <p className="text-lg font-bold tracking-tight text-primary">Freedom Planner</p>
    </div>
  );
}

export function AppLayout({
  active,
  activeCalculator,
  onSelect,
  title,
  description,
  actions,
  children,
}: {
  active: ViewId;
  activeCalculator?: CalculatorType;
  onSelect: (id: ViewId, calculatorType?: CalculatorType) => void;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const section = NAV_SECTIONS.find((s) => s.items.length > 1 && s.items.some((item) => item.id === active))?.label;
  const crumbs = ["Home", ...(section && section !== "Home" ? [section] : []), ...(title !== "Home" ? [title] : [])];

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <NavList
            active={active}
            activeCalculator={activeCalculator}
            onSelect={onSelect}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/90 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg lg:hidden" aria-label="Open menu">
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
                    activeCalculator={activeCalculator}
                    onSelect={(id, calculatorType) => {
                      onSelect(id, calculatorType);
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
            <ThemeToggle />
            <UserMenu onProfile={() => onSelect("profile")} />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
