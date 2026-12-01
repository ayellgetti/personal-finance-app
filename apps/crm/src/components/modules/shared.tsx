import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Input } from "@/components/ui/input";
import {
  CalendarDays,
  ChevronDown,
  Columns,
  Eye,
  Filter,
  History,
  LayoutGrid,
  List,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableHead } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { usePageHeader } from "@/components/layout/page-header";
import type { ResourceStatus } from "@/lib/crm/store";

export function Field({
  id,
  label,
  error,
  children,
  className,
}: {
  id?: string;
  label: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function NativeSelect({
  id,
  value,
  onChange,
  children,
  className,
  "aria-label": ariaLabel,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
  disabled?: boolean;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {children}
    </select>
  );
}

export type ChoiceOption = {
  value: string;
  label: string;
  detail?: string | null;
  text?: string;
};

/** Android's native picker drops a second value stuffed into the option text. */
export function isAndroidDevice(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

/** On Android, a search field plus a two-line list. Elsewhere, the native select. */
export function ChoiceSelect({
  id,
  value,
  onChange,
  options,
  emptyLabel,
  searchLabel = "Search by name or mobile",
  showSearch = true,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly ChoiceOption[];
  emptyLabel?: string;
  searchLabel?: string;
  showSearch?: boolean;
  "aria-label"?: string;
}) {
  const [query, setQuery] = useState("");
  const android = isAndroidDevice();
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!android || !showSearch || !needle) return options;
    return options.filter((option) =>
      `${option.label} ${option.detail ?? ""} ${option.text ?? ""}`.toLowerCase().includes(needle),
    );
  }, [android, options, query, showSearch]);

  if (!android) {
    return (
      <NativeSelect id={id} aria-label={ariaLabel} value={value} onChange={onChange}>
        {emptyLabel !== undefined ? <option value="">{emptyLabel}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.text ?? option.label}
          </option>
        ))}
      </NativeSelect>
    );
  }

  return (
    <div className="space-y-2">
      {showSearch ? (
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
          className="rounded-xl"
        />
      ) : null}
      <div
        id={id}
        role="listbox"
        aria-label={ariaLabel ?? emptyLabel ?? searchLabel}
        className="max-h-48 space-y-1 overflow-y-auto rounded-xl border p-1"
      >
        {emptyLabel !== undefined ? (
          <button
            type="button"
            role="option"
            aria-selected={value === ""}
            onClick={() => onChange("")}
            className={cn(
              "flex w-full rounded-lg px-3 py-2 text-left text-sm text-muted-foreground",
              value === "" && "bg-accent text-accent-foreground",
            )}
          >
            {emptyLabel}
          </button>
        ) : null}
        {filtered.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex w-full flex-col items-start rounded-lg px-3 py-2 text-left text-sm",
              value === option.value && "bg-accent text-accent-foreground",
            )}
          >
            <span className="font-medium">{option.label}</span>
            {option.detail ? <span className="text-xs text-muted-foreground">{option.detail}</span> : null}
          </button>
        ))}
        {filtered.length === 0 ? <p className="px-3 py-2 text-sm text-muted-foreground">No matches</p> : null}
      </div>
    </div>
  );
}

export type SearchableOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** Options of one subheading; an empty name renders the options without a heading. */
export type SearchableGroup = {
  name: string;
  options: readonly SearchableOption[];
};

