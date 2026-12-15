import "server-only";
import { FrappeRequestError, frappeCall } from "../client";

/**
 * Server-side helpers for Stock Purchase Order (colossal_stock). Thin
 * wrappers over the whitelisted endpoints; mirrors sales/sales-order.ts.
 */

export type PurchaseOrderRow = {
  name: string;
  supplier: string;
  supplierName: string | null;
  status: string;
  transactionDate: string;
  requiredBy: string | null;
  totalAmount: number;
  materialRequest: string | null;
  summary: string;
  docstatus: 0 | 1 | 2;
};

export type PurchaseOrderLine = {
  item: string;
  itemName: string | null;
  qty: number;
  uom: string | null;
  rate: number;
  amount: number;
  receivedQty: number;
  rowName: string;
};

export type PurchaseOrderDetail = {
  name: string;
  supplier: string;
  supplierName: string | null;
  status: string;
  docstatus: 0 | 1 | 2;
  transactionDate: string;
  requiredBy: string | null;
  remarks: string | null;
  totalQty: number;
  totalAmount: number;
  materialRequest: string | null;
  supplierQuotation: string | null;
  items: PurchaseOrderLine[];
};

export type PurchaseOrderCounts = {
  draft: number;
  open: number;
  received: number;
  openValue: number;
};

export type PurchaseOrderInput = {
  supplier: string;
  transactionDate: string;
  requiredBy?: string;
  remarks?: string;
  items: Array<{ item: string; qty: number; rate: number; uom?: string }>;
};

export async function listPurchaseOrders(
  opts: { status?: string; limit?: number } = {},
): Promise<{ rows: PurchaseOrderRow[]; counts: PurchaseOrderCounts }> {
  let res: { purchase_orders: Array<Record<string, unknown>> };
  try {
    res = await frappeCall<{ purchase_orders: Array<Record<string, unknown>> }>({
      method: "colossal_stock.api.purchase_orders.list_purchase_orders",
      as: "user",
      args: { status: opts.status, limit_page_length: opts.limit ?? 200 },
    });
  } catch {
    return { rows: [], counts: { draft: 0, open: 0, received: 0, openValue: 0 } };
  }
  const rows: PurchaseOrderRow[] = (res.purchase_orders ?? []).map((r) => ({
    name: String(r.name ?? ""),
    supplier: String(r.supplier ?? ""),
    supplierName: (r.supplier_name as string | null) ?? null,
    status: String(r.status ?? ""),
    transactionDate: String(r.transaction_date ?? ""),
    requiredBy: (r.required_by as string | null) || null,
    totalAmount: Number(r.total_amount ?? 0),
    materialRequest: (r.material_request as string | null) || null,
    summary: String(r.summary ?? "—"),
    docstatus: (r.docstatus as 0 | 1 | 2) ?? 0,
  }));
  const counts: PurchaseOrderCounts = {
    draft: rows.filter((r) => r.status === "Draft").length,
    open: rows.filter((r) => r.status === "Submitted" || r.status === "Partially Received").length,
    received: rows.filter((r) => r.status === "Received").length,
    openValue: rows
      .filter((r) => r.status === "Submitted" || r.status === "Partially Received")
      .reduce((a, r) => a + r.totalAmount, 0),
  };
  return { rows, counts };
}

export async function getPurchaseOrder(name: string): Promise<PurchaseOrderDetail | null> {
  try {
    const d = await frappeCall<Record<string, unknown>>({
      method: "colossal_stock.api.purchase_orders.purchase_order",
      as: "user",
      args: { name },
    });
    const items = (d.items as Array<Record<string, unknown>>) ?? [];
    return {
      name: String(d.name ?? name),
      supplier: String(d.supplier ?? ""),
      supplierName: (d.supplier_name as string | null) ?? null,
      status: String(d.status ?? ""),
      docstatus: (d.docstatus as 0 | 1 | 2) ?? 0,
      transactionDate: String(d.transaction_date ?? ""),
      requiredBy: (d.required_by as string | null) || null,
      remarks: (d.remarks as string | null) || null,
      totalQty: Number(d.total_qty ?? 0),
      totalAmount: Number(d.total_amount ?? 0),
      materialRequest: (d.material_request as string | null) || null,
      supplierQuotation: (d.supplier_quotation as string | null) || null,
      items: items.map((r) => ({
        item: String(r.item ?? ""),
        itemName: (r.item_name as string | null) ?? null,
        qty: Number(r.qty ?? 0),
        uom: (r.uom as string | null) ?? null,
        rate: Number(r.rate ?? 0),
        amount: Number(r.amount ?? 0),
        receivedQty: Number(r.received_qty ?? 0),
        rowName: String(r.name ?? ""),
      })),
    };
  } catch (e) {
    if (e instanceof FrappeRequestError && e.status === 404) return null;
    throw e;
  }
}

export async function createPurchaseOrder(input: PurchaseOrderInput): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.purchase_orders.create_purchase_order",
    as: "user",
    verb: "POST",
    args: {
      supplier: input.supplier,
      transaction_date: input.transactionDate,
      required_by: input.requiredBy || undefined,
      remarks: input.remarks || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function updatePurchaseOrder(name: string, input: PurchaseOrderInput): Promise<void> {
  await frappeCall({
    method: "colossal_stock.api.purchase_orders.update_purchase_order",
    as: "user",
    verb: "POST",
    args: {
      name,
      supplier: input.supplier,
      transaction_date: input.transactionDate,
      required_by: input.requiredBy || undefined,
      remarks: input.remarks || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function submitPurchaseOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.purchase_orders.submit_purchase_order", as: "user", verb: "POST", args: { name } });
}
export async function cancelPurchaseOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.purchase_orders.cancel_purchase_order", as: "user", verb: "POST", args: { name } });
}
export async function closePurchaseOrder(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.purchase_orders.close_purchase_order", as: "user", verb: "POST", args: { name } });
}
export async function createReceiptFromOrder(
  name: string,
  warehouse: string,
  supplierInvoiceNo?: string,
): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.purchase_orders.create_receipt",
    as: "user",
    verb: "POST",
    args: { name, warehouse, supplier_invoice_no: supplierInvoiceNo || undefined },
  });
}
