import { FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClientViewSheet } from "@/components/modules/ClientViewSheet";
import {
  ContextActions,
  QuickFollowUpSheet,
  QuickPaymentSheet,
  QuickReminderSheet,
  type FollowUpActionTarget,
  type PaymentActionTarget,
  type ReminderActionTarget,
} from "@/components/modules/ContextActionSheets";
import { MonthCalendar, MonthNav } from "@/components/modules/MonthCalendar";
import {
  coversLocalDay,
  dayKey,
  monthGrid,
  monthRangeIso,
  type MonthChip,
} from "@/components/modules/month-calendar";
import {
  ConfirmRemoveDialog,
  EditAction,
  Field,
  MODULE_VIEWS,
  ModulePage,
  SelectAllHead,
  SelectRowCell,
  bulkRemove,
  useRowSelection,
  ModuleStatus,
  ChoiceSelect,
  NativeSelect,
  RemoveAction,
  RowActions,
  SideSheet,
  StatusBadge,
  ViewAction,
} from "@/components/modules/shared";
import { bookingDatesForClient } from "@/lib/crm/booking";
import {
  CLIENT_STATUS_LABELS,
  clientStatusOptions,
  formatDateTime,
  formatTime,
  parseLocalDateKey,
  personLine,
} from "@/lib/crm/display";
import { fetchContactDetail } from "@/lib/crm/remote";
import { useCrm } from "@/lib/crm/store";
import {
  CRM_PERMISSIONS,
  type CreateClientInput,
  type CrmCalendarEvent,
  type CrmClient,
  type CrmClientStatus,
} from "@/types/crm";

type ViewMode = "table" | "card" | "calendar";

const VIEW_OPTIONS = [MODULE_VIEWS.table, MODULE_VIEWS.card, MODULE_VIEWS.calendar];
const CALENDAR_PAGE_LIMIT = 500;

type FormState = {
  contactId: string;
  billingName: string;
  status: CrmClientStatus;
  gstin: string;
};

const EMPTY: FormState = {
  contactId: "",
  billingName: "",
  status: "active",
  gstin: "",
};

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.contactId) errors.contactId = "Contact is required";
  if (!form.billingName.trim()) errors.billingName = "Billing name is required";
  return errors;
}

function toInput(form: FormState): CreateClientInput {
  return {
    contactId: form.contactId,
    billingName: form.billingName.trim(),
    status: form.status,
    gstin: form.gstin.trim() || null,
  };
}

function startOfLocalDayIso(dateKey: string): string | undefined {
  const date = parseLocalDateKey(dateKey);
  return date ? date.toISOString() : undefined;
}

function endOfLocalDayIso(dateKey: string): string | undefined {
  const date = parseLocalDateKey(dateKey);
  if (!date) return undefined;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).toISOString();
}