/** Select for long option lists: the field doubles as a filter over the options. */
export function SearchableSelect({
  id,
  value,
  onChange,
  groups,
  placeholder,
  emptyLabel = "No matching items",
  className,
  "aria-label": ariaLabel,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  groups: readonly SearchableGroup[];
  placeholder: string;
  emptyLabel?: string;
  className?: string;
  "aria-label"?: string;
  disabled?: boolean;
}) {
  const fallbackId = useId();
  const listId = `${id ?? fallbackId}-listbox`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [box, setBox] = useState<{ top: number; left: number; width: number; maxHeight: number }>();
  const listRef = useRef<HTMLUListElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);

  const selectedLabel = useMemo(() => {
    for (const group of groups) {
      const match = group.options.find((option) => option.value === value);
      if (match) return match.label;
    }
    return value;
  }, [groups, value]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows: { group: string; option: SearchableOption }[] = [];
    for (const group of groups) {
      for (const option of group.options) {
        if (needle && !option.label.toLowerCase().includes(needle)) continue;
        rows.push({ group: group.name, option });
      }
    }
    return rows;
  }, [groups, query]);

  /** The list floats over the page so a table's scroll container cannot clip it. */
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const field = fieldRef.current?.getBoundingClientRect();
      if (!field) return;
      const below = window.innerHeight - field.bottom - 8;
      const above = field.top - 8;
      const upwards = below < 180 && above > below;
      const maxHeight = Math.max(120, Math.min(256, upwards ? above : below));
      setBox({
        top: upwards ? field.top - maxHeight - 4 : field.bottom + 4,
        left: field.left,
        width: field.width,
        maxHeight,
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const active = listRef.current?.querySelectorAll('[role="option"]')[activeIndex];
    if (active instanceof HTMLElement && typeof active.scrollIntoView === "function") {
      active.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  const firstEnabled = (from: number, step: number) => {
    for (let index = from; index >= 0 && index < matches.length; index += step) {
      if (!matches[index]?.option.disabled) return index;
    }
    return -1;
  };

  const openList = () => {
    if (disabled || open) return;
    setQuery("");
    setActiveIndex(Math.max(0, firstEnabled(0, 1)));
    setOpen(true);
  };

  const closeList = () => {
    setOpen(false);
    setQuery("");
  };

  const select = (option: SearchableOption) => {
    if (option.disabled) return;
    onChange(option.value);
    closeList();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      closeList();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = firstEnabled(activeIndex + step, step);
      if (next >= 0) setActiveIndex(next);
      return;
    }
    if (event.key === "Enter" && open) {
      const match = matches[activeIndex];
      if (match) {
        event.preventDefault();
        select(match.option);
      }
      return;
    }
    if (event.key === "Tab" && open) closeList();
  };

  return (
    <div
      ref={fieldRef}
      className="relative"
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        closeList();
      }}
    >
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[activeIndex] ? `${listId}-option-${activeIndex}` : undefined}
        disabled={disabled}
        placeholder={placeholder}
        value={open ? query : selectedLabel}
        onFocus={openList}
        onClick={openList}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-8 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      />
      {value && !disabled ? (
        <button
          type="button"
          aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear selection"}
          onClick={() => {
            onChange("");
            closeList();
          }}
          className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground print:hidden"
        >
          <span aria-hidden="true">×</span>
        </button>
      ) : (
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground print:hidden"
        />
      )}
      {open && box
        ? createPortal(
            <ul
              id={listId}
              ref={listRef}
              role="listbox"
              aria-label={ariaLabel ? `${ariaLabel} options` : undefined}
              style={{
                top: box.top,
                left: box.left,
                minWidth: Math.max(box.width, 240),
                maxHeight: box.maxHeight,
              }}
              className="fixed z-50 overflow-y-auto rounded-md border border-input bg-popover py-1 text-sm shadow-lg print:hidden"
            >
              {matches.length === 0 ? (
                <li role="presentation" className="px-3 py-2 text-muted-foreground">
                  {emptyLabel}
                </li>
              ) : (
                matches.map((match, index) => {
                  const heading = match.group && match.group !== matches[index - 1]?.group;
                  return (
                    <li key={`${match.group}-${match.option.value}`} role="presentation">
                      {heading ? (
                        <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {match.group}
                        </p>
                      ) : null}
                      <div
                        id={`${listId}-option-${index}`}
                        role="option"
                        aria-selected={match.option.value === value}
                        aria-disabled={match.option.disabled || undefined}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => {
                          if (!match.option.disabled) setActiveIndex(index);
                        }}
                        onClick={() => select(match.option)}
                        className={cn(
                          "cursor-pointer px-3 py-1.5",
                          index === activeIndex && "bg-accent text-accent-foreground",
                          match.option.disabled && "cursor-not-allowed opacity-50",
                        )}
                      >
                        {match.option.label}
                      </div>
                    </li>
                  );
                })
              )}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}

