"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Store,
  Search,
  Loader2,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  ReceiptText,
  Pencil,
  X,
} from "lucide-react";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Boot = {
  default_warehouse: string | null;
  currency: string;
  tax_rate: number;
  payment_methods: string[];
  receipt_footer: string | null;
  fiscalisation_enabled: boolean;
  warehouses: Array<{ name: string; warehouse_name: string }>;
};

type Product = {
  name: string;
  item_code: string;
  item_name: string;
  stock_uom: string;
  standard_rate: number;
  barcode: string | null;
  has_batch_no: 0 | 1;
  has_serial_no: 0 | 1;
  on_hand: number;
};

type CartLine = {
  item: string;
  item_code: string;
  item_name: string;
  priceListRate: number; // catalogue price
  rate: number; // effective (possibly discounted) price
  qty: number;
  on_hand: number;
  has_batch: boolean;
  has_serial: boolean;
  batch_no: string;
  serial_nos: string;
};

type PayLine = { mode: string; amount: number };

type Receipt = {
  name: string;
  currency: string;
  items: Array<{
    item_name: string;
    qty: number;
    price_list_rate: number;
    discount_percentage: number;
    rate: number;
    amount: number;
  }>;
  net_total: number;
  discount_amount: number;
  taxable_total: number;
  tax_amount: number;
  grand_total: number;
  payments: PayLine[] | Array<{ mode_of_payment: string; amount: number }>;
  paid_amount: number;
  change_amount: number;
  outstanding_amount: number;
  payment_status: string;
  payment_method: string;
  fiscal_status: string;
  fiscal_receipt_no: string | null;
  fiscal_qr: string | null;
};

const EPS = 0.005;

