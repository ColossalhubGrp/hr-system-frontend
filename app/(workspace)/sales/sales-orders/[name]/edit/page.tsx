import Link from "next/link";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { OrderForm, type OrderFormConfig, type OrderFormInitial } from "@/components/stock-docs/order-form";
import { listStockItems } from "@/lib/frappe/stock-refs";
import { getSalesOrder } from "@/lib/frappe/sales/sales-order";
import { updateSalesOrderAction } from "../../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { name: string } }) {
  return { title: `Edit ${decodeURIComponent(params.name)} · Sales Orders · Colossal Hub` };
}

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

export default async function EditSalesOrderPage({ params }: { params: { name: string } }) {
  const name = decodeURIComponent(params.name);
  const [order, items] = await Promise.all([getSalesOrder(name), listStockItems()]);
  if (!order) notFound();
  if (order.docstatus !== 0) redirect(`/sales/sales-orders/${encodeURIComponent(name)}` as Route);

  const initial: OrderFormInitial = {
    name: order.name,
    party: order.customer,
    transactionDate: order.transactionDate,
    secondDate: order.deliveryDate,
    remarks: order.remarks,
    lines: order.items.map((l) => ({ item: l.item, itemName: l.itemName ?? "", qty: l.qty, rate: l.rate, uom: l.uom })),
  };

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/sales/sales-orders/${encodeURIComponent(name)}` as Route} className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {order.name}
      </Link>
      <PageHeader icon={ClipboardList} crumb="Sales · Orders" title={`Edit ${order.name}`} subtitle="Draft orders can be changed freely until you confirm them." />
      <OrderForm config={CONFIG} items={items} defaultDate={order.transactionDate} initial={initial} action={updateSalesOrderAction.bind(null, name)} />
    </div>
  );
}
