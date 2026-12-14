"use client";

import { useCallback, useEffect, useState } from "react";
import { Settings2, Loader2, Check, Wand2, RotateCw, ClipboardList } from "lucide-react";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/stock/ui";

type Settings = {
  default_valuation_method: string;
  allow_negative_stock: 0 | 1 | boolean;
  auto_create_uom: 0 | 1 | boolean;
  default_warehouse: string | null;
  auto_reorder_enabled: 0 | 1 | boolean;
  auto_reorder_submit: 0 | 1 | boolean;
  auto_reorder_warehouse: string | null;
  perpetual_inventory: 0 | 1 | boolean;
  company: string | null;
  cost_center: string | null;
  stock_account: string | null;
  stock_received_account: string | null;
  cogs_account: string | null;
  stock_adjustment_account: string | null;
  post_sales_to_accounts: 0 | 1 | boolean;
  post_purchases_to_accounts: 0 | 1 | boolean;
  sales_income_account: string | null;
  sales_tax_account: string | null;
};
type WarehouseRef = { name: string; warehouse_name: string };
type Company = { name: string; company_name: string; default_currency: string };
type Account = { name: string; account_name: string; root_type: string; account_type: string };
type Shortfall = { item: string; item_name: string; uom: string; projected: number; reorder_level: number; suggested_qty: number };

const ACCOUNT_FIELDS: Array<{ key: keyof Settings; label: string; hint: string }> = [
  { key: "stock_account", label: "Stock on hand (asset)", hint: "What your stock is worth sits here." },
  { key: "stock_received_account", label: "Goods received, not yet billed", hint: "Holds goods you've received but not yet been invoiced for." },
  { key: "cogs_account", label: "Cost of goods sold", hint: "Where the cost of items you sell or issue lands." },
  { key: "stock_adjustment_account", label: "Stock adjustment", hint: "Counts, write-offs and opening balances post here." },
];

