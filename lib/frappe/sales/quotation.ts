import "server-only";
import { FrappeRequestError, frappeCall } from "../client";

/** Server-side helpers for Stock Quotation (colossal_stock) — sales quotes. */

export type QuotationRow = {
  name: string;
  customer: string;
  customerName: string | null;
  status: string;
  transactionDate: string;
  validTill: string | null;
  totalAmount: number;
  salesOrder: string | null;
  summary: string;
  docstatus: 0 | 1 | 2;
};

export type QuotationLine = {
  item: string;
  itemName: string | null;
  qty: number;
  uom: string | null;
  rate: number;
  amount: number;
};

export type QuotationDetail = {
  name: string;
  customer: string;
  customerName: string | null;
  status: string;
  docstatus: 0 | 1 | 2;
  transactionDate: string;
  validTill: string | null;
  terms: string | null;
  totalQty: number;
  totalAmount: number;
  salesOrder: string | null;
  items: QuotationLine[];
};

export type QuotationCounts = { draft: number; open: number; won: number; openValue: number };

export type QuotationInput = {
  customer: string;
  transactionDate: string;
  validTill?: string;
  terms?: string;
  items: Array<{ item: string; qty: number; rate: number; uom?: string }>;
};

export async function listQuotations(
  opts: { status?: string; limit?: number } = {},
): Promise<{ rows: QuotationRow[]; counts: QuotationCounts }> {
  let res: { quotations: Array<Record<string, unknown>> };
  try {
    res = await frappeCall<{ quotations: Array<Record<string, unknown>> }>({
      method: "colossal_stock.api.quotations.list_quotations",
      as: "user",
      args: { status: opts.status, limit_page_length: opts.limit ?? 200 },
    });
  } catch {
    return { rows: [], counts: { draft: 0, open: 0, won: 0, openValue: 0 } };
  }
  const rows: QuotationRow[] = (res.quotations ?? []).map((r) => ({
    name: String(r.name ?? ""),
    customer: String(r.customer ?? ""),
    customerName: (r.customer_name as string | null) ?? null,
    status: String(r.status ?? ""),
    transactionDate: String(r.transaction_date ?? ""),
    validTill: (r.valid_till as string | null) || null,
    totalAmount: Number(r.total_amount ?? 0),
    salesOrder: (r.sales_order as string | null) || null,
    summary: String(r.summary ?? "—"),
    docstatus: (r.docstatus as 0 | 1 | 2) ?? 0,
  }));
  const counts: QuotationCounts = {
    draft: rows.filter((r) => r.status === "Draft").length,
    open: rows.filter((r) => r.status === "Submitted").length,
    won: rows.filter((r) => r.status === "Ordered").length,
    openValue: rows.filter((r) => r.status === "Submitted").reduce((a, r) => a + r.totalAmount, 0),
  };
  return { rows, counts };
}

export async function getQuotation(name: string): Promise<QuotationDetail | null> {
  try {
    const d = await frappeCall<Record<string, unknown>>({
      method: "colossal_stock.api.quotations.quotation",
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
      validTill: (d.valid_till as string | null) || null,
      terms: (d.terms as string | null) || null,
      totalQty: Number(d.total_qty ?? 0),
      totalAmount: Number(d.total_amount ?? 0),
      salesOrder: (d.sales_order as string | null) || null,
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

export async function createQuotation(input: QuotationInput): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.quotations.create_quotation",
    as: "user",
    verb: "POST",
    args: {
      customer: input.customer,
      transaction_date: input.transactionDate,
      valid_till: input.validTill || undefined,
      terms: input.terms || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function updateQuotation(name: string, input: QuotationInput): Promise<void> {
  await frappeCall({
    method: "colossal_stock.api.quotations.update_quotation",
    as: "user",
    verb: "POST",
    args: {
      name,
      customer: input.customer,
      transaction_date: input.transactionDate,
      valid_till: input.validTill || undefined,
      terms: input.terms || undefined,
      items: JSON.stringify(input.items),
    },
  });
}

export async function submitQuotation(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.quotations.submit_quotation", as: "user", verb: "POST", args: { name } });
}
export async function cancelQuotation(name: string): Promise<void> {
  await frappeCall({ method: "colossal_stock.api.quotations.cancel_quotation", as: "user", verb: "POST", args: { name } });
}
export async function convertQuotationToOrder(name: string): Promise<{ name: string }> {
  return await frappeCall<{ name: string }>({
    method: "colossal_stock.api.quotations.convert_to_order",
    as: "user",
    verb: "POST",
    args: { name },
  });
}
