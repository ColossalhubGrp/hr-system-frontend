import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { createPurchaseOrderAction } from "../actions";

export const metadata = { title: "New Purchase Order · Buying · Colossal Hub" };
export const dynamic = "force-dynamic";

const CONFIG: OrderFormConfig = {
  partyDoctype: "Supplier",
  partyLabel: "Supplier",
  partyPlaceholder: "Search a supplier…",
  dateLabel: "Order date",
  secondDateLabel: "Needed by",
  itemsHint: "What you're ordering from the supplier. Rate auto-fills from the item; edit as needed.",
  listHref: "/buying/purchase-orders",
  noun: "order",
};

export default async function NewPurchaseOrderPage() {
  const items = await listStockItems();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/buying/purchase-orders" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Purchase Orders
      </Link>
      <PageHeader icon={ClipboardList} crumb="Buying · Orders" title="New Purchase Order" subtitle="Record what you've committed to buy from a supplier." />
      <OrderForm config={CONFIG} items={items} defaultDate={today} action={createPurchaseOrderAction} />
    </div>
  );
}
