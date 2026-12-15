import Link from "next/link";
import type { Route } from "next";
import { FileText, Plus, Clock, CheckCircle2, Coins, ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { SummaryTile } from "@/components/common/summary-tile";
import { StatusPill } from "@/components/common/status-pill";
import { DataTable } from "@/components/common/data-table";
import { listSupplierQuotations, type SupplierQuotationRow } from "@/lib/frappe/buying/supplier-quotation";
import { ORDER_STATUS_TONES } from "@/components/stock-docs/status-tones";

export const metadata = { title: "Supplier Quotes · Buying · Colossal Hub" };
export const dynamic = "force-dynamic";

const STATUS_OPTIONS = ["All", "Draft", "Submitted", "Ordered", "Expired", "Cancelled"];

function money(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function SupplierQuotationsPage({ searchParams }: { searchParams: { status?: string } }) {
  const status = searchParams.status || "All";
  const { rows, counts } = await listSupplierQuotations({ status: status === "All" ? undefined : status });

  return (
    <div className="flex flex-col gap-5">
      <Link href="/buying" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Buying
      </Link>
      <PageHeader
        icon={FileText}
        crumb="Buying · Supplier Quotes"
        title="Supplier Quotes"
        subtitle="Prices suppliers have quoted you. Accept one and it becomes a purchase order in a click."
        actions={
          <Link
            href={"/buying/supplier-quotations/new" as Route}
            className="inline-flex h-10 items-center gap-1.5 rounded-chip bg-ink-800 px-4 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring"
          >
            <Plus className="h-4 w-4" />
            New quote
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="Draft" value={counts.draft} hint="Not yet recorded" icon={FileText} tone="amber" />
        <SummaryTile label="Open" value={counts.open} hint="Recorded, awaiting a decision" icon={Clock} tone="ink" />
        <SummaryTile label="Accepted" value={counts.won} hint="Turned into orders" icon={CheckCircle2} tone="rise" />
        <SummaryTile label="Open value" value={money(counts.openValue)} hint="Quoted, still in play" icon={Coins} tone="ash" />
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-chip border border-border/60 bg-muted/20 p-0.5">
        {STATUS_OPTIONS.map((s) => {
          const params = new URLSearchParams();
          if (s !== "All") params.set("status", s);
          return (
            <Link
              key={s}
              href={`/buying/supplier-quotations?${params.toString()}` as Route}
              className={`rounded-chip px-3 py-1 text-xs font-semibold transition ${
                status === s ? "bg-ink-800 text-white" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s}
            </Link>
          );
        })}
      </div>

      <DataTable<SupplierQuotationRow>
        rows={rows}
        rowKey={(r) => r.name}
        rowHref={(r) => `/buying/supplier-quotations/${encodeURIComponent(r.name)}`}
        empty={
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <FileText className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No supplier quotes in this view yet.</p>
            <Link href={"/buying/supplier-quotations/new" as Route} className="text-sm font-semibold text-primary hover:underline">
              Record the first one
            </Link>
          </div>
        }
        columns={[
          { header: "Quote", cell: (r) => <Link href={`/buying/supplier-quotations/${encodeURIComponent(r.name)}` as Route} className="font-mono text-sm font-semibold text-foreground hover:underline">{r.name}</Link> },
          { header: "Supplier", cell: (r) => r.supplierName ?? r.supplier },
          { header: "Items", cell: (r) => <span className="text-muted-foreground">{r.summary}</span>, className: "hidden lg:table-cell" },
          { header: "Valid until", cell: (r) => r.validTill ?? "—", className: "hidden md:table-cell" },
          { header: "Total", cell: (r) => money(r.totalAmount), className: "text-right tabular-nums" },
          { header: "Status", cell: (r) => <StatusPill status={r.status} tones={ORDER_STATUS_TONES} /> },
        ]}
      />
    </div>
  );
}
