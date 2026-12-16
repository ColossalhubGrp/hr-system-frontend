"use client";

import { useCallback, useEffect, useState } from "react";
import { Truck, Loader2, Plus, Trash2, PackageCheck, PackageMinus, ClipboardList, ListChecks, RefreshCw, PackageOpen, Ship, ExternalLink } from "lucide-react";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LinkField } from "@/components/common/link-field";
import { PageHero, SegmentedTabs } from "@/components/stock/ui";
import { DocumentDrawerProvider, useOpenDocument } from "@/components/stock/document-drawer";

type Tab = "receive" | "deliver" | "packing" | "shipments" | "requests" | "picks" | "suppliers";

type ItemRef = { name: string; item_code: string; item_name: string; stock_uom: string; standard_rate: number };
type WarehouseRef = { name: string; warehouse_name: string };
type Supplier = { name: string; supplier_name: string; phone: string | null; email: string | null; tin: string | null; disabled: 0 | 1 };
type UomOption = { uom: string; conversion_factor: number };

type Line = { item: string; qty: string; uom: string; rate: string; uoms: UomOption[] };

const TABS: Array<{ id: Tab; label: string; icon: typeof Truck }> = [
  { id: "receive", label: "Receive stock", icon: PackageCheck },
  { id: "deliver", label: "Deliver stock", icon: PackageMinus },
  { id: "packing", label: "Packing", icon: PackageOpen },
  { id: "shipments", label: "Shipments", icon: Ship },
  { id: "requests", label: "Requests & reorder", icon: ClipboardList },
  { id: "picks", label: "Pick lists", icon: ListChecks },
  { id: "suppliers", label: "Suppliers", icon: Truck },
];

export default function StockTradePage() {
  const [tab, setTab] = useState<Tab>("receive");
  const [items, setItems] = useState<ItemRef[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRef[]>([]);

  useEffect(() => {
    apiClient
      .apiCall<{ items: ItemRef[] }>("colossal_stock.api.items.list_items", { limit_page_length: 500 })
      .then((r) => setItems(r.items || []))
      .catch(() => setItems([]));
    apiClient
      .apiCall<{ rows: WarehouseRef[] }>("colossal_stock.api.stock.list_warehouses", { include_disabled: 0 })
      .then((r) => setWarehouses(r.rows || []))
      .catch(() => setWarehouses([]));
  }, []);

  return (
    <DocumentDrawerProvider>
      <div className="flex flex-col gap-6 p-6">
        <PageHero
          title="Goods in & out"
          subtitle="Receive from suppliers, deliver to customers, request restocks and pick orders"
          icon={Truck}
        />

        <SegmentedTabs tabs={TABS} value={tab} onChange={setTab} />

        {tab === "receive" && <ReceiveTab items={items} warehouses={warehouses} />}
        {tab === "deliver" && <DeliverTab items={items} warehouses={warehouses} />}
        {tab === "packing" && <PackingTab />}
        {tab === "shipments" && <ShipmentsTab />}
        {tab === "requests" && <RequestsTab items={items} warehouses={warehouses} />}
        {tab === "picks" && <PicksTab items={items} warehouses={warehouses} />}
        {tab === "suppliers" && <SuppliersTab />}
      </div>
    </DocumentDrawerProvider>
  );
}

// Shared row-open helper: whole row opens the detail panel, but clicks that
// land on a button/link (e.g. Cancel) run their own action instead.
function openableRow(open: () => void) {
  return {
    onClick: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
      open();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter") { e.preventDefault(); open(); }
    },
    tabIndex: 0,
    role: "link" as const,
    className: "cursor-pointer",
  };
}

function Spin() {
  return <div className="grid h-24 place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
}