export default function PosPage() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [warehouse, setWarehouse] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(""); // whole-sale discount amount
  const [payments, setPayments] = useState<PayLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [showCustomer, setShowCustomer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const loadProducts = useCallback(async (wh: string, q: string) => {
    if (!wh) return;
    setLoading(true);
    try {
      const res = await apiClient.apiCall<{ items: Product[] }>(
        "colossal_stock.api.pos.items",
        { warehouse: wh, search: q || undefined, limit_page_length: 60 },
      );
      setProducts(res.items || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const b = await apiClient.apiCall<Boot>("colossal_stock.api.pos.boot", {});
        setBoot(b);
        setTaxRate(b.tax_rate ?? 0);
        const wh = b.default_warehouse ?? b.warehouses?.[0]?.name ?? "";
        setWarehouse(wh);
        await loadProducts(wh, "");
      } catch {
        setBoot(null);
      }
    })();
  }, [loadProducts]);

  const currency = boot?.currency ?? "US$";
  const net = useMemo(() => cart.reduce((s, l) => s + l.qty * l.rate, 0), [cart]);
  const discountAmt = useMemo(() => Math.max(0, Math.min(Number(discount) || 0, net)), [discount, net]);
  const taxable = net - discountAmt;
  const tax = useMemo(() => (taxable * taxRate) / 100, [taxable, taxRate]);
  const grand = taxable + tax;
  const paid = useMemo(() => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const change = Math.max(0, paid - grand);
  const outstanding = Math.max(0, grand - paid);

  const addToCart = (p: Product) => {
    setError(null);
    setCart((c) => {
      const i = c.findIndex((l) => l.item === p.name);
      if (i >= 0) {
        const next = [...c];
        next[i] = { ...next[i], qty: next[i].qty + 1 };
        return next;
      }
      const price = Number(p.standard_rate) || 0;
      return [
        ...c,
        {
          item: p.name,
          item_code: p.item_code,
          item_name: p.item_name,
          priceListRate: price,
          rate: price,
          qty: 1,
          on_hand: p.on_hand,
          has_batch: p.has_batch_no === 1,
          has_serial: p.has_serial_no === 1,
          batch_no: "",
          serial_nos: "",
        },
      ];
    });
  };

  const setLine = (idx: number, patch: Partial<CartLine>) =>
    setCart((c) => c.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const removeLine = (idx: number) => setCart((c) => c.filter((_, i) => i !== idx));

  // Payment helpers: tapping a method adds a line pre-filled with what's due.
  const addPayment = (mode: string) => {
    setError(null);
    setPayments((ps) => {
      const i = ps.findIndex((p) => p.mode === mode);
      if (i >= 0) return ps; // already there; edit its amount instead
      const due = Math.max(0, grand - ps.reduce((s, p) => s + (Number(p.amount) || 0), 0));
      return [...ps, { mode, amount: Number(due.toFixed(2)) }];
    });
  };
  const setPayAmount = (idx: number, v: string) =>
    setPayments((ps) => ps.map((p, i) => (i === idx ? { ...p, amount: Number(v) || 0 } : p)));
  const removePayment = (idx: number) => setPayments((ps) => ps.filter((_, i) => i !== idx));

  const onSearchEnter = () => {
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.barcode?.toLowerCase() === q || p.item_code.toLowerCase() === q,
    );
    if (exact) {
      addToCart(exact);
      setSearch("");
      void loadProducts(warehouse, "");
    } else {
      void loadProducts(warehouse, search);
    }
  };

  const checkout = async () => {
    setError(null);
    if (cart.length === 0) return setError("The cart is empty.");
    for (const l of cart) {
      if (l.qty <= 0) return setError(`Set a quantity for ${l.item_code}.`);
      if (l.rate < 0) return setError(`${l.item_code}: price can't be negative.`);
      if (l.has_batch && !l.batch_no.trim())
        return setError(`${l.item_code} is batch-tracked — enter a batch number.`);
      if (l.has_serial) {
        const n = l.serial_nos.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).length;
        if (n !== l.qty) return setError(`${l.item_code}: enter ${l.qty} serial number(s).`);
      }
    }
    if (paid <= EPS) return setError("Take at least one payment.");
    setSaving(true);
    try {
      const res = await apiClient.apiCall<Receipt>("colossal_stock.api.pos.checkout", {
        warehouse,
        tax_rate: taxRate,
        currency,
        discount_amount: discountAmt || undefined,
        customer_name: customerName.trim() || undefined,
        payments: JSON.stringify(
          payments
            .filter((p) => (Number(p.amount) || 0) > 0)
            .map((p) => ({ mode_of_payment: p.mode, amount: Number(p.amount) })),
        ),
        items: JSON.stringify(
          cart.map((l) => ({
            item: l.item,
            qty: l.qty,
            rate: l.rate,
            price_list_rate: l.priceListRate,
            batch_no: l.has_batch ? l.batch_no.trim() : undefined,
            serial_nos: l.has_serial ? l.serial_nos.trim() : undefined,
          })),
        ),
      });
      setReceipt(res);
      setCart([]);
      setPayments([]);
      setDiscount("");
      setCustomerName("");
      setShowCustomer(false);
      void loadProducts(warehouse, "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't complete the sale.");
    } finally {
      setSaving(false);
    }
  };

  if (!boot) {
    return (
      <div className="grid h-full place-items-center p-10 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Point of Sale</h1>
            <p className="text-xs text-muted-foreground">
              {currency} · tax {taxRate}%{boot.fiscalisation_enabled ? " · fiscalising" : ""}
            </p>
          </div>
        </div>
        <select
          value={warehouse}
          onChange={(e) => {
            setWarehouse(e.target.value);
            void loadProducts(e.target.value, search);
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {boot.warehouses.map((w) => (
            <option key={w.name} value={w.name}>
              {w.warehouse_name}
            </option>
          ))}
        </select>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 p-4 lg:grid-cols-[1.6fr_1fr]">
        {/* products */}
        <section className="flex min-h-0 flex-col gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchEnter();
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Scan a barcode or search, then Enter"
              className="pl-9"
              autoFocus
            />
          </form>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border p-3">
            {loading ? (
              <div className="grid h-40 place-items-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : products.length === 0 ? (
              <div className="grid h-40 place-items-center text-sm text-muted-foreground">
                No items.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {products.map((p) => {
                  const out = p.on_hand <= 0;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => addToCart(p)}
                      className="flex flex-col rounded-lg border bg-card p-3 text-left transition hover:border-primary hover:shadow-sm"
                    >
                      <span className="line-clamp-2 text-sm font-medium text-foreground">{p.item_name}</span>
                      <span className="mt-1 text-xs text-muted-foreground">{p.item_code}</span>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm font-semibold tabular-nums">
                          {money(currency, p.standard_rate)}
                        </span>
                        <span className={`text-xs tabular-nums ${out ? "text-destructive" : "text-muted-foreground"}`}>
                          {p.on_hand} {p.stock_uom}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* cart */}
        <section className="flex min-h-0 flex-col rounded-xl border bg-card">
          <div className="flex items-center gap-2 border-b px-4 py-3 text-sm font-medium">
            <ShoppingCart className="h-4 w-4" />
            Cart
            <span className="ml-auto text-muted-foreground">{cart.length} line{cart.length === 1 ? "" : "s"}</span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
            {cart.length === 0 ? (
              <div className="grid h-32 place-items-center text-sm text-muted-foreground">
                Tap a product to add it.
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {cart.map((l, idx) => (
                  <CartRow
                    key={l.item}
                    line={l}
                    currency={currency}
                    onQty={(q) => setLine(idx, { qty: q })}
                    onRate={(r) => setLine(idx, { rate: r })}
                    onBatch={(b) => setLine(idx, { batch_no: b })}
                    onSerials={(s) => setLine(idx, { serial_nos: s })}
                    onRemove={() => removeLine(idx)}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="border-t px-4 py-3">
            <div className="space-y-1 text-sm">
              <Row label="Subtotal" value={money(currency, net)} />
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-muted-foreground">
                  Discount
                  <input
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    inputMode="decimal"
                    placeholder="0"
                    className="h-6 w-16 rounded border bg-background px-1 text-right text-xs tabular-nums"
                  />
                </span>
                <span className="tabular-nums text-muted-foreground">−{money(currency, discountAmt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-muted-foreground">
                  Tax
                  <input
                    value={taxRate}
                    onChange={(e) => setTaxRate(Math.max(0, Number(e.target.value) || 0))}
                    inputMode="decimal"
                    className="h-6 w-12 rounded border bg-background px-1 text-right text-xs tabular-nums"
                  />
                  %
                </span>
                <span className="tabular-nums">{money(currency, tax)}</span>
              </div>
              <div className="flex items-center justify-between border-t pt-1 text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{money(currency, grand)}</span>
              </div>
            </div>

            {!showCustomer ? (
              <button type="button" onClick={() => setShowCustomer(true)} className="mt-2 text-xs text-primary hover:underline">
                + Add customer
              </button>
            ) : (
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name (optional)"
                className="mt-2 h-8"
              />
            )}

            {/* payment method chips — tap to add a tender line */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {boot.payment_methods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => addPayment(m)}
                  className="rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/70"
                >
                  + {m}
                </button>
              ))}
            </div>

            {payments.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1.5">
                {payments.map((p, idx) => (
                  <li key={p.mode} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 truncate text-xs font-medium text-foreground">{p.mode}</span>
                    <Input
                      value={String(p.amount)}
                      onChange={(e) => setPayAmount(idx, e.target.value)}
                      inputMode="decimal"
                      className="h-8 flex-1 text-right tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => removePayment(idx)}
                      className="grid h-7 w-7 shrink-0 place-items-center text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-2 flex justify-between text-sm">
              <span className="text-muted-foreground">Paid</span>
              <span className="tabular-nums">{money(currency, paid)}</span>
            </div>
            {change > EPS && (
              <div className="flex justify-between text-sm text-emerald-600">
                <span>Change</span>
                <span className="tabular-nums">{money(currency, change)}</span>
              </div>
            )}
            {outstanding > EPS && (
              <div className="flex justify-between text-sm text-amber-600">
                <span>Still owing</span>
                <span className="tabular-nums">{money(currency, outstanding)}</span>
              </div>
            )}

            {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

            <Button className="mt-3 w-full" disabled={saving || cart.length === 0} onClick={checkout}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
              {outstanding > EPS ? `Complete · owes ${money(currency, outstanding)}` : `Complete sale · ${money(currency, grand)}`}
            </Button>
          </div>
        </section>
      </div>

      {receipt && <ReceiptModal receipt={receipt} footer={boot.receipt_footer} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function CartRow({
  line,
  currency,
  onQty,
  onRate,
  onBatch,
  onSerials,
  onRemove,
}: {
  line: CartLine;
  currency: string;
  onQty: (q: number) => void;
  onRate: (r: number) => void;
  onBatch: (b: string) => void;
  onSerials: (s: string) => void;
  onRemove: () => void;
}) {
  const [editPrice, setEditPrice] = useState(false);
  const discounted = line.rate < line.priceListRate - EPS;
  return (
    <li className="rounded-lg border p-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{line.item_name}</p>
          <button
            type="button"
            onClick={() => setEditPrice((v) => !v)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {money(currency, line.rate)} each
            {discounted && (
              <span className="text-[10px] text-muted-foreground line-through">
                {money(currency, line.priceListRate)}
              </span>
            )}
            <Pencil className="h-3 w-3" />
          </button>
        </div>
        <div className="text-right text-sm font-semibold tabular-nums">
          {money(currency, line.qty * line.rate)}
        </div>
      </div>

      {editPrice && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Price</span>
          <Input
            value={String(line.rate)}
            onChange={(e) => onRate(Math.max(0, Number(e.target.value) || 0))}
            inputMode="decimal"
            className="h-8 w-28 text-right tabular-nums"
            autoFocus
          />
          {discounted && (
            <button type="button" onClick={() => onRate(line.priceListRate)} className="text-xs text-primary hover:underline">
              reset
            </button>
          )}
        </div>
      )}

      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center rounded-md border">
          <button type="button" onClick={() => onQty(Math.max(1, line.qty - 1))} className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-foreground">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <input
            value={line.qty}
            onChange={(e) => onQty(Math.max(0, Number(e.target.value) || 0))}
            inputMode="decimal"
            className="h-7 w-12 border-x bg-transparent text-center text-sm tabular-nums focus:outline-none"
          />
          <button type="button" onClick={() => onQty(line.qty + 1)} className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-foreground">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <button type="button" onClick={onRemove} className="ml-auto grid h-7 w-7 place-items-center text-muted-foreground hover:text-destructive">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {line.has_batch && (
        <Input
          value={line.batch_no}
          onChange={(e) => onBatch(e.target.value)}
          placeholder="Batch number"
          className="mt-2 h-8"
        />
      )}
      {line.has_serial && (
        <textarea
          value={line.serial_nos}
          onChange={(e) => onSerials(e.target.value)}
          rows={2}
          placeholder={`${line.qty} serial number(s), one per line`}
          className="mt-2 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
        />
      )}
    </li>
  );
}

function ReceiptModal({
  receipt,
  footer,
  onClose,
}: {
  receipt: Receipt;
  footer: string | null;
  onClose: () => void;
}) {
  const fiscal = receipt.fiscal_status;
  const pays = (receipt.payments || []).map((p) =>
    "mode" in p ? p : { mode: p.mode_of_payment, amount: p.amount },
  ) as PayLine[];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-center gap-1 text-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
          <h2 className="text-lg font-semibold text-foreground">Sale complete</h2>
          <p className="text-xs text-muted-foreground">{receipt.name}</p>
        </div>
        <div className="mt-4 space-y-1 border-y py-3 text-sm">
          {receipt.items.map((it, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span className="truncate text-muted-foreground">
                {it.qty} × {it.item_name}
              </span>
              <span className="tabular-nums">{money(receipt.currency, it.amount)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1 text-sm">
          <Row label="Net" value={money(receipt.currency, receipt.net_total)} />
          {receipt.discount_amount > EPS && (
            <Row label="Discount" value={`−${money(receipt.currency, receipt.discount_amount)}`} />
          )}
          <Row label="Tax" value={money(receipt.currency, receipt.tax_amount)} />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{money(receipt.currency, receipt.grand_total)}</span>
          </div>
          {pays.map((p, i) => (
            <Row key={i} label={`Paid · ${p.mode}`} value={money(receipt.currency, p.amount)} />
          ))}
          {receipt.change_amount > EPS && <Row label="Change" value={money(receipt.currency, receipt.change_amount)} />}
          {receipt.outstanding_amount > EPS && (
            <Row label="Still owing" value={money(receipt.currency, receipt.outstanding_amount)} />
          )}
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
          <ReceiptText className="h-3.5 w-3.5" />
          <span className="text-muted-foreground">
            Fiscal:{" "}
            <span className={fiscal === "Fiscalised" ? "text-emerald-600" : fiscal === "Failed" ? "text-destructive" : "text-foreground"}>
              {fiscal}
            </span>
            {receipt.fiscal_receipt_no ? ` · ${receipt.fiscal_receipt_no}` : ""}
          </span>
        </div>
        {footer && <p className="mt-3 text-center text-xs text-muted-foreground">{footer}</p>}
        <Button className="mt-4 w-full" onClick={onClose}>
          New sale
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function money(currency: string, n: number | null | undefined) {
  const v = Number(n || 0);
  return `${currency} ${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
