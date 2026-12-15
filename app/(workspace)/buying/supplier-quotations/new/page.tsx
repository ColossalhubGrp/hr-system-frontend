import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { createSupplierQuotationAction } from "../actions";

export const metadata = { title: "New Supplier Quote · Buying · Colossal Hub" };
export const dynamic = "force-dynamic";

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

export default async function NewSupplierQuotationPage() {
  const items = await listStockItems();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/buying/supplier-quotations" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Supplier Quotes
      </Link>
      <PageHeader icon={FileText} crumb="Buying · Supplier Quotes" title="New Supplier Quote" subtitle="Record the prices a supplier has quoted you." />
      <OrderForm config={CONFIG} items={items} defaultDate={today} action={createSupplierQuotationAction} />
    </div>
  );
}
