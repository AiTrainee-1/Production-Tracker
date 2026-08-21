import type { Metadata } from "next";
import Link from "next/link";
import {
  ClipboardList,
  Factory,
  Gauge,
  Package,
  Target,
  Timer,
  Users,
} from "lucide-react";

import { KpiCard } from "@/components/kpi-card";
import { StatusPill } from "@/components/status-pill";
import { Alert, Card, CardBody, CardHeader, PageHead } from "@/components/ui/surface";
import { formatNumber, formatSigned, percent } from "@/lib/metrics";
import {
  fetchLineInchargeMap,
  fetchLines,
  fetchOrders,
  fetchProfiles,
  fetchShiftTemplates,
  loadFactorySummary,
} from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/time";
import { STAGES, STAGE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const supabase = await createClient();

  const [summary, orders, lines, profiles, templates, inchargeMap] = await Promise.all([
    loadFactorySummary(),
    fetchOrders(),
    fetchLines(),
    fetchProfiles(),
    fetchShiftTemplates(),
    fetchLineInchargeMap(),
  ]);

  const { data: assignments } = await supabase
    .from("order_assignments")
    .select("order_id, line_id");

  const assignedOrderIds = new Set(
    ((assignments as Array<{ order_id: string }>) ?? []).map((a) => a.order_id),
  );

  const openOrders = orders.filter((o) => o.status !== "completed");
  const unassignedOrders = openOrders.filter((o) => !assignedOrderIds.has(o.id));
  const linesWithoutIncharge = lines.filter(
    (l) => l.is_active && (inchargeMap.get(l.id) ?? []).length === 0,
  );
  const hasMd = profiles.some((p) => p.role === "md" && p.is_active);

  // The shipped default is deliberately weak so first sign-in works out of the
  // box; say so loudly until it is changed.
  const usingDefaultAdminPassword = process.env.ADMIN_PASSWORD === "admin123";

  const setupItems = [
    {
      done: lines.length > 0,
      label: "Production lines created",
      href: "/admin/lines",
      hint: `${lines.length} line${lines.length === 1 ? "" : "s"}`,
    },
    {
      done: templates.length > 0,
      label: "Shift timings configured",
      href: "/admin/shifts",
      hint: `${templates.length} set${templates.length === 1 ? "" : "s"}`,
    },
    {
      done: hasMd,
      label: "MD account created",
      href: "/admin/users",
      hint: hasMd ? "Ready" : "Missing",
    },
    {
      done: linesWithoutIncharge.length === 0 && lines.length > 0,
      label: "Every line has an in-charge",
      href: "/admin/lines",
      hint:
        linesWithoutIncharge.length === 0
          ? "Ready"
          : `${linesWithoutIncharge.length} without`,
    },
    {
      done: orders.length > 0,
      label: "Orders created",
      href: "/admin/orders",
      hint: `${orders.length} order${orders.length === 1 ? "" : "s"}`,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHead
        title="Overview"
        description={`Factory-wide position for ${formatDate(summary.date)}.`}
      />

      {/* ------------------------------------------------------ today's KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Planned today"
          value={formatNumber(summary.totals.plannedTotal)}
          unit="pcs"
          icon={Target}
          accent="brand"
          hint={`${summary.activeOrders} active order${summary.activeOrders === 1 ? "" : "s"} · ${summary.activeLines} line${summary.activeLines === 1 ? "" : "s"}`}
        />
        <KpiCard
          label="Produced so far"
          value={formatNumber(summary.totals.actualTotal)}
          unit="pcs"
          icon={Package}
          accent={summary.totals.status === "behind" ? "behind" : "ahead"}
          progress={summary.totals.achievement}
          progressTone={summary.totals.status === "behind" ? "behind" : "ahead"}
          hint={`Should be ${formatNumber(summary.totals.plannedToNow)} pcs by now`}
        />
        <KpiCard
          label="Achievement"
          value={percent(summary.totals.achievement)}
          icon={Gauge}
          accent="neutral"
          trend={<StatusPill status={summary.totals.status} size="sm" />}
          hint={`${formatSigned(summary.totals.variance)} pcs against plan`}
        />
        <KpiCard
          label="Running rate"
          value={formatNumber(summary.totals.ratePerHour)}
          unit="pcs/hr"
          icon={Timer}
          accent="neutral"
          hint={`Forecast ${formatNumber(summary.totals.projected)} pcs by close`}
        />
      </div>

      {usingDefaultAdminPassword && (
        <Alert tone="error" title="Default admin password is still in use">
          <code className="font-semibold">ADMIN_PASSWORD</code> is still set to
          the shipped default. Anyone who can reach this app can sign in as an
          administrator. Change it in <code>.env</code> (and in your Vercel
          environment variables), and change the password on the{" "}
          <Link href="/admin/users" className="font-semibold underline">
            admin account itself
          </Link>{" "}
          before this goes live.
        </Alert>
      )}

      {/* ---------------------------------------------------------- warnings */}
      {(unassignedOrders.length > 0 || linesWithoutIncharge.length > 0 || !hasMd) && (
        <div className="grid gap-3 lg:grid-cols-2">
          {!hasMd && (
            <Alert tone="warning" title="No MD account">
              <Link href="/admin/users" className="font-semibold underline">
                Create a Managing Director user
              </Link>{" "}
              so the dashboard can be reviewed.
            </Alert>
          )}
          {linesWithoutIncharge.length > 0 && (
            <Alert tone="warning" title="Lines without an in-charge">
              {linesWithoutIncharge.map((l) => l.code).join(", ")} —{" "}
              <Link href="/admin/lines" className="font-semibold underline">
                assign someone
              </Link>{" "}
              so output can be recorded.
            </Alert>
          )}
          {unassignedOrders.length > 0 && (
            <Alert tone="warning" title="Orders with no lines assigned">
              {unassignedOrders
                .slice(0, 4)
                .map((o) => o.order_number)
                .join(", ")}
              {unassignedOrders.length > 4 ? ` +${unassignedOrders.length - 4} more` : ""} —{" "}
              <Link href="/admin/orders" className="font-semibold underline">
                assign production lines
              </Link>
              .
            </Alert>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        {/* ------------------------------------------------ stage breakdown */}
        <Card>
          <CardHeader
            title="Today by stage"
            description="Planned versus actual across every active order."
          />
          <CardBody className="space-y-3">
            {STAGES.map((stage) => {
              const m = summary.byStage[stage];
              return (
                <div
                  key={stage}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2.5"
                >
                  <span className="text-sm font-medium text-ink">
                    {STAGE_LABEL[stage]}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="tnum text-sm">
                      <span className="font-semibold text-ink">
                        {formatNumber(m.actualTotal)}
                      </span>
                      <span className="text-ink-muted">
                        {" / "}
                        {formatNumber(m.plannedTotal)} pcs
                      </span>
                    </span>
                    <StatusPill status={m.status} size="sm" />
                  </span>
                </div>
              );
            })}
          </CardBody>
        </Card>

        {/* ---------------------------------------------------- setup state */}
        <Card>
          <CardHeader title="Setup checklist" description="What still needs attention." />
          <CardBody>
            <ul className="space-y-2">
              {setupItems.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex min-h-11 items-center gap-2.5 rounded-md px-2 transition-colors hover:bg-brand-50"
                  >
                    <span
                      aria-hidden
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        item.done
                          ? "bg-mint-200 text-mint-800"
                          : "bg-clay-100 text-clay-700"
                      }`}
                    >
                      {item.done ? "✓" : "!"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">
                      {item.label}
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">{item.hint}</span>
                    <span className="sr-only">
                      {item.done ? "Complete" : "Needs attention"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      {/* ------------------------------------------------------ quick links */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: "/admin/orders/new", label: "Create order", icon: ClipboardList },
          { href: "/admin/lines", label: "Production lines", icon: Factory },
          { href: "/admin/shifts", label: "Shift timings", icon: Timer },
          { href: "/admin/users", label: "Users", icon: Users },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-11 items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3.5 py-3 text-sm font-medium text-ink shadow-card transition-colors duration-200 hover:border-brand-300 hover:bg-brand-50"
          >
            <Icon className="size-4.5 text-brand-400" aria-hidden />
            {label}
          </Link>
        ))}
      </div>

      {orders.length === 0 && (
        <Alert tone="info" title="Getting started">
          Create your production lines, add a shift timing set if you use shifts,
          create the MD and line in-charge users, then create your first order and
          assign lines to it.
        </Alert>
      )}
    </div>
  );
}
