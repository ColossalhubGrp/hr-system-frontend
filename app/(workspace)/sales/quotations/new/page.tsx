import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { createQuotationAction } from "../actions";

export const metadata = { title: "New Quotation · Sales · Colossal Hub" };
export const dynamic = "force-dynamic";

const CONFIG: OrderFormConfig = {
  partyDoctype: "Customer",
  partyLabel: "Customer",
  partyPlaceholder: "Search a customer…",
  dateLabel: "Quote date",
  secondDateLabel: "Valid until",
  itemsHint: "What you're quoting, and at what price. Rate auto-fills from the item; edit as needed.",
  listHref: "/sales/quotations",
  noun: "quote",
};

export default async function NewQuotationPage() {
  const items = await listStockItems();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/sales/quotations" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Quotations
      </Link>
      <PageHeader icon={FileText} crumb="Sales · Quotations" title="New Quotation" subtitle="Put together a priced offer for a customer." />
      <OrderForm config={CONFIG} items={items} defaultDate={today} action={createQuotationAction} />
    </div>
  );
}
