"use client";

import { useCallback, useEffect, useState } from "react";
import { Package, Plus, Search, Loader2, X } from "lucide-react";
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
};

/**
 * Inventory — masters layer. Lists items from colossal_stock and lets you
 * add one. On-hand quantity is a placeholder until the stock ledger (Bin)
 * layer lands.
 */
export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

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

  useEffect(() => {
    void load("");
  }, [load]);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Package className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-semibold text-foreground">Inventory</h1>
            <p className="text-sm text-muted-foreground">
              {total} item{total === 1 ? "" : "s"} · stock levels arrive with the stock ledger
            </p>
          </div>
        </div>
        <Button onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? <X className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
          {showAdd ? "Close" : "Add item"}
        </Button>
      </div>

      {showAdd && (
        <AddItemForm
          onCreated={() => {
            setShowAdd(false);
            void load(search);
          }}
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
                  <td className="px-4 py-2.5 text-right text-muted-foreground">—</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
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
