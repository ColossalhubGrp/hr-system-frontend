import Link from "next/link";
import type { Route } from "next";
import {
  ShoppingCart, FileText, ClipboardList, Truck, Layers, ReceiptText, Wallet, FileInput,
  Plus, Clock, Coins, ChevronRight, PackageCheck,
} from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { SummaryTile } from "@/components/common/summary-tile";
import { StatusPill } from "@/components/common/status-pill";
import { Card, CardContent } from "@/components/ui/card";
import { ORDER_STATUS_TONES } from "@/components/stock-docs/status-tones";
import { PipelineCard } from "@/components/stock-docs/pipeline-card";
import { listSupplierQuotations } from "@/lib/frappe/buying/supplier-quotation";
import { listPurchaseOrders } from "@/lib/frappe/buying/purchase-order";

export const metadata = { title: "Buying · Colossal Hub" };
export const dynamic = "force-dynamic";

function money(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const QUICK_ACTIONS = [
  { label: "Supplier Quotes", href: "/buying/supplier-quotations", icon: FileText, desc: "Prices suppliers have quoted." },
  { label: "Purchase Orders", href: "/buying/purchase-orders", icon: ClipboardList, desc: "Confirmed orders awaiting goods." },
  { label: "Suppliers", href: "/buying/suppliers", icon: Truck, desc: "Who you buy from." },
  { label: "Supplier Groups", href: "/buying/supplier-groups", icon: Layers, desc: "Segments for reporting." },
  { label: "Purchase Invoices", href: "/accounting/purchase-invoices", icon: ReceiptText, desc: "Record supplier bills." },
  { label: "Payments", href: "/accounting/payment-entries", icon: Wallet, desc: "Pay suppliers, match to bills." },
  { label: "Accounts Payable", href: "/accounting/reports/accounts-payable", icon: FileInput, desc: "Who you owe, aged." },
];

export default async function BuyingLandingPage() {
  const [quotes, orders] = await Promise.all([listSupplierQuotations({ limit: 500 }), listPurchaseOrders({ limit: 500 })]);
  const recentOrders = orders.rows.slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ShoppingCart}
        crumb="Operations · Buying"
        title="Buying"
        subtitle="Quote, order, receive, pay — the whole way a purchase moves, in one place."
        actions={
          <div className="flex items-center gap-2">
            <Link href={"/buying/supplier-quotations/new" as Route} className="inline-flex h-10 items-center gap-1.5 rounded-chip border border-input px-4 text-sm font-semibold hover:bg-muted/40 focus-ring">
              <Plus className="h-4 w-4" /> Quote
            </Link>
            <Link href={"/buying/purchase-orders/new" as Route} className="inline-flex h-10 items-center gap-1.5 rounded-chip bg-ink-800 px-4 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring">
              <Plus className="h-4 w-4" /> Order
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile label="Open quotes" value={quotes.counts.open} hint="Awaiting a decision" icon={FileText} tone="ink" href="/buying/supplier-quotations?status=Submitted" />
        <SummaryTile label="Quote value in play" value={money(quotes.counts.openValue)} hint="Being considered" icon={Coins} tone="ash" />
        <SummaryTile label="Open orders" value={orders.counts.open} hint="Awaiting goods" icon={Clock} tone="ink" href="/buying/purchase-orders?status=Submitted" />
        <SummaryTile label="Order value to receive" value={money(orders.counts.openValue)} hint="Committed, not yet in" icon={Coins} tone="ash" />
      </div>

      <PipelineCard
        title="Buying pipeline"
        stages={[
          { label: "Draft", value: quotes.counts.draft + orders.counts.draft, tone: "bg-amber-400" },
          { label: "Open", value: quotes.counts.open + orders.counts.open, tone: "bg-primary" },
          { label: "Accepted / received", value: quotes.counts.won + orders.counts.received, tone: "bg-mint-400" },
        ]}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Jump to</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <Link key={a.href} href={a.href as Route} className="group focus-ring rounded-card">
                <Card className="h-full transition group-hover:border-primary/40">
                  <CardContent className="flex items-start gap-3 p-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="flex flex-col">
                      <span className="flex items-center gap-1 font-semibold text-foreground">
                        {a.label}
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
                      </span>
                      <span className="text-xs text-muted-foreground">{a.desc}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent orders</h2>
          <Link href={"/buying/purchase-orders" as Route} className="text-xs font-semibold text-primary hover:underline">View all</Link>
        </div>
        <Card className="overflow-hidden p-0">
          {recentOrders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <PackageCheck className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No purchase orders yet.</p>
              <Link href={"/buying/purchase-orders/new" as Route} className="text-sm font-semibold text-primary hover:underline">Create the first one</Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentOrders.map((o) => (
                <li key={o.name}>
                  <Link href={`/buying/purchase-orders/${encodeURIComponent(o.name)}` as Route} className="flex items-center gap-3 px-4 py-3 transition hover:bg-accent/50">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold text-foreground">{o.supplierName ?? o.supplier}</span>
                      <span className="truncate text-xs text-muted-foreground">{o.name} · {o.summary}</span>
                    </div>
                    <span className="hidden text-right text-sm tabular-nums text-foreground sm:block">{money(o.totalAmount)}</span>
                    <StatusPill status={o.status} tones={ORDER_STATUS_TONES} />
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