export function ModuleStatus({
  sessionReady,
  allowed = true,
  status,
  errorMessage,
  empty,
  emptyLabel,
  onRetry,
  children,
}: {
  sessionReady: boolean;
  allowed?: boolean;
  status: ResourceStatus;
  errorMessage: string | null;
  empty: boolean;
  emptyLabel: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (!sessionReady || (allowed && (status === "idle" || status === "loading"))) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!allowed || status === "forbidden") {
    return (
      <Alert className="rounded-2xl">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>No access</AlertTitle>
        <AlertDescription>You do not have permission to view this module.</AlertDescription>
      </Alert>
    );
  }

  if (status === "error") {
    return (
      <Alert variant="destructive" className="rounded-2xl">
        <AlertTitle>Unable to load</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{errorMessage ?? "Something went wrong."}</p>
          <Button type="button" className="rounded-xl" onClick={onRetry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (empty) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return <>{children}</>;
}

export function SideSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  onSubmit,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: (event: FormEvent) => void;
  className?: string;
}) {
  const body = (
    <>
      <SheetHeader className="shrink-0 space-y-1 border-b bg-background px-6 py-5 pr-16 text-left">
        <SheetTitle>{title}</SheetTitle>
        {description ? (
          <SheetDescription>{description}</SheetDescription>
        ) : (
          <SheetDescription className="sr-only">{title}</SheetDescription>
        )}
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">{children}</div>
      {footer ? (
        <div className="flex flex-col-reverse gap-2 border-t px-6 py-4 sm:flex-row sm:justify-end">{footer}</div>
      ) : null}
    </>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:w-full sm:max-w-lg",
          className,
        )}
      >
        {onSubmit ? (
          <form onSubmit={onSubmit} className="flex h-full min-h-0 flex-1 flex-col">
            {body}
          </form>
        ) : (
          body
        )}
      </SheetContent>
    </Sheet>
  );
}

export function ConfirmRemoveDialog({
  open,
  title,
  description,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" className="rounded-xl" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="rounded-xl"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void Promise.resolve(onConfirm()).finally(() => setBusy(false));
            }}
          >
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-1">{children}</div>;
}

export function IconAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={cn("h-8 w-8 rounded-xl", className)}
            aria-label={label}
            onClick={onClick}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ViewAction({
  onClick,
  label = "View",
  className,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <IconAction label={label} onClick={onClick} className={className}>
      <Eye className="h-4 w-4" />
    </IconAction>
  );
}

export function EditAction({
  onClick,
  label = "Edit",
  className,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <IconAction label={label} onClick={onClick} className={className}>
      <Pencil className="h-4 w-4" />
    </IconAction>
  );
}

export function RemoveAction({
  onClick,
  label = "Remove",
  className,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <IconAction
      label={label}
      onClick={onClick}
      className={cn("text-destructive hover:text-destructive", className)}
    >
      <Trash2 className="h-4 w-4" />
    </IconAction>
  );
}

// ─── StatusBadge ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, string> = {
  new: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  contacted: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  qualified: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  discussion: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  quotation_sent: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  negotiation: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300",
  schedule_meeting: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
  closed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  booked: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  lead: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  client: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  vendor: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  employee: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  inactive: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  INCOME: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  EXPENSE: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  failed: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  scheduled: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  sending: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  sent: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  refunded: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  todo: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  in_review: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  done: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  morning: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  evening: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  full_day: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

// ─── ModulePage ───────────────────────────────────────────────────────────────

export type ModuleViewOption = {
  key: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
};