export function ClientsModule({
  onOpenContact,
  onOpenPayments,
  createOnDate,
  onCreateOpened,
}: {
  onOpenContact: (contactId: string) => void;
  onOpenPayments: (clientId: string) => void;
  createOnDate?: string | null;
  onCreateOpened?: () => void;
}) {
  const crm = useCrm();
  const sessionReady = crm.status === "ready";
  const allowed = crm.hasPermission(CRM_PERMISSIONS.clientsRead);
  const [view, setView] = useState<ViewMode>("table");
  const [cursor, setCursor] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<CrmClient | null>(null);
  const [viewing, setViewing] = useState<CrmClient | null>(null);
  const [quickPayment, setQuickPayment] = useState<PaymentActionTarget | null>(null);
  const [quickReminder, setQuickReminder] = useState<ReminderActionTarget | null>(null);
  const [quickFollowUp, setQuickFollowUp] = useState<FollowUpActionTarget | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bookingsByContactId, setBookingsByContactId] = useState<Record<string, CrmCalendarEvent[]>>({});

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);
  const calendarRange = view === "calendar" ? monthRangeIso(cursor) : null;

  const reload = () => {
    void crm.loadClients({
      status: statusFilter ? (statusFilter as CrmClientStatus) : undefined,
      search: appliedSearch || undefined,
      from: calendarRange ? calendarRange.from : !dateRangeInvalid ? startOfLocalDayIso(fromDate) : undefined,
      to: calendarRange ? calendarRange.to : !dateRangeInvalid ? endOfLocalDayIso(toDate) : undefined,
      limit: calendarRange ? CALENDAR_PAGE_LIMIT : undefined,
    });
    if (crm.hasPermission(CRM_PERMISSIONS.contactsRead)) void crm.loadContacts({ type: "client", limit: 100 });
  };

  useEffect(() => {
    if (sessionReady && allowed) reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionReady, allowed, statusFilter, appliedSearch, fromDate, toDate, view, cursor]);

  useEffect(() => {
    const missing = crm.clients.items.filter((client) => !client.startsAt || !client.endsAt);
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(
      missing.map(async (client) => {
        const detail = await fetchContactDetail(client.contactId);
        return [client.contactId, detail.bookings] as const;
      }),
    )
      .then((rows) => {
        if (cancelled) return;
        setBookingsByContactId((current) => ({ ...current, ...Object.fromEntries(rows) }));
      })
      .catch(() => {
        // toast handled in store / request layer
      });
    return () => {
      cancelled = true;
    };
  }, [crm.clients.items]);

  const contactFor = (id: string) => crm.contacts.items.find((contact) => contact.id === id) ?? null;
  const contactName = (id: string) => contactFor(id)?.name ?? id;
  const clientLabel = (client: CrmClient) => {
    const contact = contactFor(client.contactId);
    return personLine(contact?.name ?? client.billingName, contact?.mobile);
  };
  const paymentTarget = (client: CrmClient): PaymentActionTarget => ({
    referenceType: "client",
    referenceId: client.id,
    enquiryId: client.convertedFromEnquiryId,
    bookingId: client.bookingId ?? null,
    label: clientLabel(client),
  });
  const reminderTarget = (client: CrmClient): ReminderActionTarget => ({
    contactId: client.contactId,
    enquiryId: client.convertedFromEnquiryId,
    label: clientLabel(client),
  });
  const followUpTarget = (client: CrmClient): FollowUpActionTarget | null =>
    client.convertedFromEnquiryId
      ? { enquiryId: client.convertedFromEnquiryId, label: clientLabel(client) }
      : null;
  const viewingContact = viewing ? contactFor(viewing.contactId) : null;

  const calendarByDay = useMemo(() => {
    const grouped = new Map<string, MonthChip[]>();
    for (const day of monthGrid(cursor)) {
      const key = dayKey(day);
      const chips = crm.clients.items
        .map((client) => ({
          client,
          dates: bookingDatesForClient(client, bookingsByContactId[client.contactId] ?? []),
        }))
        .filter(({ dates }) => coversLocalDay(dates.startsAt, dates.endsAt, day))
        .sort(
          (left, right) =>
            new Date(left.dates.startsAt ?? 0).getTime() - new Date(right.dates.startsAt ?? 0).getTime(),
        )
        .map(({ client, dates }): MonthChip => {
          const isStart = Boolean(dates.startsAt) && dayKey(new Date(dates.startsAt ?? 0)) === key;
          return {
            id: client.id,
            label: isStart ? `${formatTime(dates.startsAt)} ${client.billingName}` : client.billingName,
            className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
          };
        });
      if (chips.length > 0) grouped.set(key, chips);
    }
    return grouped;
  }, [bookingsByContactId, crm.clients.items, cursor]);

  const calendarMonthCount = useMemo(() => {
    let count = 0;
    for (const [key, chips] of calendarByDay) {
      const [year, month] = key.split("-");
      if (Number(year) === cursor.getFullYear() && Number(month) === cursor.getMonth() + 1) {
        count += chips.length;
      }
    }
    return count;
  }, [calendarByDay, cursor]);

  const clientContacts = crm.contacts.items.filter((contact) => contact.type === "client");

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, contactId: clientContacts[0]?.id ?? "" });
    setErrors({});
    setSheetOpen(true);
  };

  useEffect(() => {
    if (!createOnDate) return;
    openCreate();
    onCreateOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createOnDate]);

  const openEdit = (client: CrmClient) => {
    setEditing(client);
    setForm({
      contactId: client.contactId,
      billingName: client.billingName,
      status: client.status,
      gstin: client.gstin ?? "",
    });
    setErrors({});
    setSheetOpen(true);
  };

  const clientActions = (client: CrmClient) => (
    <div className="flex flex-wrap justify-end gap-1">
      <ContextActions
        onPay={crm.hasPermission(CRM_PERMISSIONS.paymentsCreate) ? () => setQuickPayment(paymentTarget(client)) : undefined}
        onRemind={crm.hasPermission(CRM_PERMISSIONS.calendarCreate) ? () => setQuickReminder(reminderTarget(client)) : undefined}
        onFollow={
          crm.hasPermission(CRM_PERMISSIONS.followUpsCreate) && followUpTarget(client)
            ? () => setQuickFollowUp(followUpTarget(client))
            : undefined
        }
      />
      <RowActions>
        <ViewAction onClick={() => setViewing(client)} />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-xl"
          onClick={() => onOpenContact(client.contactId)}
        >
          Contact
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-xl"
          onClick={() => onOpenPayments(client.id)}
        >
          Payments
        </Button>
        {crm.hasPermission(CRM_PERMISSIONS.clientsUpdate) ? <EditAction onClick={() => openEdit(client)} /> : null}
        {crm.hasPermission(CRM_PERMISSIONS.clientsDelete) ? (
          <RemoveAction onClick={() => setRemoveId(client.id)} />
        ) : null}
      </RowActions>
    </div>
  );

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try {
      if (editing) await crm.updateClient(editing.id, toInput(form));
      else await crm.createClient(toInput(form));
      setSheetOpen(false);
    } catch {
      // toast handled in store
    } finally {
      setBusy(false);
    }
  };

  const canDelete = crm.hasPermission(CRM_PERMISSIONS.clientsDelete);
  const selection = useRowSelection(crm.clients.items.map((client) => client.id));

  return (
    <ModulePage
      view={view}
      onViewChange={(next) => setView(next as ViewMode)}
      viewOptions={VIEW_OPTIONS}
      toolbar={view === "calendar" ? <MonthNav cursor={cursor} onChange={setCursor} /> : undefined}
      search={{
        value: search,
        onChange: setSearch,
        onSubmit: () => setAppliedSearch(search.trim()),
        placeholder: "Search billing name or GSTIN",
      }}
      filters={
        <>
          <Field id="client-status-filter" label="Status">
            <NativeSelect id="client-status-filter" aria-label="Status" value={statusFilter} onChange={setStatusFilter}>
              <option value="">All statuses</option>
              {clientStatusOptions()}
            </NativeSelect>
          </Field>
          {view === "calendar" ? null : (
            <>
              <Field id="client-from-date" label="From">
                <Input
                  id="client-from-date"
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => setFromDate(event.target.value)}
                  className="rounded-xl"
                />
              </Field>
              <Field id="client-to-date" label="To">
                <Input
                  id="client-to-date"
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => setToDate(event.target.value)}
                  className="rounded-xl"
                />
              </Field>
            </>
          )}
        </>
      }
      activeFilters={[statusFilter, fromDate, toDate].filter(Boolean).length}
      selection={canDelete && view === "table" ? bulkRemove(selection, ["booking", "bookings"], crm.removeClient) : undefined}
      actions={
        crm.hasPermission(CRM_PERMISSIONS.clientsCreate) ? (
          <Button type="button" className="rounded-xl" onClick={openCreate}>
            Add booking
          </Button>
        ) : null
      }
    >
      <ModuleStatus
        sessionReady={sessionReady}
        allowed={allowed}
        status={crm.clients.status}
        errorMessage={crm.clients.errorMessage}
        empty={view === "calendar" ? false : crm.clients.items.length === 0}
        emptyLabel="No bookings yet"
        onRetry={reload}
      >
        {view === "calendar" ? (
          <>
            <MonthCalendar
              cursor={cursor}
              byDay={calendarByDay}
              onOpen={(id) => {
                const client = crm.clients.items.find((item) => item.id === id);
                if (client) setViewing(client);
              }}
            />
            {calendarMonthCount === 0 ? (
              <p className="text-sm text-muted-foreground">No bookings this month</p>
            ) : null}
          </>
        ) : null}
        {view === "card" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {crm.clients.items.map((client) => {
              const dates = bookingDatesForClient(client, bookingsByContactId[client.contactId] ?? []);
              return (
                <Card key={client.id} className="rounded-xl">
                  <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base leading-snug">
                        <button
                          type="button"
                          className="text-left underline-offset-2 hover:underline"
                          onClick={() => setViewing(client)}
                        >
                          {client.billingName}
                        </button>
                      </CardTitle>
                      <CardDescription className="truncate">
                        {personLine(contactName(client.contactId), contactFor(client.contactId)?.mobile)}
                      </CardDescription>
                    </div>
                    <StatusBadge status={client.status} label={CLIENT_STATUS_LABELS[client.status]} />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <dl className="space-y-1 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Start</dt>
                        <dd className="text-right">{formatDateTime(dates.startsAt)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">End</dt>
                        <dd className="text-right">{formatDateTime(dates.endsAt)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">GSTIN</dt>
                        <dd className="truncate text-right">{client.gstin ?? "—"}</dd>
                      </div>
                    </dl>
                    {clientActions(client)}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : null}
        {view === "table" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <SelectAllHead selection={canDelete ? selection : undefined} />
                <TableHead>Billing name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Start date</TableHead>
                <TableHead>End date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crm.clients.items.map((client) => {
                const dates = bookingDatesForClient(client, bookingsByContactId[client.contactId] ?? []);
                return (
                  <TableRow key={client.id} data-state={selection.isSelected(client.id) ? "selected" : undefined}>
                    <SelectRowCell selection={canDelete ? selection : undefined} id={client.id} label={client.billingName} />
                    <TableCell className="font-medium">
                      <button
                        type="button"
                        className="text-left underline-offset-2 hover:underline"
                        onClick={() => setViewing(client)}
                      >
                        {client.billingName}
                      </button>
                    </TableCell>
                    <TableCell>{clientLabel(client)}</TableCell>
                    <TableCell>{formatDateTime(dates.startsAt)}</TableCell>
                    <TableCell>{formatDateTime(dates.endsAt)}</TableCell>
                    <TableCell>
                      <StatusBadge status={client.status} label={CLIENT_STATUS_LABELS[client.status]} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{client.gstin ?? "—"}</TableCell>
                    <TableCell>{clientActions(client)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : null}
      </ModuleStatus>

      <SideSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? "Edit booking" : "Add booking"}
        onSubmit={onSubmit}
        footer={
          <Button type="submit" className="rounded-xl" disabled={busy}>
            {editing ? "Save" : "Create"}
          </Button>
        }
      >
        {!editing ? (
          <Field id="client-contact" label="Contact" error={errors.contactId}>
            <ChoiceSelect
              id="client-contact"
              value={form.contactId}
              onChange={(value) => setForm((current) => ({ ...current, contactId: value }))}
              emptyLabel="Select booked contact"
              options={clientContacts.map((contact) => ({
                value: contact.id,
                label: contact.name,
                detail: contact.mobile,
                text: personLine(contact.name, contact.mobile),
              }))}
            />
          </Field>
        ) : null}
        <Field id="client-billing" label="Billing name" error={errors.billingName}>
          <Input
            id="client-billing"
            value={form.billingName}
            onChange={(event) => setForm((current) => ({ ...current, billingName: event.target.value }))}
            className="rounded-xl"
          />
        </Field>
        <Field id="client-status" label="Status">
          <NativeSelect
            id="client-status"
            value={form.status}
            onChange={(value) => setForm((current) => ({ ...current, status: value as CrmClientStatus }))}
          >
            {clientStatusOptions()}
          </NativeSelect>
        </Field>
        <Field id="client-gstin" label="GSTIN">
          <Input
            id="client-gstin"
            value={form.gstin}
            onChange={(event) => setForm((current) => ({ ...current, gstin: event.target.value }))}
            className="rounded-xl"
          />
        </Field>
      </SideSheet>

      <ClientViewSheet
        client={viewing}
        contact={viewingContact}
        onClose={() => setViewing(null)}
        onOpenContact={(contactId) => {
          setViewing(null);
          onOpenContact(contactId);
        }}
        onOpenPayments={(clientId) => {
          setViewing(null);
          onOpenPayments(clientId);
        }}
        onEdit={(client) => {
          setViewing(null);
          openEdit(client);
        }}
        onPay={(client) => {
          setViewing(null);
          setQuickPayment(paymentTarget(client));
        }}
        onRemind={(client) => {
          setViewing(null);
          setQuickReminder(reminderTarget(client));
        }}
        onFollow={(client) => {
          const target = followUpTarget(client);
          if (target) {
            setViewing(null);
            setQuickFollowUp(target);
          }
        }}
      />

      <QuickPaymentSheet target={quickPayment} onClose={() => setQuickPayment(null)} />
      <QuickReminderSheet target={quickReminder} onClose={() => setQuickReminder(null)} />
      <QuickFollowUpSheet target={quickFollowUp} onClose={() => setQuickFollowUp(null)} />

      <ConfirmRemoveDialog
        open={Boolean(removeId)}
        title="Remove booking"
        description="This booked record will be hidden from the list."
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          if (!removeId) return;
          void crm.removeClient(removeId).finally(() => setRemoveId(null));
        }}
      />
    </ModulePage>
  );
}