export default function StockSettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [warehouses, setWarehouses] = useState<WarehouseRef[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [costCenters, setCostCenters] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const [settingUpSales, setSettingUpSales] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<Shortfall[] | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [running, setRunning] = useState(false);
  const [reorderMsg, setReorderMsg] = useState<string | null>(null);
  const [reorderErr, setReorderErr] = useState<string | null>(null);

  const loadScoped = useCallback(async (company: string | null) => {
    if (!company) { setAccounts([]); setCostCenters([]); return; }
    const [a, c] = await Promise.all([
      apiClient.apiCall<{ accounts: Account[] }>("colossal_stock.api.settings.accounts", { company }),
      apiClient.apiCall<{ cost_centers: Array<{ name: string }> }>("colossal_stock.api.settings.cost_centers", { company }),
    ]);
    setAccounts(a.accounts || []);
    setCostCenters((c.cost_centers || []).map((x) => x.name));
  }, []);

  useEffect(() => {
    apiClient.apiCall<Settings>("colossal_stock.api.settings.get_settings", {}).then((r) => {
      setS(r);
      if (r.company) void loadScoped(r.company);
    });
    apiClient.apiCall<{ rows: WarehouseRef[] }>("colossal_stock.api.stock.list_warehouses", { include_disabled: 0 }).then((r) => setWarehouses(r.rows || []));
    apiClient.apiCall<{ companies: Company[] }>("colossal_stock.api.settings.companies", {}).then((r) => setCompanies(r.companies || []));
  }, [loadScoped]);

  const set = (patch: Partial<Settings>) => setS((cur) => (cur ? { ...cur, ...patch } : cur));
  const bool = (v: unknown) => v === 1 || v === true;

  const save = async () => {
    if (!s) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const payload = {
        default_valuation_method: s.default_valuation_method,
        allow_negative_stock: bool(s.allow_negative_stock) ? 1 : 0,
        auto_create_uom: bool(s.auto_create_uom) ? 1 : 0,
        default_warehouse: s.default_warehouse || "",
        auto_reorder_enabled: bool(s.auto_reorder_enabled) ? 1 : 0,
        auto_reorder_submit: bool(s.auto_reorder_submit) ? 1 : 0,
        auto_reorder_warehouse: s.auto_reorder_warehouse || "",
        perpetual_inventory: bool(s.perpetual_inventory) ? 1 : 0,
        company: s.company || "",
        cost_center: s.cost_center || "",
        stock_account: s.stock_account || "",
        stock_received_account: s.stock_received_account || "",
        cogs_account: s.cogs_account || "",
        stock_adjustment_account: s.stock_adjustment_account || "",
        post_sales_to_accounts: bool(s.post_sales_to_accounts) ? 1 : 0,
        post_purchases_to_accounts: bool(s.post_purchases_to_accounts) ? 1 : 0,
        sales_income_account: s.sales_income_account || "",
        sales_tax_account: s.sales_tax_account || "",
      };
      const r = await apiClient.apiCall<Settings>("colossal_stock.api.settings.save_settings", payload);
      setS(r);
      setMsg("Saved.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save the settings.");
    } finally {
      setBusy(false);
    }
  };

  const autoSetup = async () => {
    if (!s?.company) return setErr("Choose a company first.");
    setSettingUp(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<Settings>("colossal_stock.api.settings.setup_stock_accounts", { company: s.company });
      setS(r);
      await loadScoped(r.company);
      setMsg("Accounts set up and linked. Review them, then turn posting on and save.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't set up the accounts.");
    } finally {
      setSettingUp(false);
    }
  };

  const autoSetupSales = async () => {
    if (!s?.company) return setErr("Choose a company in the section above first.");
    setSettingUpSales(true); setErr(null); setMsg(null);
    try {
      const r = await apiClient.apiCall<Settings>("colossal_stock.api.settings.setup_sales_accounts", { company: s.company });
      setS(r);
      await loadScoped(r.company);
      setMsg("Sales accounts set up and linked. Review them, then save.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't set up the sales accounts.");
    } finally {
      setSettingUpSales(false);
    }
  };

  const loadPreview = async () => {
    setPreviewing(true); setReorderErr(null); setReorderMsg(null);
    try {
      const r = await apiClient.apiCall<{ shortfalls: Shortfall[] }>("colossal_stock.api.settings.reorder_preview", {});
      setPreview(r.shortfalls || []);
    } catch (e) {
      setReorderErr(e instanceof Error ? e.message : "Couldn't check reorder levels.");
    } finally {
      setPreviewing(false);
    }
  };

  const runReorder = async () => {
    setRunning(true); setReorderErr(null); setReorderMsg(null);
    try {
      const r = await apiClient.apiCall<{ name: string | null; count: number; status?: string }>("colossal_stock.api.settings.run_auto_reorder", {});
      if (!r.count) {
        setReorderMsg("Nothing is below its reorder level right now.");
      } else {
        setReorderMsg(`Created a purchase request for ${r.count} item${r.count === 1 ? "" : "s"}${r.name ? ` (${r.name})` : ""}.`);
      }
      setPreview(null);
    } catch (e) {
      setReorderErr(e instanceof Error ? e.message : "Couldn't raise the reorder request.");
    } finally {
      setRunning(false);
    }
  };

  if (!s) {
    return <div className="grid h-64 place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  }

  const perpetual = bool(s.perpetual_inventory);
  const salesPosting = bool(s.post_sales_to_accounts);

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHero
        title="Stock settings"
        subtitle="How stock is costed, whether it can go below zero, and keeping your accounts in step"
        icon={Settings2}
      />

      {/* Operational */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold text-foreground">How stock behaves</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Default costing method
            <select value={s.default_valuation_method || "FIFO"} onChange={(e) => set({ default_valuation_method: e.target.value })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
              <option value="FIFO">FIFO — oldest cost first</option>
              <option value="Moving Average">Moving Average — blended cost</option>
            </select>
            <span className="text-[11px]">Used for items that don&apos;t set their own.</span>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Default warehouse
            <select value={s.default_warehouse || ""} onChange={(e) => set({ default_warehouse: e.target.value || null })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
              <option value="">—</option>
              {warehouses.map((w) => (<option key={w.name} value={w.name}>{w.warehouse_name}</option>))}
            </select>
          </label>
        </div>
        <div className="mt-5 flex flex-col gap-3">
          <Toggle checked={bool(s.allow_negative_stock)} onChange={(v) => set({ allow_negative_stock: v ? 1 : 0 })}
            label="Allow stock to go below zero"
            hint="Off (recommended): a sale or issue is blocked when there isn't enough on hand." />
          <Toggle checked={bool(s.auto_create_uom)} onChange={(v) => set({ auto_create_uom: v ? 1 : 0 })}
            label="Create new units automatically"
            hint="Typing a new unit name (e.g. “Crate”) creates it on the spot." />
        </div>
      </section>

      {/* Automatic reordering */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-1 text-sm font-semibold text-foreground">Automatic reordering</h2>
        <p className="mb-4 text-xs text-muted-foreground">Each day, create a purchase request for items that have fallen to their reorder level, so you don&apos;t run out.</p>
        <div className="flex flex-col gap-3">
          <Toggle checked={bool(s.auto_reorder_enabled)} onChange={(v) => set({ auto_reorder_enabled: v ? 1 : 0 })}
            label="Raise purchase requests automatically"
            hint="Each day, create a purchase request for items that have fallen to their reorder level." />
          {bool(s.auto_reorder_enabled) && (
            <div className="flex flex-col gap-5 border-t pt-5">
              <Toggle checked={bool(s.auto_reorder_submit)} onChange={(v) => set({ auto_reorder_submit: v ? 1 : 0 })}
                label="Confirm the request automatically"
                hint="Off: the request waits as a draft for someone to review." />
              <label className="flex max-w-sm flex-col gap-1 text-xs text-muted-foreground">
                Request stock for warehouse
                <select value={s.auto_reorder_warehouse || ""} onChange={(e) => set({ auto_reorder_warehouse: e.target.value || null })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">Use the default warehouse</option>
                  {warehouses.map((w) => (<option key={w.name} value={w.name}>{w.warehouse_name}</option>))}
                </select>
                <span className="text-[11px]">Where the requested stock should land.</span>
              </label>
            </div>
          )}
        </div>

        <div className="mt-5 border-t pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadPreview} disabled={previewing}>
              {previewing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-1.5 h-4 w-4" />}Check what&apos;s low
            </Button>
            <Button size="sm" onClick={runReorder} disabled={running}>
              {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCw className="mr-1.5 h-4 w-4" />}Run reorder now
            </Button>
            {reorderErr && <p className="text-xs text-destructive">{reorderErr}</p>}
            {reorderMsg && <p className="text-xs text-emerald-600">{reorderMsg}</p>}
          </div>

          {preview && (
            preview.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">Nothing is below its reorder level right now.</p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Item</th>
                      <th className="px-3 py-2 text-right font-medium">On hand</th>
                      <th className="px-3 py-2 text-right font-medium">Reorder at</th>
                      <th className="px-3 py-2 text-right font-medium">Would request</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r) => (
                      <tr key={r.item} className="border-t">
                        <td className="px-3 py-2 text-foreground">{r.item_name}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.projected} {r.uom}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.reorder_level} {r.uom}</td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">{r.suggested_qty} {r.uom}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      </section>

      {/* Accounting */}
      <section className="rounded-xl border bg-card p-5">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">Keep accounts in step with stock</h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">When on, every stock movement also posts to your accounts, so the value of stock on your books always matches what&apos;s on the shelf.</p>
        <Toggle checked={perpetual} onChange={(v) => set({ perpetual_inventory: v ? 1 : 0 })} label="Post stock movements to the accounts" hint="" />

        {perpetual && (
          <div className="mt-5 flex flex-col gap-5 border-t pt-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                Company
                <select value={s.company || ""} onChange={(e) => { const c = e.target.value || null; set({ company: c }); void loadScoped(c); }} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">Choose a company…</option>
                  {companies.map((c) => (<option key={c.name} value={c.name}>{c.company_name}</option>))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                Cost centre
                <select value={s.cost_center || ""} onChange={(e) => set({ cost_center: e.target.value || null })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">Choose…</option>
                  {costCenters.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
              </label>
            </div>

            <div className="rounded-lg border border-dashed bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">New to this? Let us create the four accounts below and link them for you.</p>
                <Button variant="outline" size="sm" onClick={autoSetup} disabled={settingUp || !s.company}>
                  {settingUp ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1.5 h-4 w-4" />}Set up accounts for me
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {ACCOUNT_FIELDS.map((f) => (
                <label key={f.key} className="flex flex-col gap-1 text-xs text-muted-foreground">
                  {f.label}
                  <select value={(s[f.key] as string) || ""} onChange={(e) => set({ [f.key]: e.target.value || null } as Partial<Settings>)} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                    <option value="">Choose an account…</option>
                    {accounts.map((a) => (<option key={a.name} value={a.name}>{a.name}</option>))}
                  </select>
                  <span className="text-[11px]">{f.hint}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Record sales & purchases on the books */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-1 text-sm font-semibold text-foreground">Record sales &amp; purchases on the books</h2>
        <p className="mb-4 text-xs text-muted-foreground">Post each till sale (revenue, VAT and takings) and each supplier receipt (what you owe) straight into your accounts.</p>

        <div className="flex flex-col gap-4">
          <Toggle checked={salesPosting} onChange={(v) => set({ post_sales_to_accounts: v ? 1 : 0 })} label="Record sales revenue, VAT and takings" hint="Each completed sale posts its income, the VAT charged, and the money taken — split by how the customer paid." />
          <Toggle checked={bool(s.post_purchases_to_accounts)} onChange={(v) => set({ post_purchases_to_accounts: v ? 1 : 0 })} label="Record what suppliers are owed" hint="Receiving goods records a balance owed to the supplier. Needs stock posting (above) switched on." />
        </div>

        {salesPosting && (
          <div className="mt-5 flex flex-col gap-5 border-t pt-5">
            <div className="rounded-lg border border-dashed bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">New to this? We&apos;ll create a Sales and a VAT account (reusing your existing ones where we can) and link them.</p>
                <Button variant="outline" size="sm" onClick={autoSetupSales} disabled={settingUpSales || !s.company}>
                  {settingUpSales ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1.5 h-4 w-4" />}Set up sales accounts for me
                </Button>
              </div>
              {!s.company && <p className="mt-2 text-[11px] text-amber-600">Choose a company under &ldquo;Keep accounts in step with stock&rdquo; first.</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                Sales income account
                <select value={s.sales_income_account || ""} onChange={(e) => set({ sales_income_account: e.target.value || null })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">Choose an account…</option>
                  {accounts.map((a) => (<option key={a.name} value={a.name}>{a.name}</option>))}
                </select>
                <span className="text-[11px]">Where sales revenue is credited.</span>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                VAT / sales tax account
                <select value={s.sales_tax_account || ""} onChange={(e) => set({ sales_tax_account: e.target.value || null })} className="h-9 rounded-lg border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">Choose an account…</option>
                  {accounts.map((a) => (<option key={a.name} value={a.name}>{a.name}</option>))}
                </select>
                <span className="text-[11px]">Where the VAT you charge is held until you pay it over.</span>
              </label>
            </div>
          </div>
        )}
      </section>

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}Save settings</Button>
        {err && <p className="text-xs text-destructive">{err}</p>}
        {msg && <p className="text-xs text-emerald-600">{msg}</p>}
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-start gap-3 text-left">
      <span className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${checked ? "border-primary bg-primary" : "border-input bg-muted"}`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-background shadow transition ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
    </button>
  );
}