/** Shared view toggle presets so every module labels its views the same way. */
export const MODULE_VIEWS = {
  table: { key: "table", label: "Table view", shortLabel: "Table", icon: <List className="h-4 w-4" /> },
  card: { key: "card", label: "Card view", shortLabel: "Cards", icon: <LayoutGrid className="h-4 w-4" /> },
  calendar: {
    key: "calendar",
    label: "Calendar view",
    shortLabel: "Calendar",
    icon: <CalendarDays className="h-4 w-4" />,
  },
  kanban: { key: "kanban", label: "Kanban view", shortLabel: "Kanban", icon: <Columns className="h-4 w-4" /> },
  timeline: {
    key: "timeline",
    label: "Timeline view",
    shortLabel: "Timeline",
    icon: <History className="h-4 w-4" />,
  },
} satisfies Record<string, ModuleViewOption>;

export type ModuleSearch = {
  value: string;
  onChange: (value: string) => void;
  /** Called on Enter; omit when the list filters as you type */
  onSubmit?: () => void;
  placeholder: string;
};

export type ModuleSelection = {
  count: number;
  /** Singular / plural noun for the confirm dialog, e.g. ["contact", "contacts"] */
  noun: [string, string];
  onDelete: () => Promise<void>;
};

/** Tracks checked rows; ids that leave the list (filtered out or deleted) drop out of the selection. */
export function useRowSelection(ids: readonly string[]) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const selected = ids.filter((id) => picked.has(id));
  const all = ids.length > 0 && selected.length === ids.length;
  return {
    selected,
    all,
    some: selected.length > 0 && !all,
    isSelected: (id: string) => picked.has(id),
    toggle: (id: string) =>
      setPicked((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    toggleAll: () => setPicked(all ? new Set() : new Set(ids)),
    clear: () => setPicked(new Set()),
  };
}

export function SelectCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      onClick={(event) => event.stopPropagation()}
      className="h-4 w-4 cursor-pointer rounded border-input align-middle accent-primary"
    />
  );
}

/** Case-insensitive match used by pages that search the rows they already loaded. */
export function matchesSearch(query: string, fields: ReadonlyArray<string | null | undefined>): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.some((field) => field?.toLowerCase().includes(q));
}

export type RowSelection = ReturnType<typeof useRowSelection>;

/** Header cell with the select-all checkbox; renders nothing when the user cannot delete. */
export function SelectAllHead({ selection }: { selection?: RowSelection }) {
  if (!selection) return null;
  return (
    <TableHead className="w-12">
      <SelectCheckbox
        checked={selection.all}
        indeterminate={selection.some}
        onChange={selection.toggleAll}
        label="Select all rows"
      />
    </TableHead>
  );
}

export function SelectRowCell({ selection, id, label }: { selection?: RowSelection; id: string; label: string }) {
  if (!selection) return null;
  return (
    <TableCell className="w-12">
      <SelectCheckbox checked={selection.isSelected(id)} onChange={() => selection.toggle(id)} label={`Select ${label}`} />
    </TableCell>
  );
}

/** Bulk delete through the existing single-row remove; the store already toasts each failure. */
export function bulkRemove(
  selection: RowSelection,
  noun: [string, string],
  remove: (id: string) => Promise<unknown>,
): ModuleSelection {
  return {
    count: selection.selected.length,
    noun,
    onDelete: async () => {
      // shortcut: one request per row (no bulk endpoint), fine for page-sized selections
      for (const id of selection.selected) {
        try {
          await remove(id);
        } catch {
          // keep going; the store showed the error toast
        }
      }
      selection.clear();
    },
  };
}

