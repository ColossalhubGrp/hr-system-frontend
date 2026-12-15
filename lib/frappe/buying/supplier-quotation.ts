import "server-only";
import { FrappeRequestError, frappeCall } from "../client";

/** Server-side helpers for Stock Supplier Quotation (colossal_stock). */

export type SupplierQuotationRow = {
  name: string;
  supplier: string;
  supplierName: string | null;
  status: string;
  transactionDate: string;
  validTill: string | null;
  totalAmount: number;
  materialRequest: string | null;
  purchaseOrder: string | null;
  summary: string;
  docstatus: 0 | 1 | 2;
};

export type SupplierQuotationLine = {
  item: string;
  itemName: string | null;
  qty: number;
  uom: string | null;
  rate: number;
  amount: number;
};

export type SupplierQuotationDetail = {
  name: string;
  supplier: string;
  supplierName: string | null;
  status: string;
  docstatus: 0 | 1 | 2;
  transactionDate: string;
  validTill: string | null;
  terms: string | null;
  totalQty: number;
  totalAmount: number;
  materialRequest: string | null;
  purchaseOrder: string | null;
  items: SupplierQuotationLine[];
};

export type SupplierQuotationCounts = { draft: number; open: number; won: number; openValue: number };

export type SupplierQuotationInput = {
  supplier: string;
  transactionDate: string;
  validTill?: string;
  terms?: string;
  items: Array<{ item: string; qty: number; rate: number; uom?: string }>;
};

export async function listSupplierQuotations(
  opts: { status?: string; limit?: number } = {},
): Promise<{ rows: SupplierQuotationRow[]; counts: SupplierQuotationCounts }> {
  let res: { quotations: Array<Record<string, unknown>> };
  try {
    res = await frappeCall<{ quotations: Array<Record<string, unknown>> }>({
      method: "colossal_stock.api.supplier_quotations.list_supplier_quotations",
      as: "user",
      args: { status: opts.status, limit_page_length: opts.limit ?? 200 },
    });
  } catch {
    return { rows: [], counts: { draft: 0, open: 0, won: 0, openValue: 0 } };
  }
  const rows: SupplierQuotationRow[] = (res.quotations ?? []).map((r) => ({
    name: String(r.name ?? ""),
    supplier: String(r.supplier ?? ""),
    supplierName: (r.supplier_name as string | null) ?? null,
    status: String(r.status ?? ""),
    transactionDate: String(r.transaction_date ?? ""),
    validTill: (r.valid_till as string | null) || null,
    totalAmount: Number(r.total_amount ?? 0),
    materialRequest: (r.material_request as string | null) || null,
    purchaseOrder: (r.purchase_order as string | null) || null,
    summary: String(r.summary ?? "—"),
    docstatus: (r.docstatus as 0 | 1 | 2) ?? 0,
  }));
  const counts: SupplierQuotationCounts = {
    draft: rows.filter((r) => r.status === "Draft").length,
    open: rows.filter((r) => r.status === "Submitted").length,
    won: rows.filter((r) => r.status === "Ordered").length,
    openValue: rows.filter((r) => r.status === "Submitted").reduce((a, r) => a + r.totalAmount, 0),
  };
  return { rows, counts };
}

export async function getSupplierQuotation(name: string): Promise<SupplierQuotationDetail | null> {
  try {
    const d = await frappeCall<Record<string, unknown>>({
      method: "colossal_stock.api.supplier_quotations.supplier_quotation",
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
      validTill: (d.valid_till as string | null) || null,
      terms: (d.terms as string | null) || null,
      totalQty: Number(d.total_qty ?? 0),
      totalAmount: Number(d.total_amount ?? 0),
      materialRequest: (d.material_request as string | null) || null,
      purchaseOrder: (d.purchase_order as string | null) || null,
      items: items.map((r) => ({
        item: String(r.item ?? ""),
        itemName: (r.item_name as string | null) ?? null,
        qty: Number(r.qty ?? 0),
        uom: (r.uom as string | null) ?? null,
        rate: Number(r.rate ?? 0),
        amount: Number(r.amount ?? 0),
      })),
    };
  } catch (e) {
    if (e instanceof FrappeRequestError && e.status === 404) return null;
    throw e;
  }
}

export async function createSupplierQuotation(input: SupplierQuotationInput): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.supplier_quotations.create_supplier_quotation",
    as: "user",
    verb: "POST",
    args: {
      supplier: input.supplier,
      transaction_date: input.transactionDate,
      valid_till: input.validTill || undefined,
      terms: input.terms || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function updateSupplierQuotation(name: string, input: SupplierQuotationInput): Promise<void> {
  await frappeCall({
    method: "colossal_stock.api.supplier_quotations.update_supplier_quotation",
    as: "user",
    verb: "POST",
    args: {
      name,
      supplier: input.supplier,
      transaction_date: input.transactionDate,
      valid_till: input.validTill || undefined,
      terms: input.terms || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function submitSupplierQuotation(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.supplier_quotations.submit_supplier_quotation", as: "user", verb: "POST", args: { name } });
}
export async function cancelSupplierQuotation(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.supplier_quotations.cancel_supplier_quotation", as: "user", verb: "POST", args: { name } });
}
export async function convertSupplierQuotationToOrder(name: string): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.supplier_quotations.convert_to_order",
    as: "user",
    verb: "POST",
    args: { name },
  });
}
