"use client";

import { useCallback, useEffect, useState } from "react";
import { Package, Plus, Search, Loader2, X, ArrowLeftRight } from "lucide-react";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Item = {
  name: string;
  item_code: string;
  item_name: string;
  item_group: string;
  stock_uom: string;
  standard_rate: number;
  is_stock_item: 0 | 1;
  disabled: 0 | 1;
  barcode: string | null;
  on_hand: number;
};

type Warehouse = { name: string; warehouse_name: string };

type Purpose = "Receipt" | "Issue" | "Transfer";

/**
 * Inventory — items with live on-hand (Layer 2 stock ledger). Receive,
 * issue and transfer stock; the ledger keeps running quantity and
 * valuation per item × warehouse.
 */
export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<"none" | "add" | "move">("none");

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await apiClient.apiCall<{ items: Item[]; total: number }>(
        "colossal_stock.api.items.list_items",
        { search: q || undefined, limit_page_length: 100 },
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch {
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWarehouses = useCallback(async () => {
    try {
      const res = await apiClient.apiCall<Warehouse[]>(
        "colossal_stock.api.items.warehouses",
        {},
      );
      setWarehouses(res || []);
    } catch {
      setWarehouses([]);
    }
  }, []);

  useEffect(() => {
    void load("");
    void loadWarehouses();
  }, [load, loadWarehouses]);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Package className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-semibold text-foreground">Inventory</h1>
            <p className="text-sm text-muted-foreground">
              {total} item{total === 1 ? "" : "s"} · live stock levels
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant={panel === "move" ? "secondary" : "outline"}
            onClick={() => setPanel((p) => (p === "move" ? "none" : "move"))}
          >
            <ArrowLeftRight className="mr-1.5 h-4 w-4" />
            Move stock
          </Button>
          <Button onClick={() => setPanel((p) => (p === "add" ? "none" : "add"))}>
            {panel === "add" ? <X className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
            {panel === "add" ? "Close" : "Add item"}
          </Button>
        </div>
      </div>

      {panel === "add" && (
        <AddItemForm
          onCreated={() => {
            setPanel("none");
            void load(search);
          }}
        />
      )}

      {panel === "move" && (
        <MoveStockForm
          items={items}
          warehouses={warehouses}
          onDone={() => {
            setPanel("none");
            void load(search);
          }}
          onNeedWarehouse={loadWarehouses}
        />
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(search);
        }}
        className="relative max-w-md"
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code, name or barcode…"
          className="pl-9"
        />
      </form>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5">Code</th>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Group</th>
              <th className="px-4 py-2.5">Unit</th>
              <th className="px-4 py-2.5 text-right">Rate</th>
              <th className="px-4 py-2.5 text-right">On hand</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  No items yet. Add your first one.
                </td>
              </tr>
            ) : (
              items.map((it) => (
                <tr key={it.name} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-medium text-foreground">{it.item_code}</td>
                  <td className="px-4 py-2.5">{it.item_name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{it.item_group}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{it.stock_uom}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmtRate(it.standard_rate)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    <OnHand qty={it.on_hand} uom={it.stock_uom} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OnHand({ qty, uom }: { qty: number; uom: string }) {
  const v = Number(qty || 0);
  if (!v) return <span className="text-muted-foreground">—</span>;
  const positive = v > 0;
  return (
    <span className={positive ? "font-medium text-foreground" : "font-medium text-destructive"}>
      {v.toLocaleString(undefined, { maximumFractionDigits: 3 })}
      <span className="ml-1 text-xs font-normal text-muted-foreground">{uom}</span>
    </span>
  );
}

function MoveStockForm({
  items,
  warehouses,
  onDone,
  onNeedWarehouse,
}: {
  items: Item[];
  warehouses: Warehouse[];
  onDone: () => void;
  onNeedWarehouse: () => void;
}) {
  const [purpose, setPurpose] = useState<Purpose>("Receipt");
  const [item, setItem] = useState("");
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const needsSource = purpose === "Issue" || purpose === "Transfer";
  const needsTarget = purpose === "Receipt" || purpose === "Transfer";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOk(null);
    if (!item) return setError("Pick an item.");
    const q = Number(qty);
    if (!q || q <= 0) return setError("Enter a quantity greater than zero.");
    if (needsSource && !source) return setError("Pick a source warehouse.");
    if (needsTarget && !target) return setError("Pick a target warehouse.");
    if (purpose === "Transfer" && source === target)
      return setError("Source and target must differ.");

    setSaving(true);
    try {
      const row: Record<string, unknown> = { item, qty: q };
      if (purpose === "Receipt") row.rate = rate ? Number(rate) : 0;
      const res = await apiClient.apiCall<{ name: string }>(
        "colossal_stock.api.stock.submit_stock_entry",
        {
          purpose,
          source_warehouse: needsSource ? source : undefined,
          target_warehouse: needsTarget ? target : undefined,
          items: JSON.stringify([row]),
        },
      );
      setOk(`Posted ${res.name}.`);
      setQty("");
      setRate("");
      setTimeout(onDone, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't post the movement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex gap-1.5">
        {(["Receipt", "Issue", "Transfer"] as Purpose[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPurpose(p)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              purpose === p
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
          >
            {p === "Receipt" ? "Receive" : p}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Item *">
          <Select value={item} onChange={setItem}>
            <option value="">Select item…</option>
            {items.map((it) => (
              <option key={it.name} value={it.name}>
                {it.item_code} — {it.item_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Quantity *">
          <Input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" placeholder="0" />
        </Field>
        {purpose === "Receipt" && (
          <Field label="Rate (cost in)">
            <Input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" placeholder="0.00" />
          </Field>
        )}
        {needsSource && (
          <Field label="From warehouse *">
            <WarehouseSelect value={source} onChange={setSource} warehouses={warehouses} onEmpty={onNeedWarehouse} />
          </Field>
        )}
        {needsTarget && (
          <Field label="To warehouse *">
            <WarehouseSelect value={target} onChange={setTarget} warehouses={warehouses} onEmpty={onNeedWarehouse} />
          </Field>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      {ok && <p className="mt-2 text-xs text-emerald-600">{ok}</p>}
      <div className="mt-3 flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          {purpose === "Receipt" ? "Receive stock" : purpose === "Issue" ? "Issue stock" : "Transfer stock"}
        </Button>
      </div>
    </form>
  );
}

function WarehouseSelect({
  value,
  onChange,
  warehouses,
  onEmpty,
}: {
  value: string;
  onChange: (v: string) => void;
  warehouses: Warehouse[];
  onEmpty: () => void;
}) {
  useEffect(() => {
    if (warehouses.length === 0) onEmpty();
  }, [warehouses.length, onEmpty]);
  return (
    <Select value={value} onChange={onChange}>
      <option value="">Select warehouse…</option>
      {warehouses.map((w) => (
        <option key={w.name} value={w.name}>
          {w.warehouse_name}
        </option>
      ))}
    </Select>
  );
}

function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {children}
    </select>
  );
}

function AddItemForm({ onCreated }: { onCreated: () => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [rate, setRate] = useState("");
  const [barcode, setBarcode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.apiCall("colossal_stock.api.items.create_item", {
        item_code: code.trim(),
        item_name: name.trim() || undefined,
        standard_rate: rate ? Number(rate) : 0,
        barcode: barcode.trim() || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the item.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Item code *">
          <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. SKU-001" />
        </Field>
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name" />
        </Field>
        <Field label="Selling rate">
          <Input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" placeholder="0.00" />
        </Field>
        <Field label="Barcode">
          <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="optional" />
        </Field>
      </div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <div className="mt-3 flex justify-end">
        <Button type="submit" disabled={!code.trim() || saving}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          Create item
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function fmtRate(n: number | null | undefined) {
  const v = Number(n || 0);
  return v
    ? v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "—";
}
