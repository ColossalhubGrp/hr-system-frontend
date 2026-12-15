import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList, FileText } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { StatusPill } from "@/components/common/status-pill";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ORDER_STATUS_TONES } from "@/components/stock-docs/status-tones";
import { SalesOrderActions } from "@/components/sales/sales-order-actions";
import { getSalesOrder } from "@/lib/frappe/sales/sales-order";
import { listWarehouses } from "@/lib/frappe/stock-refs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { name: string } }) {
  return { title: `${decodeURIComponent(params.name)} · Sales Orders · Colossal Hub` };
}

function money(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function SalesOrderDetailPage({ params }: { params: { name: string } }) {
  const name = decodeURIComponent(params.name);
  const [order, warehouses] = await Promise.all([getSalesOrder(name), listWarehouses()]);
  if (!order) notFound();

  const facts: Array<{ label: string; value: React.ReactNode }> = [
    { label: "Order date", value: order.transactionDate || "—" },
    { label: "Deliver by", value: order.deliveryDate || "—" },
    { label: "Total", value: money(order.totalAmount) },
  ];
  if (order.quotation) {
    facts.push({ label: "From quote", value: <span className="font-mono text-sm">{order.quotation}</span> });
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/sales/sales-orders" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Sales Orders
      </Link>
      <PageHeader
        icon={ClipboardList}
        crumb="Sales · Orders"
        title={order.name}
        subtitle={order.customerName ?? order.customer}
        actions={<SalesOrderActions name={order.name} docstatus={order.docstatus} status={order.status} warehouses={warehouses} />}
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-3 p-4">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Status</span>
            <StatusPill status={order.status} tones={ORDER_STATUS_TONES} />
          </div>
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col gap-1">
              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{f.label}</span>
              <span className="text-sm font-semibold text-foreground tabular-nums">{f.value}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-5 py-3 text-xs uppercase tracking-wide">Item</TableHead>
              <TableHead className="px-5 py-3 text-right text-xs uppercase tracking-wide">Qty</TableHead>
              <TableHead className="hidden px-5 py-3 text-xs uppercase tracking-wide sm:table-cell">Unit</TableHead>
              <TableHead className="px-5 py-3 text-right text-xs uppercase tracking-wide">Rate</TableHead>
              <TableHead className="px-5 py-3 text-right text-xs uppercase tracking-wide">Amount</TableHead>
              <TableHead className="px-5 py-3 text-right text-xs uppercase tracking-wide">Delivered</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((it, i) => {
              const outstanding = it.qty - it.deliveredQty;
              return (
                <TableRow key={i}>
                  <TableCell className="px-5 py-3">
                    <span className="font-medium text-foreground">{it.itemName ?? it.item}</span>
                    {it.itemName && it.itemName !== it.item && (
                      <span className="block text-xs text-muted-foreground">{it.item}</span>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-3 text-right tabular-nums">{it.qty}</TableCell>
                  <TableCell className="hidden px-5 py-3 sm:table-cell">{it.uom ?? "—"}</TableCell>
                  <TableCell className="px-5 py-3 text-right tabular-nums">{money(it.rate)}</TableCell>
                  <TableCell className="px-5 py-3 text-right tabular-nums">{money(it.amount)}</TableCell>
                  <TableCell className="px-5 py-3 text-right tabular-nums">
                    <span className={outstanding > 1e-9 ? "text-muted-foreground" : "text-rise"}>
                      {it.deliveredQty} / {it.qty}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {order.remarks && (
        <Card>
          <CardContent className="flex items-start gap-2 p-4 text-sm text-muted-foreground">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{order.remarks}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
