import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ModulePage, ModuleStatus } from "@/components/modules/shared";
import {
  CONTACT_TYPE_LABELS,
  TASK_STATUS_LABELS,
  balanceClass,
  formatDate,
  formatMoney,
  paymentTypeClass,
} from "@/lib/crm/display";
import { useCrm } from "@/lib/crm/store";
import { CRM_CONTACT_TYPES, CRM_PERMISSIONS, CRM_TASK_STATUSES } from "@/types/crm";

export function DashboardModule({
  onOpenFollowUps,
}: {
  onOpenFollowUps?: (dueFilter: "today") => void;
}) {
  const { status: sessionStatus, hasPermission, dashboard, loadDashboard } = useCrm();
  const sessionReady = sessionStatus === "ready";
  const allowed = hasPermission(CRM_PERMISSIONS.dashboardRead);

  useEffect(() => {
    if (sessionReady && allowed) void loadDashboard();
  }, [sessionReady, allowed, loadDashboard]);

  const snapshot = dashboard.data;

  return (
    <ModulePage>
      <ModuleStatus
        sessionReady={sessionReady}
        allowed={allowed}
        status={dashboard.status}
        errorMessage={dashboard.errorMessage}
        empty={false}
        emptyLabel=""
        onRetry={() => void loadDashboard()}
      >
      {snapshot ? (
        <div className="space-y-6">
        <div className="grid overflow-hidden rounded-xl border bg-card sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Leads generated today" hint="New enquiries created today" value={snapshot.leadsGeneratedToday} />
          <button
            type="button"
            aria-label="Follow-ups for today"
            className="text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            onClick={() => onOpenFollowUps?.("today")}
          >
            <StatTile label="Follow-ups for today" hint="Open enquiries due for follow-up today" value={snapshot.followUpsToday} />
          </button>
          <StatTile
            label="Overdue follow-ups"
            hint="Open enquiries past next follow-up date"
            value={snapshot.overdueFollowUps}
            tone={snapshot.overdueFollowUps > 0 ? "danger" : undefined}
          />
          <StatTile label="Customer due dates" hint="Open enquiries due today" value={snapshot.customerDueToday} />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Due today</CardTitle>
              <CardDescription>Customer due dates on open enquiries</CardDescription>
            </CardHeader>
            <CardContent>
              {snapshot.customerDueItems.length ? (
                <ul className="space-y-2 text-sm">
                  {snapshot.customerDueItems.slice(0, 4).map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <span className="truncate">{item.title}</span>
                      <span className="text-muted-foreground">{formatDate(item.dueDate)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No customer due dates today</p>
              )}
            </CardContent>
          </Card>
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Open enquiries</CardTitle>
              <CardDescription>Cases that are not closed</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="flex justify-between">
                <span>Open</span>
                <span className="font-medium">{snapshot.enquiries.open}</span>
              </p>
              <p className="flex justify-between">
                <span>Closed</span>
                <span className="font-medium">{snapshot.enquiries.closed}</span>
              </p>
            </CardContent>
          </Card>
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Contacts by type</CardTitle>
              <CardDescription>Active parties in the CRM</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {CRM_CONTACT_TYPES.map((type) => (
                <p key={type} className="flex justify-between">
                  <span>{CONTACT_TYPE_LABELS[type]}</span>
                  <span className="font-medium">{snapshot.contactsByType[type] ?? 0}</span>
                </p>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Transaction this month</CardTitle>
              <CardDescription>Paid income, expense, and balance in the current month</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Income</p>
                <p className={cn("text-2xl font-semibold", paymentTypeClass("INCOME"))}>{formatMoney(snapshot.paymentsIncomeThisMonth)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Expense</p>
                <p className={cn("text-2xl font-semibold", paymentTypeClass("EXPENSE"))}>{formatMoney(snapshot.paymentsExpenseThisMonth)}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Balance</p>
                <p
                  className={cn(
                    "text-2xl font-semibold",
                    balanceClass(snapshot.paymentsIncomeThisMonth - snapshot.paymentsExpenseThisMonth),
                  )}
                >
                  {formatMoney(snapshot.paymentsIncomeThisMonth - snapshot.paymentsExpenseThisMonth)}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-xl md:col-span-2 xl:col-span-1">
            <CardHeader>
              <CardTitle>Tasks by status</CardTitle>
              <CardDescription>Work on the board</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {CRM_TASK_STATUSES.map((taskStatus) => (
                <p key={taskStatus} className="flex justify-between">
                  <span>{TASK_STATUS_LABELS[taskStatus]}</span>
                  <span className="font-medium">{snapshot.tasksByStatus[taskStatus] ?? 0}</span>
                </p>
              ))}
            </CardContent>
          </Card>
        </div>
        </div>
      ) : null}
      </ModuleStatus>
    </ModulePage>
  );
}

function StatTile({
  label,
  hint,
  value,
  tone,
}: {
  label: string;
  hint: string;
  value: number;
  tone?: "danger";
}) {
  return (
    <span className="block h-full border-b p-6 sm:border-r xl:border-b-0">
      <span className="block text-sm font-semibold">{label}</span>
      <span className={cn("mt-4 block text-3xl font-semibold tracking-tight", tone === "danger" && "text-danger")}>
        {value}
      </span>
      <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
    </span>
  );
}
