import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { createSalesOrderAction } from "../actions";

export const metadata = { title: "New Sales Order · Sales · Colossal Hub" };
export const dynamic = "force-dynamic";

const CONFIG: OrderFormConfig = {
  partyDoctype: "Customer",
  partyLabel: "Customer",
  partyPlaceholder: "Search a customer…",
  dateLabel: "Order date",
  secondDateLabel: "Deliver by",
  itemsHint: "What the customer is ordering. Rate auto-fills from the item; edit as needed.",
  listHref: "/sales/sales-orders",
  noun: "order",
};

export default async function NewSalesOrderPage() {
  const items = await listStockItems();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/sales/sales-orders" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Sales Orders
      </Link>
      <PageHeader icon={ClipboardList} crumb="Sales · Orders" title="New Sales Order" subtitle="Record what a customer has committed to buy." />
      <OrderForm config={CONFIG} items={items} defaultDate={today} action={createSalesOrderAction} />
    </div>
  );
}
