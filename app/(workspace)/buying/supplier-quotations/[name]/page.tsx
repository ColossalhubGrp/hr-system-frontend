import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { StatusPill } from "@/components/common/status-pill";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ORDER_STATUS_TONES } from "@/components/stock-docs/status-tones";
import { SupplierQuotationActions } from "@/components/buying/supplier-quotation-actions";
import { getSupplierQuotation } from "@/lib/frappe/buying/supplier-quotation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { name: string } }) {
  return { title: `${decodeURIComponent(params.name)} · Supplier Quotes · Colossal Hub` };
}

function money(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function SupplierQuotationDetailPage({ params }: { params: { name: string } }) {
  const name = decodeURIComponent(params.name);
  const quote = await getSupplierQuotation(name);
  if (!quote) notFound();

  return (
    <div className="flex flex-col gap-5">
      <Link href="/buying/supplier-quotations" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Supplier Quotes
      </Link>
      <PageHeader
        icon={FileText}
        crumb="Buying · Supplier Quotes"
        title={quote.name}
        subtitle={quote.supplierName ?? quote.supplier}
        actions={<SupplierQuotationActions name={quote.name} docstatus={quote.docstatus} status={quote.status} />}
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-3 p-4">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Status</span>
            <StatusPill status={quote.status} tones={ORDER_STATUS_TONES} />
          </div>
          <Fact label="Quote date" value={quote.transactionDate || "—"} />
          <Fact label="Valid until" value={quote.validTill || "—"} />
          <Fact label="Total" value={money(quote.totalAmount)} />
          {quote.materialRequest && <Fact label="Against request" value={<span className="font-mono text-sm">{quote.materialRequest}</span>} />}
          {quote.purchaseOrder && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Converted to order</span>
              <Link
                href={`/buying/purchase-orders/${encodeURIComponent(quote.purchaseOrder)}` as Route}
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                {quote.purchaseOrder}
              </Link>
            </div>
          )}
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {quote.items.map((it, i) => (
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {quote.terms && (
        <Card>
          <CardContent className="flex items-start gap-2 p-4 text-sm text-muted-foreground">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="whitespace-pre-wrap">{quote.terms}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground tabular-nums">{value}</span>
    </div>
  );
}