export function ModulePage({
  actions,
  toolbar,
  search,
  filters,
  activeFilters = 0,
  selection,
  view,
  onViewChange,
  viewOptions,
  children,
}: {
  /** Primary action buttons (e.g. Add contact) */
  actions?: ReactNode;
  /** Free-form controls for pages that do not use search/filters */
  toolbar?: ReactNode;
  /** Search box at the top of the list panel */
  search?: ModuleSearch;
  /** Filter fields, shown under the toolbar when the Filter button is on */
  filters?: ReactNode;
  /** Number of filters that differ from their default; shown on the Filter button */
  activeFilters?: number;
  /** Checked rows; shows the bulk delete button */
  selection?: ModuleSelection;
  /** Currently active view key — supply to show the view toggle */
  view?: string;
  /** Called when user clicks a view toggle button */
  onViewChange?: (v: string) => void;
  /** Custom view options; defaults to [table, card] when view is provided */
  viewOptions?: ModuleViewOption[];
  children: ReactNode;
}) {
  const options = viewOptions ?? [MODULE_VIEWS.table, MODULE_VIEWS.card];
  const showViewToggle = view !== undefined && onViewChange !== undefined;
  const header = usePageHeader();
  // open on arrival when a filter is already applied (e.g. Dashboard -> Follow-ups for today)
  const [filtersOpen, setFiltersOpen] = useState(activeFilters > 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const hasPanel = Boolean(toolbar || search || filters || selection || showViewToggle);

  return (
    <div className="space-y-6">
      {header || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {header ? (
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{header.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{header.description}</p>
            </div>
          ) : (
            <span />
          )}
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}

      {hasPanel ? (
        /* list panel: bulk delete, search, filters and view toggle on top, then the table or card grid */
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
            {selection ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("h-9 w-9 shrink-0 rounded-lg", selection.count > 0 && "text-danger hover:text-danger")}
                  aria-label={
                    selection.count > 0 ? `Delete ${selection.count} selected` : "Delete selected (select rows first)"
                  }
                  disabled={selection.count === 0}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                {selection.count > 0 ? (
                  <span className="text-sm text-muted-foreground">{selection.count} selected</span>
                ) : null}
                <span className="h-6 w-px bg-border" aria-hidden />
              </>
            ) : null}
            {search ? (
              <form
                role="search"
                className="flex min-w-[12rem] flex-1 items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  search.onSubmit?.();
                }}
              >
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <input
                  type="search"
                  aria-label="Search"
                  value={search.value}
                  onChange={(event) => search.onChange(event.target.value)}
                  placeholder={search.placeholder}
                  className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </form>
            ) : null}
            {toolbar ? <div className="flex flex-1 flex-wrap items-end gap-3">{toolbar}</div> : null}
            {!search && !toolbar ? <span className="flex-1" /> : null}
            {filters ? (
              <Button
                type="button"
                variant={filtersOpen ? "secondary" : "ghost"}
                className="h-9 gap-2 rounded-lg"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <Filter className="h-4 w-4" />
                Filter
                {activeFilters > 0 ? (
                  <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                    {activeFilters}
                  </span>
                ) : null}
              </Button>
            ) : null}
            {showViewToggle ? (
              <div className="flex items-center gap-0.5 rounded-lg border p-1">
                {options.map((opt) => (
                  <Button
                    key={opt.key}
                    type="button"
                    size="sm"
                    variant={view === opt.key ? "secondary" : "ghost"}
                    className="h-7 gap-1.5 px-2.5 text-xs"
                    aria-label={opt.label}
                    onClick={() => onViewChange?.(opt.key)}
                  >
                    {opt.icon}
                    <span>{opt.shortLabel}</span>
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
          {filters && filtersOpen ? (
            <div className="flex flex-wrap items-end gap-3 border-b bg-muted/30 px-4 py-3">{filters}</div>
          ) : null}
          <div className="crm-panel-body">{children}</div>
        </div>
      ) : (
        children
      )}

      {selection ? (
        <ConfirmRemoveDialog
          open={confirmDelete}
          title={`Remove ${selection.count} ${selection.noun[selection.count === 1 ? 0 : 1]}?`}
          description="This removes every selected row. It cannot be undone from here."
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => selection.onDelete().finally(() => setConfirmDelete(false))}
        />
      ) : null}
    </div>
  );
}

export function SheetTabList({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-1 rounded-lg border p-1" role="tablist" aria-label={label}>
      {children}
    </div>
  );
}

export function SheetTabButton<T extends string>({
  id,
  selected,
  onSelect,
  children,
}: {
  id: T;
  selected: boolean;
  onSelect: (id: T) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={cn(
        "flex-1 rounded-md px-3 py-1.5 text-sm font-medium",
        selected ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
      onClick={() => onSelect(id)}
    >
      {children}
    </button>
  );
}