// Shared line editor: item + qty + unit (auto from item, dropdown if the item
// has bulk units) + optional rate.
function LineEditor({
  lines,
  setLines,
  items,
  withRate,
}: {
  lines: Line[];
  setLines: React.Dispatch<React.SetStateAction<Line[]>>;
  items: ItemRef[];
  withRate: boolean;
}) {
  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((cur) => cur.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickItem = async (i: number, item: string) => {
    const it = items.find((x) => x.name === item);
    setLine(i, { item, uom: it?.stock_uom || "", rate: withRate ? String(it?.standard_rate ?? "") : "", uoms: it ? [{ uom: it.stock_uom, conversion_factor: 1 }] : [] });
    if (item) {
      try {
        const r = await apiClient.apiCall<{ uoms: UomOption[] }>("colossal_stock.api.items.item_uoms", { item });
        setLines((cur) => cur.map((l, j) => (j === i ? { ...l, uoms: r.uoms || [] } : l)));
      } catch {
        /* keep base unit only */
      }
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {lines.map((l, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select
            value={l.item}
            onChange={(e) => pickItem(i, e.target.value)}
            className="h-9 min-w-56 flex-1 rounded-lg border border-border bg-card px-2 text-sm"
          >
            <option value="">Choose an item…</option>
            {items.map((it) => (
              <option key={it.name} value={it.name}>{it.item_code} — {it.item_name}</option>
            ))}
          </select>
          <Input value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} inputMode="decimal" placeholder="Qty" className="w-20 text-right" />
          {l.uoms.length > 1 ? (
            <select value={l.uom} onChange={(e) => setLine(i, { uom: e.target.value })} className="h-9 w-24 rounded-lg border border-border bg-card px-1.5 text-sm">
              {l.uoms.map((u) => (
                <option key={u.uom} value={u.uom}>{u.uom}{u.conversion_factor !== 1 ? ` (×${u.conversion_factor})` : ""}</option>
              ))}
            </select>
          ) : (
            <span className="w-16 text-xs text-muted-foreground">{l.uom || "unit"}</span>
          )}
          {withRate && (
            <Input value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} inputMode="decimal" placeholder="Rate" className="w-24 text-right" />
          )}
          <button
            type="button"
            onClick={() => setLines(lines.filter((_, j) => j !== i))}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-destructive"
            aria-label="Remove line"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setLines([...lines, { item: "", qty: "1", uom: "", rate: "", uoms: [] }])}
        className="self-start text-sm text-primary hover:underline"
      >
        + Add a line
      </button>
    </div>
  );
}

function payloadLines(lines: Line[], withRate: boolean) {
  return lines
    .filter((l) => l.item && Number(l.qty) > 0)
    .map((l) => ({ item: l.item, qty: Number(l.qty), uom: l.uom || undefined, ...(withRate ? { rate: Number(l.rate) || 0 } : {}) }));
}

function WarehousePick({ value, onChange, warehouses, label }: { value: string; onChange: (v: string) => void; warehouses: WarehouseRef[]; label: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-56 rounded-lg border border-border bg-card px-2 text-sm">
        <option value="">Choose…</option>
        {warehouses.map((w) => (
          <option key={w.name} value={w.name}>{w.warehouse_name}</option>
        ))}
      </select>
    </label>
  );
}

function Toast({ msg, error }: { msg: string | null; error?: boolean }) {
  if (!msg) return null;
  return <p className={`text-xs ${error ? "text-destructive" : "text-emerald-600"}`}>{msg}</p>;
}

// ── Receive stock (Purchase Receipt) ──────────────────────────────────
function ReceiveTab({ items, warehouses }: { items: ItemRef[]; warehouses: WarehouseRef[] }) {
  const [warehouse, setWarehouse] = useState("");
  const [supplier, setSupplier] = useState("");
  const [lines, setLines] = useState<Line[]>([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
  const [list, setList] = useState<Array<{ name: string; supplier: string | null; supplier_name: string | null; summary: string | null; posting_date: string; total_amount: number; docstatus: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ receipts: typeof list }>("colossal_stock.api.trade.list_purchase_receipts", {});
    setList(r.receipts || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const payload = payloadLines(lines, true);
    if (!warehouse) return setErr("Pick a warehouse to receive into.");
    if (payload.length === 0) return setErr("Add at least one item.");
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string; total_amount: number }>("colossal_stock.api.trade.create_purchase_receipt", {
        warehouse, supplier: supplier || undefined, items: JSON.stringify(payload),
      });
      setMsg(`Received — ${r.name}`);
      setLines([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't post the receipt.");
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (name: string) => {
    await apiClient.apiCall("colossal_stock.api.trade.cancel_purchase_receipt", { name });
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <WarehousePick value={warehouse} onChange={setWarehouse} warehouses={warehouses} label="Receive into" />
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Supplier (optional)
            <LinkField doctype="Supplier" value={supplier} onChange={setSupplier} placeholder="Search or add a supplier…" className="w-56" />
          </label>
        </div>
        <LineEditor lines={lines} setLines={setLines} items={items} withRate />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Receive stock</Button>
          <Toast msg={err} error />
          <Toast msg={msg} />
        </div>
      </div>
      <DocList doctype="Stock Purchase Receipt" partyLabel="Supplier" rows={list.map((r) => ({ name: r.name, title: r.summary || "—", meta: r.supplier_name || r.supplier || "—", date: r.posting_date, amount: r.total_amount, docstatus: r.docstatus }))} onCancel={cancel} />
    </div>
  );
}

// ── Deliver stock (Delivery Note) ─────────────────────────────────────
function DeliverTab({ items, warehouses }: { items: ItemRef[]; warehouses: WarehouseRef[] }) {
  const [warehouse, setWarehouse] = useState("");
  const [customer, setCustomer] = useState("");
  const [lines, setLines] = useState<Line[]>([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
  const [list, setList] = useState<Array<{ name: string; customer_name: string | null; summary: string | null; posting_date: string; total_amount: number; docstatus: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ notes: typeof list }>("colossal_stock.api.trade.list_delivery_notes", {});
    setList(r.notes || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const payload = payloadLines(lines, true);
    if (!warehouse) return setErr("Pick a warehouse to deliver from.");
    if (payload.length === 0) return setErr("Add at least one item.");
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string }>("colossal_stock.api.trade.create_delivery_note", {
        warehouse, customer: customer || undefined, items: JSON.stringify(payload),
      });
      setMsg(`Delivered — ${r.name}`);
      setLines([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't post the delivery.");
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (name: string) => {
    await apiClient.apiCall("colossal_stock.api.trade.cancel_delivery_note", { name });
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <WarehousePick value={warehouse} onChange={setWarehouse} warehouses={warehouses} label="Deliver from" />
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Customer (optional)
            <LinkField doctype="Customer" value={customer} onChange={setCustomer} placeholder="Search or add a customer…" className="w-56" />
          </label>
        </div>
        <LineEditor lines={lines} setLines={setLines} items={items} withRate />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Deliver stock</Button>
          <Toast msg={err} error />
          <Toast msg={msg} />
        </div>
      </div>
      <DocList doctype="Stock Delivery Note" partyLabel="Customer" rows={list.map((r) => ({ name: r.name, title: r.summary || "—", meta: r.customer_name || "—", date: r.posting_date, amount: r.total_amount, docstatus: r.docstatus }))} onCancel={cancel} />
    </div>
  );
}

// ── Packing (split a delivery into packages) ──────────────────────────

type PackableItem = { item: string; item_name: string; remaining: number; uom: string };
type PackLine = { item: string; item_name: string; uom: string; qty: string; max: number };
type DnRef = { name: string; customer_name: string | null; posting_date: string; total_amount: number };

function PackingTab() {
  const [dns, setDns] = useState<DnRef[]>([]);
  const [dn, setDn] = useState("");
  const [pkgNo, setPkgNo] = useState<number>(1);
  const [lines, setLines] = useState<PackLine[]>([]);
  const [netWeight, setNetWeight] = useState("");
  const [grossWeight, setGrossWeight] = useState("");
  const [remarks, setRemarks] = useState("");
  const [slips, setSlips] = useState<Array<{ name: string; delivery_note: string; customer_name: string | null; package_no: number; posting_date: string; gross_weight: number; weight_uom: string; summary: string | null; docstatus: number }>>([]);
  const openDoc = useOpenDocument();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiClient.apiCall<{ delivery_notes: DnRef[] }>("colossal_stock.api.logistics.shippable_delivery_notes", {}).then((r) => setDns(r.delivery_notes || [])).catch(() => setDns([]));
  }, []);

  const loadSlips = useCallback(async (deliveryNote: string) => {
    if (!deliveryNote) return setSlips([]);
    const r = await apiClient.apiCall<{ packing_slips: typeof slips }>("colossal_stock.api.logistics.list_packing_slips", { delivery_note: deliveryNote });
    setSlips(r.packing_slips || []);
  }, []);

  const pickDn = async (name: string) => {
    setDn(name); setMsg(null); setErr(null);
    if (!name) { setLines([]); setSlips([]); return; }
    const r = await apiClient.apiCall<{ next_package_no: number; customer_name: string | null; items: PackableItem[] }>("colossal_stock.api.logistics.packable_items", { delivery_note: name });
    setPkgNo(r.next_package_no || 1);
    setLines((r.items || []).map((it) => ({ item: it.item, item_name: it.item_name, uom: it.uom, qty: String(it.remaining), max: it.remaining })));
    void loadSlips(name);
  };

  const setQty = (item: string, qty: string) => setLines((ls) => ls.map((l) => (l.item === item ? { ...l, qty } : l)));

  const pack = async () => {
    const payload = lines.filter((l) => Number(l.qty) > 0).map((l) => ({ item: l.item, qty: Number(l.qty), uom: l.uom }));
    if (!dn) return setErr("Choose a delivery to pack.");
    if (payload.length === 0) return setErr("Add at least one item to the package.");
    const over = lines.find((l) => Number(l.qty) > l.max + 1e-9);
    if (over) return setErr(`Only ${over.max} of ${over.item_name} is left to pack.`);
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string }>("colossal_stock.api.logistics.create_packing_slip", {
        delivery_note: dn, items: JSON.stringify(payload), package_no: pkgNo,
        net_weight: netWeight || undefined, gross_weight: grossWeight || undefined, weight_uom: "Kg", remarks: remarks || undefined,
      });
      setMsg(`Packed — ${r.name}`);
      setNetWeight(""); setGrossWeight(""); setRemarks("");
      await pickDn(dn);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't pack this delivery.");
    } finally {
      setBusy(false);
    }
  };

  const cancelSlip = async (name: string) => {
    await apiClient.apiCall("colossal_stock.api.logistics.cancel_packing_slip", { name });
    void loadSlips(dn);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Split a confirmed delivery into packages — box 1 of 3, and so on. You can only pack what was delivered.</p>
      <div className="rounded-xl border bg-card p-4">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Delivery to pack
          <select value={dn} onChange={(e) => pickDn(e.target.value)} className="h-9 w-72 rounded-lg border border-border bg-card px-2 text-sm">
            <option value="">Choose a delivery…</option>
            {dns.map((d) => (
              <option key={d.name} value={d.name}>{d.name} — {d.customer_name || "—"}</option>
            ))}
          </select>
        </label>

        {dn && (
          <>
            <div className="mt-4 overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-4 py-2.5 text-right">Left to pack</th>
                    <th className="px-4 py-2.5 text-right">In this package</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Everything on this delivery is already packed.</td></tr>
                  ) : (
                    lines.map((l) => (
                      <tr key={l.item} className="border-b last:border-0">
                        <td className="px-4 py-2"><span className="font-medium text-foreground">{l.item_name}</span></td>
                        <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{l.max} {l.uom}</td>
                        <td className="px-4 py-2 text-right">
                          <Input type="number" value={l.qty} onChange={(e) => setQty(l.item, e.target.value)} className="h-8 w-24 text-right" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">Package no<Input type="number" value={String(pkgNo)} onChange={(e) => setPkgNo(Number(e.target.value) || 1)} className="h-9 w-24" /></label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">Net weight (kg)<Input type="number" value={netWeight} onChange={(e) => setNetWeight(e.target.value)} className="h-9 w-28" /></label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">Gross weight (kg)<Input type="number" value={grossWeight} onChange={(e) => setGrossWeight(e.target.value)} className="h-9 w-28" /></label>
              <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">Note<Input value={remarks} onChange={(e) => setRemarks(e.target.value)} className="h-9" placeholder="Optional" /></label>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Button onClick={pack} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <PackageOpen className="mr-1.5 h-4 w-4" />}Pack this box</Button>
              <Toast msg={err} error />
              <Toast msg={msg} />
            </div>
          </>
        )}
      </div>

      {dn && (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5">What&apos;s inside</th>
                <th className="px-4 py-2.5">No</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5 text-right">Gross</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {slips.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No packages yet.</td></tr>
              ) : (
                slips.map((s) => (
                  <tr key={s.name} {...openableRow(() => openDoc("Stock Packing Slip", s.name))} className={`border-b last:border-0 hover:bg-muted/30 cursor-pointer ${s.docstatus === 2 ? "opacity-50" : ""}`}>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-foreground">{s.summary || "Package"}</div>
                      <div className="text-xs text-muted-foreground">{s.name}</div>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.package_no || "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.posting_date}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{s.gross_weight ? `${s.gross_weight} ${s.weight_uom}` : "—"}</td>
                    <td className="px-4 py-2.5 text-right">{s.docstatus === 1 && <button type="button" onClick={() => cancelSlip(s.name)} className="text-xs text-destructive hover:underline">Cancel</button>}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Shipments (carrier handover + tracking) ───────────────────────────

type Parcel = { length: string; width: string; height: string; weight: string; count: string };
type ShipmentRow = { name: string; status: string; shipment_date: string; customer_name: string | null; carrier: string | null; tracking_no: string | null; total_parcels: number; total_weight: number; docstatus: number };

function shipmentTone(status: string) {
  if (status === "Delivered") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "Cancelled") return "border-rose-200 bg-rose-50 text-rose-700";
  if (status === "Booked" || status === "In Transit") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-border bg-muted/40 text-muted-foreground";
}

function ShipmentsTab() {
  const [warehouses, setWarehouses] = useState<WarehouseRef[]>([]);
  const [dns, setDns] = useState<DnRef[]>([]);
  const [pickup, setPickup] = useState("");
  const [customer, setCustomer] = useState("");
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [chosenDns, setChosenDns] = useState<string[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([{ length: "", width: "", height: "", weight: "", count: "1" }]);
  const [list, setList] = useState<ShipmentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const openDoc = useOpenDocument();

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ shipments: ShipmentRow[] }>("colossal_stock.api.logistics.list_shipments", {});
    setList(r.shipments || []);
  }, []);
  useEffect(() => {
    void load();
    apiClient.apiCall<WarehouseRef[]>("colossal_stock.api.items.warehouses", {}).then((r) => setWarehouses(r || [])).catch(() => setWarehouses([]));
    apiClient.apiCall<{ delivery_notes: DnRef[] }>("colossal_stock.api.logistics.shippable_delivery_notes", {}).then((r) => setDns(r.delivery_notes || [])).catch(() => setDns([]));
  }, [load]);

  const toggleDn = (name: string) => setChosenDns((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));
  const setParcel = (i: number, patch: Partial<Parcel>) => setParcels((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const addParcel = () => setParcels((ps) => [...ps, { length: "", width: "", height: "", weight: "", count: "1" }]);
  const removeParcel = (i: number) => setParcels((ps) => (ps.length > 1 ? ps.filter((_, j) => j !== i) : ps));

  const book = async () => {
    if (!pickup) return setErr("Choose where the shipment leaves from.");
    setBusy(true); setErr(null); setMsg(null);
    try {
      const parcelPayload = parcels.filter((p) => Number(p.weight) > 0 || Number(p.count) > 0).map((p) => ({
        length: Number(p.length) || 0, width: Number(p.width) || 0, height: Number(p.height) || 0, weight: Number(p.weight) || 0, count: Number(p.count) || 1,
      }));
      const r = await apiClient.apiCall<{ name: string }>("colossal_stock.api.logistics.create_shipment", {
        pickup_warehouse: pickup, customer: customer || undefined, carrier: carrier || undefined,
        tracking_no: tracking || undefined, tracking_url: trackingUrl || undefined,
        delivery_notes: JSON.stringify(chosenDns.map((d) => ({ delivery_note: d }))),
        parcels: JSON.stringify(parcelPayload),
      });
      setMsg(`Booked — ${r.name}`);
      setCarrier(""); setTracking(""); setTrackingUrl(""); setChosenDns([]); setParcels([{ length: "", width: "", height: "", weight: "", count: "1" }]);
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't book the shipment.");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (name: string, status: string) => {
    await apiClient.apiCall("colossal_stock.api.logistics.set_shipment_status", { name, status });
    void load();
  };
  const cancelShipment = async (name: string) => {
    await apiClient.apiCall("colossal_stock.api.logistics.cancel_shipment", { name });
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Hand one or more deliveries to a carrier, with tracking and parcel details.</p>
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <WarehousePick value={pickup} onChange={setPickup} warehouses={warehouses} label="Leaving from" />
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">Customer (optional)
            <LinkField doctype="Customer" value={customer} onChange={setCustomer} placeholder="Search or add a customer…" className="w-52" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">Carrier<Input value={carrier} onChange={(e) => setCarrier(e.target.value)} className="h-9 w-40" placeholder="e.g. DHL" /></label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">Tracking number<Input value={tracking} onChange={(e) => setTracking(e.target.value)} className="h-9 w-44" /></label>
          <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">Tracking link<Input value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} className="h-9" placeholder="https://…" /></label>
        </div>

        {dns.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Deliveries in this shipment</p>
            <div className="flex flex-wrap gap-2">
              {dns.map((d) => {
                const on = chosenDns.includes(d.name);
                return (
                  <button type="button" key={d.name} onClick={() => toggleDn(d.name)} className={`rounded-full border px-3 py-1 text-xs font-medium transition ${on ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted/40"}`}>
                    {d.name} · {d.customer_name || "—"}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Parcels</p>
          <div className="flex flex-col gap-2">
            {parcels.map((p, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">L (cm)<Input type="number" value={p.length} onChange={(e) => setParcel(i, { length: e.target.value })} className="h-8 w-20" /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">W (cm)<Input type="number" value={p.width} onChange={(e) => setParcel(i, { width: e.target.value })} className="h-8 w-20" /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">H (cm)<Input type="number" value={p.height} onChange={(e) => setParcel(i, { height: e.target.value })} className="h-8 w-20" /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">Weight (kg)<Input type="number" value={p.weight} onChange={(e) => setParcel(i, { weight: e.target.value })} className="h-8 w-24" /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">Count<Input type="number" value={p.count} onChange={(e) => setParcel(i, { count: e.target.value })} className="h-8 w-20" /></label>
                <button type="button" onClick={() => removeParcel(i)} className="mb-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button type="button" onClick={addParcel} className="self-start text-xs font-medium text-primary hover:underline">+ Add parcel</button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <Button onClick={book} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Ship className="mr-1.5 h-4 w-4" />}Book shipment</Button>
          <Toast msg={err} error />
          <Toast msg={msg} />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5">Going to</th>
              <th className="px-4 py-2.5">Carrier</th>
              <th className="px-4 py-2.5">Tracking</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No shipments yet.</td></tr>
            ) : (
              list.map((s) => (
                <tr key={s.name} {...openableRow(() => openDoc("Stock Shipment", s.name))} className={`border-b last:border-0 hover:bg-muted/30 cursor-pointer ${s.docstatus === 2 ? "opacity-50" : ""}`}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-foreground">{s.customer_name || "Shipment"}</div>
                    <div className="text-xs text-muted-foreground">{s.name}</div>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{s.carrier || "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{s.tracking_no || "—"}</td>
                  <td className="px-4 py-2.5"><span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${shipmentTone(s.status)}`}>{s.status}</span></td>
                  <td className="px-4 py-2.5 text-right">
                    {s.docstatus === 1 && s.status !== "Cancelled" && (
                      <div className="flex items-center justify-end gap-2">
                        {s.status !== "In Transit" && s.status !== "Delivered" && <button type="button" onClick={() => setStatus(s.name, "In Transit")} className="text-xs text-primary hover:underline">Mark sent</button>}
                        {s.status !== "Delivered" && <button type="button" onClick={() => setStatus(s.name, "Delivered")} className="text-xs text-emerald-700 hover:underline">Mark delivered</button>}
                        <button type="button" onClick={() => cancelShipment(s.name)} className="text-xs text-destructive hover:underline">Cancel</button>
                      </div>
                    )}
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

// ── Requests & reorder (Material Request) ─────────────────────────────
function RequestsTab({ items, warehouses }: { items: ItemRef[]; warehouses: WarehouseRef[] }) {
  const [lines, setLines] = useState<Line[]>([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
  const [list, setList] = useState<Array<{ name: string; purpose: string; status: string; transaction_date: string; required_by: string | null; summary: string | null }>>([]);
  const [shortfalls, setShortfalls] = useState<Array<{ item: string; item_name: string; uom: string; on_hand: number; reorder_level: number; suggested_qty: number }>>([]);
  const openDoc = useOpenDocument();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  void warehouses;

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ requests: typeof list }>("colossal_stock.api.trade.list_material_requests", {});
    setList(r.requests || []);
    const s = await apiClient.apiCall<{ shortfalls: typeof shortfalls }>("colossal_stock.api.trade.reorder_shortfalls", {});
    setShortfalls(s.shortfalls || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const payload = payloadLines(lines, false);
    if (payload.length === 0) return setErr("Add at least one item.");
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string }>("colossal_stock.api.trade.create_material_request", { items: JSON.stringify(payload), submit: 1 });
      setMsg(`Requested — ${r.name}`);
      setLines([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create the request.");
    } finally {
      setBusy(false);
    }
  };
  const autoReorder = async () => {
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string | null; count: number }>("colossal_stock.api.trade.create_reorder_request", { submit: 1 });
      setMsg(r.name ? `Created ${r.name} for ${r.count} item(s) below reorder level.` : "Nothing is below its reorder level.");
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't build the reorder request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {shortfalls.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">{shortfalls.length} item(s) at or below reorder level</p>
            <Button size="sm" onClick={autoReorder} disabled={busy}><RefreshCw className="mr-1.5 h-4 w-4" />Create reorder request</Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-amber-800 dark:text-amber-200">
            {shortfalls.slice(0, 8).map((s) => (
              <span key={s.item} className="rounded bg-amber-100 px-2 py-0.5 dark:bg-amber-900/50">{s.item_name}: {s.on_hand}/{s.reorder_level}</span>
            ))}
          </div>
        </div>
      )}
      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-medium text-foreground">New request</p>
        <LineEditor lines={lines} setLines={setLines} items={items} withRate={false} />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Submit request</Button>
          <Toast msg={err} error />
          <Toast msg={msg} />
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5">What&apos;s needed</th>
              <th className="px-4 py-2.5">Purpose</th>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No requests yet.</td></tr>
            ) : (
              list.map((r) => (
                <tr key={r.name} {...openableRow(() => openDoc("Stock Material Request", r.name))} className="border-b last:border-0 hover:bg-muted/30 cursor-pointer">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-foreground">{r.summary || "Request"}</div>
                    <div className="text-xs text-muted-foreground">{r.name}</div>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.purpose}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.transaction_date}</td>
                  <td className="px-4 py-2.5">{r.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Pick lists ────────────────────────────────────────────────────────
function PicksTab({ items, warehouses }: { items: ItemRef[]; warehouses: WarehouseRef[] }) {
  const [warehouse, setWarehouse] = useState("");
  const [lines, setLines] = useState<Line[]>([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
  const [list, setList] = useState<Array<{ name: string; warehouse: string | null; status: string; posting_date: string; summary: string | null }>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const openDoc = useOpenDocument();

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ pick_lists: typeof list }>("colossal_stock.api.trade.list_pick_lists", {});
    setList(r.pick_lists || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const payload = payloadLines(lines, false);
    if (payload.length === 0) return setErr("Add at least one item.");
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string }>("colossal_stock.api.trade.create_pick_list", { warehouse: warehouse || undefined, items: JSON.stringify(payload) });
      setMsg(`Created — ${r.name}`);
      setLines([{ item: "", qty: "1", uom: "", rate: "", uoms: [] }]);
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create the pick list.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="mb-3"><WarehousePick value={warehouse} onChange={setWarehouse} warehouses={warehouses} label="Pick from" /></div>
        <LineEditor lines={lines} setLines={setLines} items={items} withRate={false} />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Create pick list</Button>
          <Toast msg={err} error />
          <Toast msg={msg} />
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5">What to pick</th>
              <th className="px-4 py-2.5">Warehouse</th>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No pick lists yet.</td></tr>
            ) : (
              list.map((r) => (
                <tr key={r.name} {...openableRow(() => openDoc("Stock Pick List", r.name))} className="border-b last:border-0 hover:bg-muted/30 cursor-pointer">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-foreground">{r.summary || "Pick list"}</div>
                    <div className="text-xs text-muted-foreground">{r.name}</div>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.warehouse || "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.posting_date}</td>
                  <td className="px-4 py-2.5">{r.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Suppliers ─────────────────────────────────────────────────────────
function SuppliersTab() {
  const [list, setList] = useState<Supplier[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.apiCall<{ suppliers: Supplier[] }>("colossal_stock.api.trade.list_suppliers", { include_disabled: 1 });
    setList(r.suppliers || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true); setErr(null);
    try {
      await apiClient.apiCall("colossal_stock.api.trade.create_supplier", { supplier_name: name.trim(), phone: phone.trim() || undefined });
      setName(""); setPhone("");
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't add the supplier.");
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (s: Supplier) => {
    await apiClient.apiCall("colossal_stock.api.trade.set_supplier_disabled", { name: s.name, disabled: s.disabled ? 0 : 1 });
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-4">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">Name<Input value={name} onChange={(e) => setName(e.target.value)} className="w-56" placeholder="Supplier name" /></label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">Phone<Input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-44" placeholder="optional" /></label>
        <Button onClick={create} disabled={!name.trim() || busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Add supplier</Button>
        <Toast msg={err} error />
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5">Supplier</th>
              <th className="px-4 py-2.5">Phone</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No suppliers yet.</td></tr>
            ) : (
              list.map((s) => (
                <tr key={s.name} className={`border-b last:border-0 hover:bg-muted/30 ${s.disabled ? "opacity-50" : ""}`}>
                  <td className="px-4 py-2.5 font-medium text-foreground">{s.supplier_name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{s.phone || "—"}</td>
                  <td className="px-4 py-2.5">{s.disabled ? "Disabled" : "Active"}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Button size="sm" variant="ghost" onClick={() => toggle(s)}>{s.disabled ? "Enable" : "Disable"}</Button>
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

// Shared submitted-document list with cancel. The headline is "what moved"
// (the goods summary); the reference code sits small underneath it.
function DocList({
  rows,
  onCancel,
  doctype,
  partyLabel = "Party",
}: {
  rows: Array<{ name: string; title: string; meta: string; date: string; amount: number; docstatus: number }>;
  onCancel: (name: string) => void;
  doctype: string;
  /** Header for the counterparty column — "Supplier" when receiving,
   *  "Customer" when delivering. Defaults to the generic "Party". */
  partyLabel?: string;
}) {
  const openDoc = useOpenDocument();
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-2.5">What moved</th>
            <th className="px-4 py-2.5">{partyLabel}</th>
            <th className="px-4 py-2.5">Date</th>
            <th className="px-4 py-2.5 text-right">Amount</th>
            <th className="px-4 py-2.5"></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Nothing yet.</td></tr>
          ) : (
            rows.map((r) => (
              <tr key={r.name} {...openableRow(() => openDoc(doctype, r.name))} className={`border-b last:border-0 hover:bg-muted/30 cursor-pointer ${r.docstatus === 2 ? "opacity-50" : ""}`}>
                <td className="px-4 py-2.5">
                  <div className="font-medium text-foreground">{r.title || "—"}</div>
                  <div className="text-xs text-muted-foreground">{r.name}</div>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{r.meta}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{r.date}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{Number(r.amount).toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right">
                  {r.docstatus === 1 && (
                    <button type="button" onClick={() => onCancel(r.name)} className="text-xs text-destructive hover:underline">Cancel</button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
