import Link from "next/link";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig, type OrderFormInitial } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { getSupplierQuotation } from "@/lib/frappe/buying/supplier-quotation";
import { updateSupplierQuotationAction } from "../../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { name: string } }) {
  return { title: `Edit ${decodeURIComponent(params.name)} · Supplier Quotes · Colossal Hub` };
}

const CONFIG: OrderFormConfig = {
  partyDoctype: "Supplier",
  partyLabel: "Supplier",
  partyPlaceholder: "Search a supplier…",
  dateLabel: "Quote date",
  secondDateLabel: "Valid until",
  itemsHint: "What the supplier has quoted, and at what price. Rate auto-fills from the item; edit as needed.",
  listHref: "/buying/supplier-quotations",
  noun: "quote",
};

export default async function EditSupplierQuotationPage({ params }: { params: { name: string } }) {
  const name = decodeURIComponent(params.name);
  const [quote, items] = await Promise.all([getSupplierQuotation(name), listStockItems()]);
  if (!quote) notFound();
  if (quote.docstatus !== 0) redirect(`/buying/supplier-quotations/${encodeURIComponent(name)}` as Route);

  const initial: OrderFormInitial = {
    name: quote.name,
    party: quote.supplier,
    transactionDate: quote.transactionDate,
    secondDate: quote.validTill,
    remarks: quote.terms,
    lines: quote.items.map((l) => ({ item: l.item, itemName: l.itemName ?? "", qty: l.qty, rate: l.rate, uom: l.uom })),
  };

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/buying/supplier-quotations/${encodeURIComponent(name)}` as Route} className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {quote.name}
      </Link>
      <PageHeader icon={FileText} crumb="Buying · Supplier Quotes" title={`Edit ${quote.name}`} subtitle="Draft quotes can be changed freely until you record them." />
      <OrderForm config={CONFIG} items={items} defaultDate={quote.transactionDate} initial={initial} action={updateSupplierQuotationAction.bind(null, name)} />
    </div>
  );
}
