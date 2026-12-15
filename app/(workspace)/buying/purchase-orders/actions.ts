"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createPurchaseOrder,
  updatePurchaseOrder,
  submitPurchaseOrder,
  cancelPurchaseOrder,
  closePurchaseOrder,
  createReceiptFromOrder,
} from "@/lib/frappe/buying/purchase-order";
import { toStockFormState, fieldErrorsFrom, type StockFormState } from "@/lib/frappe/stock-doc-errors";

export type FormState = StockFormState;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

const itemSchema = z.object({
  item: z.string().trim().min(1, "Item is required."),
  qty: z.coerce.number().gt(0, "Qty must be > 0."),
  rate: z.coerce.number().min(0, "Rate must be >= 0."),
  uom: z.string().trim().optional(),
});

const schema = z.object({
  party: z.string().trim().min(1, "Supplier is required."),
  transaction_date: isoDate,
  second_date: z.string().trim().optional(),
  remarks: z.string().trim().optional(),
  items_json: z
    .string()
    .trim()
    .default("[]")
    .transform((s) => {
      try {
        return JSON.parse(s);
      } catch {
        return [];
      }
    })
    .pipe(z.array(itemSchema).min(1, "Add at least one item.")),
});

const BASE = "/buying/purchase-orders";

export async function createPurchaseOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorsFrom(parsed.error.issues);
  let created: { name: string };
  try {
    created = await createPurchaseOrder({
      supplier: parsed.data.party,
      transactionDate: parsed.data.transaction_date,
      requiredBy: parsed.data.second_date || undefined,
      remarks: parsed.data.remarks || undefined,
      items: parsed.data.items_json,
    });
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(BASE);
  redirect(`${BASE}/${encodeURIComponent(created.name)}`);
}

export async function updatePurchaseOrderAction(name: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorsFrom(parsed.error.issues);
  try {
    await updatePurchaseOrder(name, {
      supplier: parsed.data.party,
      transactionDate: parsed.data.transaction_date,
      requiredBy: parsed.data.second_date || undefined,
      remarks: parsed.data.remarks || undefined,
      items: parsed.data.items_json,
    });
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(BASE);
  revalidatePath(`${BASE}/${name}`);
  redirect(`${BASE}/${encodeURIComponent(name)}`);
}

export async function submitPurchaseOrderAction(name: string): Promise<FormState> {
  try {
    await submitPurchaseOrder(name);
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(BASE);
  revalidatePath(`${BASE}/${name}`);
  return {};
}

export async function cancelPurchaseOrderAction(name: string): Promise<FormState> {
  try {
    await cancelPurchaseOrder(name);
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(BASE);
  revalidatePath(`${BASE}/${name}`);
  return {};
}

export async function closePurchaseOrderAction(name: string): Promise<FormState> {
  try {
    await closePurchaseOrder(name);
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(`${BASE}/${name}`);
  return {};
}

export async function createReceiptAction(name: string, warehouse: string, supplierInvoiceNo: string): Promise<FormState> {
  if (!warehouse) return { error: "Pick a warehouse to receive into." };
  try {
    await createReceiptFromOrder(name, warehouse, supplierInvoiceNo || undefined);
  } catch (err) {
    return toStockFormState(err);
  }
  revalidatePath(`${BASE}/${name}`);
  return {};
}
