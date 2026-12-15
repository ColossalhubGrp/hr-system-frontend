import "server-only";
import { frappeCall } from "./client";

/**
 * Shared reference lookups for the buying/selling document screens —
 * stock items, warehouses and the two party registers. Every call runs as
 * the signed-in user so Frappe applies row-level permissions. These feed the
 * pickers on order/quotation forms; the forms themselves post to the
 * colossal_stock whitelisted endpoints.
 */

export type StockItemRef = { code: string; name: string; uom: string; rate: number };
export type WarehouseRef = { name: string; label: string };
export type PartyRef = { name: string; label: string };

export async function listStockItems(limit = 500): Promise<StockItemRef[]> {
  const rows = await frappeCall<Array<Record<string, unknown>>>({
    method: "frappe.client.get_list",
    as: "user",
    args: {
      doctype: "Stock Item",
      fields: ["name", "item_name", "stock_uom", "standard_rate"],
      order_by: "item_name asc",
      limit_page_length: limit,
    },
  });
  return rows.map((r) => ({
    code: String(r.name ?? ""),
    name: String(r.item_name ?? r.name ?? ""),
    uom: String(r.stock_uom ?? "Nos"),
    rate: Number(r.standard_rate ?? 0),
  }));
}

export async function listWarehouses(): Promise<WarehouseRef[]> {
  try {
    const rows = await frappeCall<Array<Record<string, unknown>>>({
      method: "frappe.client.get_list",
      as: "user",
      args: {
        doctype: "Stock Warehouse",
        fields: ["name", "warehouse_name"],
        filters: [["is_group", "=", 0]],
        order_by: "warehouse_name asc",
        limit_page_length: 200,
      },
    });
    return rows.map((r) => ({
      name: String(r.name ?? ""),
      label: String(r.warehouse_name ?? r.name ?? ""),
    }));
  } catch {
    return [];
  }
}

export async function listStockCustomers(limit = 500): Promise<PartyRef[]> {
  const rows = await frappeCall<Array<Record<string, unknown>>>({
    method: "frappe.client.get_list",
    as: "user",
    args: {
      doctype: "Customer",
      fields: ["name", "customer_name"],
      order_by: "customer_name asc",
      limit_page_length: limit,
    },
  });
  return rows.map((r) => ({
    name: String(r.name ?? ""),
    label: String(r.customer_name ?? r.name ?? ""),
  }));
}

export async function listStockSuppliers(limit = 500): Promise<PartyRef[]> {
  const rows = await frappeCall<Array<Record<string, unknown>>>({
    method: "frappe.client.get_list",
    as: "user",
    args: {
      doctype: "Supplier",
      fields: ["name", "supplier_name"],
      order_by: "supplier_name asc",
      limit_page_length: limit,
    },
  });
  return rows.map((r) => ({
    name: String(r.name ?? ""),
    label: String(r.supplier_name ?? r.name ?? ""),
  }));
}
