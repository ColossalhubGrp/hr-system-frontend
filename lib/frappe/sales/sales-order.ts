import "server-only";
import { FrappeRequestError, frappeCall } from "../client";

/**
 * Server-side helpers for Stock Sales Order (colossal_stock). The backend
 * whitelisted endpoints shape the document, so these are thin wrappers; the
 * UI never touches the DocType directly.
 */

export type SalesOrderRow = {
  name: string;
  customer: string;
  customerName: string | null;
  status: string;
  transactionDate: string;
  deliveryDate: string | null;
  totalAmount: number;
  quotation: string | null;
  summary: string;
  docstatus: 0 | 1 | 2;
};

export type SalesOrderLine = {
  item: string;
  itemName: string | null;
  qty: number;
  uom: string | null;
  rate: number;
  amount: number;
  deliveredQty: number;
  rowName: string;
};

export type SalesOrderDetail = {
  name: string;
  customer: string;
  customerName: string | null;
  status: string;
  docstatus: 0 | 1 | 2;
  transactionDate: string;
  deliveryDate: string | null;
  remarks: string | null;
  totalQty: number;
  totalAmount: number;
  quotation: string | null;
  items: SalesOrderLine[];
};

export type SalesOrderCounts = {
  draft: number;
  open: number;
  delivered: number;
  openValue: number;
};

export type SalesOrderInput = {
  customer: string;
  transactionDate: string;
  deliveryDate?: string;
  remarks?: string;
  items: Array<{ item: string; qty: number; rate: number; uom?: string }>;
};

export async function listSalesOrders(
  opts: { status?: string; limit?: number } = {},
): Promise<{ rows: SalesOrderRow[]; counts: SalesOrderCounts }> {
  let res: { sales_orders: Array<Record<string, unknown>> };
  try {
    res = await frappeCall<{ sales_orders: Array<Record<string, unknown>> }>({
      method: "colossal_stock.api.sales_orders.list_sales_orders",
      as: "user",
      args: { status: opts.status, limit_page_length: opts.limit ?? 200 },
    });
  } catch {
    // Backend not yet deployed on this site — degrade to an empty list
    // rather than crashing the page.
    return { rows: [], counts: { draft: 0, open: 0, delivered: 0, openValue: 0 } };
  }
  const rows: SalesOrderRow[] = (res.sales_orders ?? []).map((r) => ({
    name: String(r.name ?? ""),
    customer: String(r.customer ?? ""),
    customerName: (r.customer_name as string | null) ?? null,
    status: String(r.status ?? ""),
    transactionDate: String(r.transaction_date ?? ""),
    deliveryDate: (r.delivery_date as string | null) || null,
    totalAmount: Number(r.total_amount ?? 0),
    quotation: (r.quotation as string | null) || null,
    summary: String(r.summary ?? "—"),
    docstatus: (r.docstatus as 0 | 1 | 2) ?? 0,
  }));
  const counts: SalesOrderCounts = {
    draft: rows.filter((r) => r.status === "Draft").length,
    open: rows.filter((r) => r.status === "Submitted" || r.status === "Partially Delivered").length,
    delivered: rows.filter((r) => r.status === "Delivered").length,
    openValue: rows
      .filter((r) => r.status === "Submitted" || r.status === "Partially Delivered")
      .reduce((a, r) => a + r.totalAmount, 0),
  };
  return { rows, counts };
}

export async function getSalesOrder(name: string): Promise<SalesOrderDetail | null> {
  try {
    const d = await frappeCall<Record<string, unknown>>({
      method: "colossal_stock.api.sales_orders.sales_order",
      as: "user",
      args: { name },
    });
    const items = (d.items as Array<Record<string, unknown>>) ?? [];
    return {
      name: String(d.name ?? name),
      customer: String(d.customer ?? ""),
      customerName: (d.customer_name as string | null) ?? null,
      status: String(d.status ?? ""),
      docstatus: (d.docstatus as 0 | 1 | 2) ?? 0,
      transactionDate: String(d.transaction_date ?? ""),
      deliveryDate: (d.delivery_date as string | null) || null,
      remarks: (d.remarks as string | null) || null,
      totalQty: Number(d.total_qty ?? 0),
      totalAmount: Number(d.total_amount ?? 0),
      quotation: (d.quotation as string | null) || null,
      items: items.map((r) => ({
        item: String(r.item ?? ""),
        itemName: (r.item_name as string | null) ?? null,
        qty: Number(r.qty ?? 0),
        uom: (r.uom as string | null) ?? null,
        rate: Number(r.rate ?? 0),
        amount: Number(r.amount ?? 0),
        deliveredQty: Number(r.delivered_qty ?? 0),
        rowName: String(r.name ?? ""),
      })),
    };
  } catch (e) {
    if (e instanceof FrappeRequestError && e.status === 404) return null;
    throw e;
  }
}

export async function createSalesOrder(input: SalesOrderInput): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.sales_orders.create_sales_order",
    as: "user",
    verb: "POST",
    args: {
      customer: input.customer,
      transaction_date: input.transactionDate,
      delivery_date: input.deliveryDate || undefined,
      remarks: input.remarks || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function updateSalesOrder(name: string, input: SalesOrderInput): Promise<void> {
  await frappeCall({
    method: "colossal_stock.api.sales_orders.update_sales_order",
    as: "user",
    verb: "POST",
    args: {
      name,
      customer: input.customer,
      transaction_date: input.transactionDate,
      delivery_date: input.deliveryDate || undefined,
      remarks: input.remarks || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function submitSalesOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.sales_orders.submit_sales_order", as: "user", verb: "POST", args: { name } });
}
export async function cancelSalesOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.sales_orders.cancel_sales_order", as: "user", verb: "POST", args: { name } });
}
export async function closeSalesOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.sales_orders.close_sales_order", as: "user", verb: "POST", args: { name } });
}
export async function reopenSalesOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.sales_orders.reopen_sales_order", as: "user", verb: "POST", args: { name } });
}
export async function createDeliveryFromOrder(
  name: string,
  warehouse: string,
): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.sales_orders.create_delivery",
    as: "user",
    verb: "POST",
    args: { name, warehouse },
  });
}
