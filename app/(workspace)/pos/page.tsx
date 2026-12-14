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
  LockKeyhole,
  DoorOpen,
  DoorClosed,
  RotateCcw,
  History,
  UserRound,
  UserPlus,
  Pause,
  Layers,
  Trash,
  LayoutGrid,
  List,
  Printer,
  Eye,
  Settings,
  Wifi,
  WifiOff,
} from "lucide-react";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductThumb, HeroButton } from "@/components/stock/ui";

type Shift = {
  name: string;
  warehouse: string;
  cashier: string;
  opening_time: string | null;
  opening_cash: number;
  receipt_count: number;
  total_sales: number;
  total_returns: number;
  net_sales: number;
  per_mode: Record<string, number>;
  expected_cash: number;
};

type ShiftSummary = {
  name: string;
  cashier: string;
  warehouse: string;
  opening_time: string | null;
  closing_time: string | null;
  opening_cash: number;
  receipt_count: number;
  total_sales: number;
  total_returns: number;
  net_sales: number;
  expected_cash: number;
  counted_cash: number;
  cash_difference: number;
  tenders: Array<{
    mode_of_payment: string;
    expected_amount: number;
    counted_amount: number;
    difference: number;
  }>;
};

type Boot = {
  default_warehouse: string | null;
  currency: string;
  tax_rate: number;
  price_list?: string | null;
  payment_methods: string[];
  receipt_header: string | null;
  receipt_footer: string | null;
  fiscalisation_enabled: boolean;
  require_shift: boolean;
  loyalty_enabled: boolean;
  loyalty_earn_rate: number;
  loyalty_redeem_value: number;
  shift: Shift | null;
  warehouses: Array<{ name: string; warehouse_name: string }>;
};

type UomOption = { uom: string; conversion_factor: number; is_default?: 0 | 1 };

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
  image?: string | null;
  item_group?: string | null;
  uoms?: UomOption[];
};

type CartLine = {
  item: string;
  item_code: string;
  item_name: string;
  priceListRate: number; // catalogue price (per chosen unit)
  rate: number; // effective (possibly discounted) price (per chosen unit)
  qty: number;
  on_hand: number;
  has_batch: boolean;
  has_serial: boolean;
  batch_no: string;
  serial_nos: string;
  uom: string; // unit sold
  baseUom: string; // the item's base (stock) unit
  baseRate: number; // catalogue price per base unit
  uoms: UomOption[]; // units this item can be sold in
  manualPrice?: boolean; // true once the cashier overrides the price by hand
};

type PayLine = { mode: string; amount: number };

type Customer = {
  name: string;
  customer_name: string;
  phone?: string | null;
  email?: string | null;
  tin?: string | null;
  loyalty_points?: number;
  total_spent?: number;
};

type Receipt = {
  name: string;
  currency: string;
  posting_date?: string;
  customer_name?: string | null;
  is_return?: 0 | 1;
  docstatus?: number;
  items: Array<{
    item_name: string;
    qty: number;
    uom?: string;
    price_list_rate: number;
    discount_percentage: number;
    rate: number;
    amount: number;
  }>;
  net_total: number;
  discount_amount: number;
  coupon_code?: string | null;
  coupon_discount?: number;
  redeem_value?: number;
  total_discount?: number;
  points_earned?: number;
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
  verify_token: string | null;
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
  const [coupon, setCoupon] = useState<{ code: string; type: string; value: number } | null>(null);
  const [redeemPoints, setRedeemPoints] = useState("");
  const [payments, setPayments] = useState<PayLine[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [showCustomer, setShowCustomer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [shift, setShift] = useState<Shift | null>(null);
  const [requireShift, setRequireShift] = useState(false);
  const [showOpenTill, setShowOpenTill] = useState(false);
  const [showCloseTill, setShowCloseTill] = useState(false);
  const [zReport, setZReport] = useState<ShiftSummary | null>(null);
  const [showReceipts, setShowReceipts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [refundName, setRefundName] = useState<string | null>(null);
  const [parkedCount, setParkedCount] = useState(0);
  const [showParked, setShowParked] = useState(false);
  const [viewMode, setViewMode] = useState<"tiles" | "list">("tiles");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [scanMsg, setScanMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const focusScan = useCallback(() => {
    requestAnimationFrame(() => {
      searchRef.current?.focus();
      searchRef.current?.select();
    });
  }, []);

  const loadProducts = useCallback(async (wh: string, q: string, cat = "") => {
    if (!wh) {
      // No warehouse configured yet (e.g. a fresh site) — don't leave the
      // product grid spinning forever; show the empty/setup state instead.
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.apiCall<{ items: Product[] }>(
        "colossal_stock.api.pos.items",
        { warehouse: wh, search: q || undefined, item_group: cat || undefined, limit_page_length: 60 },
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
        setRequireShift(!!b.require_shift);
        setShift(b.shift ?? null);
        const wh = b.shift?.warehouse ?? b.default_warehouse ?? b.warehouses?.[0]?.name ?? "";
        setWarehouse(wh);
        await loadProducts(wh, "");
      } catch {
        setBoot(null);
      }
    })();
    apiClient
      .apiCall<{ categories: string[] }>("colossal_stock.api.pos.categories", {})
      .then((r) => setCategories(r.categories || []))
      .catch(() => setCategories([]));
  }, [loadProducts]);

  // Clear a scan confirmation after a moment.
  useEffect(() => {
    if (!scanMsg) return;
    const t = setTimeout(() => setScanMsg(null), 2200);
    return () => clearTimeout(t);
  }, [scanMsg]);

  // Warn before leaving the till with an unfinished sale.
  useEffect(() => {
    if (cart.length === 0 && payments.length === 0) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [cart.length, payments.length]);

  const currency = boot?.currency ?? "US$";
  const loyaltyEnabled = boot?.loyalty_enabled ?? false;
  const redeemRate = boot?.loyalty_redeem_value ?? 0;
  const net = useMemo(() => cart.reduce((s, l) => s + l.qty * l.rate, 0), [cart]);
  const manualDiscount = Math.max(0, Number(discount) || 0);
  const couponDiscount = useMemo(() => {
    if (!coupon) return 0;
    const d = coupon.type === "Percentage" ? (net * coupon.value) / 100 : coupon.value;
    return Math.max(0, d);
  }, [coupon, net]);
  const redeemValue = Math.max(0, (Number(redeemPoints) || 0) * redeemRate);
  const discountAmt = Math.min(net, manualDiscount + couponDiscount + redeemValue);
  const taxable = net - discountAmt;
  const tax = useMemo(() => (taxable * taxRate) / 100, [taxable, taxRate]);
  const grand = taxable + tax;
  const paid = useMemo(() => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const change = Math.max(0, paid - grand);
  const outstanding = Math.max(0, grand - paid);
  const gated = requireShift && !shift;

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
      const uoms = p.uoms && p.uoms.length ? p.uoms : [{ uom: p.stock_uom, conversion_factor: 1 }];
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
          uom: p.stock_uom,
          baseUom: p.stock_uom,
          baseRate: price,
          uoms,
        },
      ];
    });
  };

  const setLine = (idx: number, patch: Partial<CartLine>) =>
    setCart((c) => c.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  // Switching units re-prices the line off the per-base-unit catalogue price,
  // so a box of 12 is priced at 12× a single, before any manual edit.
  const changeUom = (idx: number, uom: string) =>
    setCart((c) =>
      c.map((l, i) => {
        if (i !== idx) return l;
        const factor = l.uoms.find((u) => u.uom === uom)?.conversion_factor || 1;
        const price = Number((l.baseRate * factor).toFixed(6));
        return { ...l, uom, priceListRate: price, rate: price, manualPrice: false };
      }),
    );
  const removeLine = (idx: number) => setCart((c) => c.filter((_, i) => i !== idx));

  // Live promotions: when a price list is configured, re-price each line off
  // the server as item/unit/qty/customer change (quantity breaks, customer
  // deals, date-bound promos). Hand-edited prices are left alone. Keyed on a
  // signature that excludes rate, so applying a new rate can't re-trigger it.
  const priceList = boot?.price_list || null;
  const customerName = customer?.name || null;
  const repriceSig = cart.map((l) => `${l.item}:${l.uom}:${l.qty}:${l.manualPrice ? "m" : ""}`).join("|");
  useEffect(() => {
    if (!priceList || cart.length === 0) return;
    let cancelled = false;
    const handle = setTimeout(() => {
      void (async () => {
        const updates = await Promise.all(
          cart.map(async (l) => {
            if (l.manualPrice) return null;
            try {
              const r = await apiClient.apiCall<{ price_list_rate: number; rate: number }>(
                "colossal_stock.api.pricing.price_for",
                { item: l.item, price_list: priceList, uom: l.uom, qty: l.qty, customer: customerName || undefined },
              );
              return { item: l.item, uom: l.uom, plr: Number(r.price_list_rate), rate: Number(r.rate) };
            } catch {
              return null;
            }
          }),
        );
        if (cancelled) return;
        setCart((c) =>
          c.map((l) => {
            if (l.manualPrice) return l;
            const u = updates.find((x) => x && x.item === l.item && x.uom === l.uom);
            if (!u) return l;
            if (Math.abs(u.plr - l.priceListRate) < 1e-6 && Math.abs(u.rate - l.rate) < 1e-6) return l;
            return { ...l, priceListRate: u.plr, rate: u.rate };
          }),
        );
      })();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repriceSig, priceList, customerName]);

  const refreshShift = useCallback(async () => {
    try {
      const s = await apiClient.apiCall<Shift | null>("colossal_stock.api.pos.current_shift", {});
      setShift(s ?? null);
    } catch {
      /* leave shift as-is */
    }
  }, []);

  // Re-pull the runtime config after the till settings are saved, so the
  // currency, tax, payment methods, receipt branding and fiscal flag update
  // without a full page reload (and without disturbing the open cart).
  const reloadBoot = useCallback(async () => {
    try {
      const b = await apiClient.apiCall<Boot>("colossal_stock.api.pos.boot", {});
      setBoot(b);
      setTaxRate(b.tax_rate ?? 0);
      setRequireShift(!!b.require_shift);
    } catch {
      /* keep current config */
    }
  }, []);

  const refreshParked = useCallback(async () => {
    try {
      const res = await apiClient.apiCall<{ entries: unknown[] }>("colossal_stock.api.pos.held_carts", {});
      setParkedCount(res.entries?.length ?? 0);
    } catch {
      /* ignore */
    }
  }, []);

  const parkCart = async () => {
    setError(null);
    if (cart.length === 0) return setError("Nothing to park.");
    try {
      await apiClient.apiCall("colossal_stock.api.pos.park_cart", {
        warehouse,
        customer_name: customer?.customer_name || undefined,
        line_count: cart.length,
        label: customer?.customer_name || `${cart.length} item${cart.length === 1 ? "" : "s"}`,
        payload: JSON.stringify({ cart, discount, taxRate, customer }),
      });
      setCart([]);
      setPayments([]);
      setDiscount("");
      setCustomer(null);
      void refreshParked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't park the cart.");
    }
  };

  useEffect(() => {
    void refreshParked();
  }, [refreshParked]);

  const resumeCart = async (name: string) => {
    const res = await apiClient.apiCall<{ payload: { cart: CartLine[]; discount: string; taxRate: number; customer: Customer | null } }>(
      "colossal_stock.api.pos.resume_cart",
      { name },
    );
    const p = res.payload || {};
    setCart(p.cart || []);
    setDiscount(p.discount ?? "");
    if (typeof p.taxRate === "number") setTaxRate(p.taxRate);
    setCustomer(p.customer ?? null);
    setPayments([]);
    setShowParked(false);
    void refreshParked();
  };

  const openTill = async (openingCash: number) => {
    const s = await apiClient.apiCall<Shift>("colossal_stock.api.pos.open_shift", {
      warehouse,
      opening_cash: openingCash,
    });
    setShift(s);
    setShowOpenTill(false);
  };

  const closeTill = async (counted: Record<string, number>, countedCash: number, notes: string) => {
    if (!shift) return;
    const summary = await apiClient.apiCall<ShiftSummary>("colossal_stock.api.pos.close_shift", {
      name: shift.name,
      counted: JSON.stringify(counted),
      counted_cash: countedCash,
      notes: notes || undefined,
    });
    setShift(null);
    setShowCloseTill(false);
    setZReport(summary);
  };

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
      setScanMsg({ text: `Added ${exact.item_name}`, ok: true });
      setSearch("");
      void loadProducts(warehouse, "", category);
      focusScan();
    } else {
      // Not an exact code/barcode — treat it as a search and keep the
      // scanner focused in case the next read is a known code.
      setScanMsg({ text: `No exact match for “${search.trim()}” — showing results`, ok: false });
      void loadProducts(warehouse, search, category);
      focusScan();
    }
  };

  const pickCategory = (cat: string) => {
    setCategory(cat);
    void loadProducts(warehouse, search, cat);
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
        const factor = l.uoms.find((u) => u.uom === l.uom)?.conversion_factor || 1;
        const need = l.qty * factor;
        const n = l.serial_nos.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).length;
        if (n !== need) return setError(`${l.item_code}: enter ${need} serial number(s).`);
      }
    }
    if (paid <= EPS) return setError("Take at least one payment.");
    setSaving(true);
    try {
      const res = await apiClient.apiCall<Receipt>("colossal_stock.api.pos.checkout", {
        warehouse,
        tax_rate: taxRate,
        currency,
        discount_amount: manualDiscount || undefined,
        coupon_code: coupon?.code || undefined,
        redeem_points: Number(redeemPoints) || undefined,
        customer: customer?.name || undefined,
        customer_name: customer?.customer_name || undefined,
        payments: JSON.stringify(
          payments
            .filter((p) => (Number(p.amount) || 0) > 0)
            .map((p) => ({ mode_of_payment: p.mode, amount: Number(p.amount) })),
        ),
        items: JSON.stringify(
          cart.map((l) => ({
            item: l.item,
            qty: l.qty,
            uom: l.uom,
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
      setCoupon(null);
      setRedeemPoints("");
      setCustomer(null);
      setShowCustomer(false);
      void loadProducts(warehouse, "", category);
      void refreshShift();
      focusScan();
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
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-6 py-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold tracking-[-0.01em] text-foreground">Point of Sale</h1>
            <p className="text-xs text-muted-foreground">
              {currency} · tax {taxRate}%{boot.fiscalisation_enabled ? " · fiscalising" : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {parkedCount > 0 && (
            <HeroButton onClick={() => setShowParked(true)}>
              <Layers className="h-4 w-4" />
              Parked · {parkedCount}
            </HeroButton>
          )}
          <HeroButton onClick={() => setShowReceipts(true)}>
            <History className="h-4 w-4" />
            Receipts
          </HeroButton>
          <HeroButton onClick={() => setShowSettings(true)}>
            <Settings className="h-4 w-4" />
            Settings
          </HeroButton>
          {shift ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:flex">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                </span>
                Till open · {money(currency, shift.net_sales)} · {shift.receipt_count} sale{shift.receipt_count === 1 ? "" : "s"}
              </span>
              <HeroButton onClick={() => setShowCloseTill(true)}>
                <DoorClosed className="h-4 w-4" />
                Close till
              </HeroButton>
            </>
          ) : (
            <HeroButton variant="primary" onClick={() => setShowOpenTill(true)}>
              <DoorOpen className="h-4 w-4" />
              Open till
            </HeroButton>
          )}
          <select
            value={warehouse}
            disabled={!!shift}
            onChange={(e) => {
              setWarehouse(e.target.value);
              void loadProducts(e.target.value, search, category);
            }}
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus-ring disabled:opacity-60"
          >
            {boot.warehouses.map((w) => (
              <option key={w.name} value={w.name}>
                {w.warehouse_name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {gated && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <LockKeyhole className="h-7 w-7" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Open your till to start selling</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Count the cash float in the drawer, then open the till for this shift.
            </p>
          </div>
          <Button onClick={() => setShowOpenTill(true)}>
            <DoorOpen className="mr-1.5 h-4 w-4" />
            Open till
          </Button>
        </div>
      )}

      <div hidden={gated} className="grid min-h-0 flex-1 gap-4 p-4 lg:grid-cols-[1.6fr_1fr]">
        {/* products */}
        <section className="flex min-h-0 flex-col gap-3">
          <div className="flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchEnter();
              }}
              className="relative flex-1"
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
            {/* Tiles / list view toggle */}
            <div className="flex overflow-hidden rounded-lg border">
              <button type="button" onClick={() => setViewMode("tiles")} aria-pressed={viewMode === "tiles"} aria-label="Tiles view"
                className={`grid h-9 w-9 place-items-center ${viewMode === "tiles" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setViewMode("list")} aria-pressed={viewMode === "list"} aria-label="List view"
                className={`grid h-9 w-9 place-items-center ${viewMode === "list" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scan feedback */}
          {scanMsg && (
            <p className={`text-xs ${scanMsg.ok ? "text-emerald-600" : "text-amber-600"}`} aria-live="polite">{scanMsg.text}</p>
          )}

          {/* Category chips */}
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <CatChip label="All" active={category === ""} onClick={() => pickCategory("")} />
              {categories.map((c) => (
                <CatChip key={c} label={c} active={category === c} onClick={() => pickCategory(c)} />
              ))}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border bg-muted/20 p-3">
            {loading ? (
              <div className="grid h-40 place-items-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : !warehouse ? (
              <div className="grid h-40 place-items-center gap-2 px-6 text-center text-sm text-muted-foreground">
                <Store className="h-7 w-7 text-ash-400" />
                <span className="max-w-xs">
                  No store is set up yet. Add a warehouse and some items under <span className="font-medium text-foreground">Items &amp; stock</span>, then receive stock in <span className="font-medium text-foreground">Goods in &amp; out</span> to start selling.
                </span>
              </div>
            ) : products.length === 0 ? (
              <div className="grid h-40 place-items-center gap-2 text-center text-sm text-muted-foreground">
                <ShoppingCart className="h-7 w-7 text-ash-400" />
                {search || category ? "No items match." : "No items in this store yet. Add them under Items & stock."}
              </div>
            ) : viewMode === "tiles" ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {products.map((p) => {
                  const out = p.on_hand <= 0;
                  const low = !out && p.on_hand <= 5;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => addToCart(p)}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-md focus-ring"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-ink-50">
                        <ProductThumb src={p.image} name={p.item_name} size="xl" rounded="rounded-none" className="transition duration-300 group-hover:scale-105" />
                        <span
                          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            out ? "bg-red-600 text-white" : low ? "bg-amber-500 text-white" : "bg-white/85 text-ink-700 backdrop-blur"
                          }`}
                        >
                          {out ? "Out of stock" : `${p.on_hand} ${p.stock_uom}`}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-0.5 p-2.5">
                        <span className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{p.item_name}</span>
                        <span className="text-[11px] text-muted-foreground">{p.item_code}</span>
                        <span className="mt-1 text-base font-bold tabular-nums text-ink-800">{money(currency, p.standard_rate)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {products.map((p) => {
                  const out = p.on_hand <= 0;
                  return (
                    <li key={p.name}>
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="flex w-full items-center gap-3 rounded-xl border border-transparent px-2 py-1.5 text-left transition hover:border-border hover:bg-muted/40 focus-ring"
                      >
                        <ProductThumb src={p.image} name={p.item_name} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">{p.item_name}</span>
                          <span className="block text-xs text-muted-foreground">{p.item_code}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${out ? "bg-red-50 text-red-600" : "bg-muted text-muted-foreground"}`}>{out ? "Out" : `${p.on_hand} ${p.stock_uom}`}</span>
                        <span className="w-24 shrink-0 text-right text-sm font-bold tabular-nums text-ink-800">{money(currency, p.standard_rate)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* cart */}
        <section className="flex min-h-0 flex-col rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink-50 text-ink-700">
              <ShoppingCart className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-foreground">Current sale</span>
            <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{cart.length} line{cart.length === 1 ? "" : "s"}</span>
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
                    warehouse={warehouse}
                    onQty={(q) => setLine(idx, { qty: q })}
                    onRate={(r) => setLine(idx, { rate: r, manualPrice: true })}
                    onUom={(u) => changeUom(idx, u)}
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
                <span className="tabular-nums text-muted-foreground">−{money(currency, manualDiscount)}</span>
              </div>

              {coupon ? (
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-1">
                    Coupon {coupon.code}
                    <button type="button" onClick={() => setCoupon(null)} className="text-destructive hover:underline">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                  <span className="tabular-nums">−{money(currency, couponDiscount)}</span>
                </div>
              ) : (
                <CouponField net={net} onApply={setCoupon} />
              )}

              {loyaltyEnabled && customer && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    Redeem pts
                    <input
                      value={redeemPoints}
                      onChange={(e) => setRedeemPoints(e.target.value)}
                      inputMode="numeric"
                      placeholder="0"
                      className="h-6 w-16 rounded border bg-background px-1 text-right text-xs tabular-nums"
                    />
                    <span className="text-[10px]">/{(customer.loyalty_points ?? 0).toLocaleString()}</span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">−{money(currency, redeemValue)}</span>
                </div>
              )}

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

            {customer ? (
              <div className="mt-2 flex items-center gap-2 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-sm">
                <UserRound className="h-4 w-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{customer.customer_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {(customer.loyalty_points ?? 0).toLocaleString()} pts · spent {money(currency, customer.total_spent ?? 0)}
                  </p>
                </div>
                <button type="button" onClick={() => setCustomer(null)} className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setShowCustomer(true)} className="mt-2 flex items-center gap-1 text-xs text-primary hover:underline">
                <UserRound className="h-3.5 w-3.5" /> Add customer
              </button>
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

            <div className="mt-3 flex gap-2">
              <Button variant="outline" disabled={saving || cart.length === 0} onClick={parkCart}>
                <Pause className="h-4 w-4" />
              </Button>
              <Button className="flex-1" disabled={saving || cart.length === 0} onClick={checkout}>
                {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
                {outstanding > EPS ? `Complete · owes ${money(currency, outstanding)}` : `Complete sale · ${money(currency, grand)}`}
              </Button>
            </div>
          </div>
        </section>
      </div>

      {receipt && (
        <ReceiptModal
          receipt={receipt}
          header={boot.receipt_header}
          footer={boot.receipt_footer}
          onClose={() => setReceipt(null)}
        />
      )}
      {showOpenTill && (
        <OpenTillModal currency={currency} onCancel={() => setShowOpenTill(false)} onOpen={openTill} />
      )}
      {showCloseTill && shift && (
        <CloseTillModal
          shift={shift}
          currency={currency}
          methods={boot.payment_methods}
          onCancel={() => setShowCloseTill(false)}
          onClose={closeTill}
        />
      )}
      {zReport && <ZReportModal summary={zReport} currency={currency} onClose={() => setZReport(null)} />}
      {showCustomer && (
        <CustomerPickerModal
          currency={currency}
          onCancel={() => setShowCustomer(false)}
          onPick={(c) => {
            setCustomer(c);
            setShowCustomer(false);
          }}
        />
      )}
      {showParked && (
        <HeldCartsModal
          onClose={() => setShowParked(false)}
          onResume={resumeCart}
          onChanged={refreshParked}
        />
      )}
      {showReceipts && (
        <ReceiptsModal
          currency={currency}
          header={boot.receipt_header}
          footer={boot.receipt_footer}
          onClose={() => setShowReceipts(false)}
          onRefund={(name) => {
            setShowReceipts(false);
            setRefundName(name);
          }}
        />
      )}
      {showSettings && (
        <TillSettingsModal onClose={() => setShowSettings(false)} onSaved={reloadBoot} />
      )}
      {refundName && (
        <RefundModal
          name={refundName}
          methods={boot.payment_methods}
          onCancel={() => setRefundName(null)}
          onDone={(r) => {
            setRefundName(null);
            setReceipt(r);
            void refreshShift();
          }}
        />
      )}
    </div>
  );
}

function CatChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
    >
      {label}
    </button>
  );
}

function HeldCartsModal({
  onResume,
  onChanged,
  onClose,
}: {
  onResume: (name: string) => Promise<void>;
  onChanged: () => void;
  onClose: () => void;
}) {
  const [entries, setEntries] = useState<
    Array<{ name: string; label: string | null; customer_name: string | null; line_count: number; warehouse: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.apiCall<{ entries: typeof entries }>("colossal_stock.api.pos.held_carts", {});
      setEntries(res.entries || []);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const del = async (name: string) => {
    setBusy(name);
    try {
      await apiClient.apiCall("colossal_stock.api.pos.delete_held_cart", { name });
      await load();
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal onClose={onClose} title="Parked sales" icon={<Layers className="h-6 w-6 text-primary" />}>
      <div className="mt-3 max-h-[55vh] overflow-y-auto">
        {loading ? (
          <div className="grid h-20 place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No parked sales.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {entries.map((e) => (
              <li key={e.name} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{e.label || "Parked sale"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.line_count} item{e.line_count === 1 ? "" : "s"}
                    {e.customer_name ? ` · ${e.customer_name}` : ""}
                  </p>
                </div>
                <Button size="sm" disabled={busy === e.name} onClick={() => void onResume(e.name)}>
                  Resume
                </Button>
                <button
                  type="button"
                  onClick={() => void del(e.name)}
                  disabled={busy === e.name}
                  className="grid h-7 w-7 shrink-0 place-items-center text-muted-foreground hover:text-destructive"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button variant="outline" className="mt-3 w-full" onClick={onClose}>
        Close
      </Button>
    </Modal>
  );
}

function CustomerPickerModal({
  currency,
  onPick,
  onCancel,
}: {
  currency: string;
  onPick: (c: Customer) => void;
  onCancel: () => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ customer_name: "", phone: "", tin: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await apiClient.apiCall<{ customers: Customer[] }>(
          "colossal_stock.api.pos.customers",
          { search: q || undefined, limit_page_length: 20 },
        );
        if (active) setResults(res.customers || []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q]);

  const create = async () => {
    if (!form.customer_name.trim()) {
      setErr("Enter a name.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const c = await apiClient.apiCall<Customer>("colossal_stock.api.pos.create_customer", {
        customer_name: form.customer_name.trim(),
        phone: form.phone.trim() || undefined,
        tin: form.tin.trim() || undefined,
      });
      onPick(c);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create the customer.");
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onCancel} title="Customer" icon={<UserRound className="h-6 w-6 text-primary" />}>
      {creating ? (
        <div className="mt-3 space-y-2">
          <Input value={form.customer_name} onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))} placeholder="Full name" autoFocus />
          <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Phone (optional)" />
          <Input value={form.tin} onChange={(e) => setForm((f) => ({ ...f, tin: e.target.value }))} placeholder="Tax ID / TIN (optional)" />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setCreating(false)} disabled={busy}>
              Back
            </Button>
            <Button className="flex-1" onClick={create} disabled={busy}>
              {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Save &amp; use
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="pl-9" autoFocus />
          </div>
          <div className="mt-2 max-h-[45vh] overflow-y-auto">
            {loading ? (
              <div className="grid h-20 place-items-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : results.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No matches.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {results.map((c) => (
                  <li key={c.name}>
                    <button
                      type="button"
                      onClick={() => onPick(c)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:border-primary"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{c.customer_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.phone || "no phone"} · {(c.loyalty_points ?? 0).toLocaleString()} pts
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {money(currency, c.total_spent ?? 0)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button variant="outline" className="mt-3 w-full" onClick={() => setCreating(true)}>
            <UserPlus className="mr-1.5 h-4 w-4" />
            New customer
          </Button>
        </>
      )}
    </Modal>
  );
}

type ReceiptEntry = {
  name: string;
  posting_date: string;
  customer_name: string | null;
  grand_total: number;
  payment_status: string;
  is_return: 0 | 1;
  docstatus: number;
};

function entryBadge(e: ReceiptEntry): { label: string; cls: string } {
  if (e.is_return === 1) return { label: "Refunded", cls: "border-amber-200 bg-amber-50 text-amber-700" };
  if (e.payment_status === "Paid") return { label: "Paid", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  if (e.payment_status === "Partial") return { label: "Part paid", cls: "border-amber-200 bg-amber-50 text-amber-700" };
  return { label: "Unpaid", cls: "border-rose-200 bg-rose-50 text-rose-700" };
}

function ReceiptsModal({
  currency,
  header,
  footer,
  onClose,
  onRefund,
}: {
  currency: string;
  header?: string | null;
  footer: string | null;
  onClose: () => void;
  onRefund: (name: string) => void;
}) {
  const [entries, setEntries] = useState<ReceiptEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState<Receipt | null>(null);
  const [openingName, setOpeningName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.apiCall<{ entries: ReceiptEntry[] }>(
          "colossal_stock.api.pos.list_receipts",
          { limit_page_length: 40 },
        );
        setEntries(res.entries || []);
      } catch {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const openReceipt = async (name: string) => {
    setOpeningName(name);
    setError(null);
    try {
      const r = await apiClient.apiCall<Receipt>("colossal_stock.api.pos.receipt", { name });
      setViewing(r);
    } catch {
      setError("Could not open that receipt. Please try again.");
    } finally {
      setOpeningName(null);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = q
    ? entries.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          (e.customer_name || "").toLowerCase().includes(q),
      )
    : entries;

  return (
    <>
      <Modal onClose={onClose} title="Receipts" icon={<History className="h-6 w-6 text-primary" />}>
        {entries.length > 0 && (
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by receipt number or customer"
              className="w-full rounded-lg border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}
        <div className="mt-3 max-h-[58vh] overflow-y-auto">
          {loading ? (
            <div className="grid h-24 place-items-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {entries.length === 0 ? "No receipts yet." : "No receipts match your search."}
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {shown.map((e) => {
                const badge = entryBadge(e);
                const opening = openingName === e.name;
                return (
                  <li key={e.name}>
                    <button
                      type="button"
                      onClick={() => openReceipt(e.name)}
                      disabled={opening}
                      className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60 disabled:opacity-60"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground">
                          {e.customer_name || (e.is_return ? "Return" : "Sale")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {e.posting_date} · {e.name}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="w-20 shrink-0 text-right tabular-nums">{money(currency, e.grand_total)}</span>
                      {opening ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {error && <p className="mt-2 text-center text-xs text-destructive">{error}</p>}
        <Button variant="outline" className="mt-3 w-full" onClick={onClose}>
          Close
        </Button>
      </Modal>
      {viewing && (
        <ReceiptModal
          receipt={viewing}
          header={header}
          footer={footer}
          variant="view"
          onClose={() => setViewing(null)}
          onRefund={viewing.docstatus === 1 ? onRefund : undefined}
        />
      )}
    </>
  );
}

type Returnable = {
  name: string;
  currency: string;
  customer_name: string | null;
  items: Array<{
    item: string;
    item_name: string;
    qty: number;
    uom?: string;
    returned: number;
    returnable: number;
    rate: number;
  }>;
};

function RefundModal({
  name,
  methods,
  onCancel,
  onDone,
}: {
  name: string;
  methods: string[];
  onCancel: () => void;
  onDone: (receipt: Receipt) => void;
}) {
  const [data, setData] = useState<Returnable | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [method, setMethod] = useState(methods[0] ?? "Cash");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const d = await apiClient.apiCall<Returnable>("colossal_stock.api.pos.returnable", { name });
        setData(d);
        const init: Record<string, string> = {};
        d.items.forEach((i) => (init[i.item] = String(i.returnable)));
        setQty(init);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Couldn't load the sale.");
      }
    })();
  }, [name]);

  const go = async () => {
    if (!data) return;
    setBusy(true);
    setErr(null);
    try {
      const items = data.items
        .filter((i) => (Number(qty[i.item]) || 0) > 0)
        .map((i) => ({ item: i.item, qty: Math.min(Number(qty[i.item]) || 0, i.returnable) }));
      if (items.length === 0) {
        setErr("Choose at least one item to return.");
        setBusy(false);
        return;
      }
      const r = await apiClient.apiCall<Receipt>("colossal_stock.api.pos.return_receipt", {
        name,
        items: JSON.stringify(items),
        refund_mode: method, // backend refunds the computed total via this method
      });
      onDone(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't process the refund.");
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onCancel} title={`Refund ${name}`} icon={<RotateCcw className="h-6 w-6 text-primary" />}>
      {!data ? (
        <div className="grid h-24 place-items-center text-muted-foreground">
          {err ? <span className="text-xs text-destructive">{err}</span> : <Loader2 className="h-5 w-5 animate-spin" />}
        </div>
      ) : (
        <>
          <ul className="mt-3 flex max-h-[45vh] flex-col gap-1.5 overflow-y-auto">
            {data.items.map((i) => (
              <li key={i.item} className="flex items-center gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{i.item_name}</p>
                  <p className="text-xs text-muted-foreground">
                    bought {i.qty}{i.uom ? ` ${i.uom}` : ""} · returnable {i.returnable}
                    {i.uom ? ` ${i.uom}` : ""} · {money(data.currency, i.rate)}
                  </p>
                </div>
                <Input
                  value={qty[i.item] ?? ""}
                  onChange={(e) => setQty((q) => ({ ...q, [i.item]: e.target.value }))}
                  inputMode="decimal"
                  disabled={i.returnable <= 0}
                  className="h-8 w-20 text-right tabular-nums"
                />
              </li>
            ))}
          </ul>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Refund via</span>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {methods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={go} disabled={busy}>
              {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1.5 h-4 w-4" />}
              Refund
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}

function OpenTillModal({
  currency,
  onOpen,
  onCancel,
}: {
  currency: string;
  onOpen: (openingCash: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [cash, setCash] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onOpen(Number(cash) || 0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open the till.");
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onCancel} title="Open till" icon={<DoorOpen className="h-6 w-6 text-primary" />}>
      <label className="mt-4 block text-sm">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">Opening cash float ({currency})</span>
        <Input value={cash} onChange={(e) => setCash(e.target.value)} inputMode="decimal" placeholder="0.00" autoFocus />
      </label>
      {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={go} disabled={busy}>
          {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          Open till
        </Button>
      </div>
    </Modal>
  );
}

function CloseTillModal({
  shift,
  currency,
  methods,
  onClose,
  onCancel,
}: {
  shift: Shift;
  currency: string;
  methods: string[];
  onClose: (counted: Record<string, number>, countedCash: number, notes: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [countedCash, setCountedCash] = useState("");
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Non-cash methods that actually took money, plus any configured ones.
  const nonCash = Array.from(
    new Set([...Object.keys(shift.per_mode), ...methods].filter((m) => m !== "Cash")),
  );
  const expectedCash = shift.expected_cash;
  const cashDiff = (Number(countedCash) || 0) - expectedCash;

  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      const map: Record<string, number> = {};
      for (const m of nonCash) map[m] = Number(counted[m]) || 0;
      await onClose(map, Number(countedCash) || 0, notes);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't close the till.");
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onCancel} title="Close till — cash up" icon={<DoorClosed className="h-6 w-6 text-primary" />}>
      <div className="mt-3 space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
        <Row label="Gross sales" value={money(currency, shift.total_sales)} />
        {shift.total_returns > 0 && <Row label="Returns" value={`−${money(currency, shift.total_returns)}`} />}
        <div className="flex justify-between font-semibold">
          <span>Net sales</span>
          <span className="tabular-nums">{money(currency, shift.net_sales)}</span>
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-1 text-xs font-medium text-muted-foreground">Cash drawer</p>
        <div className="flex items-center gap-2">
          <span className="w-28 text-xs text-muted-foreground">
            Expected {money(currency, expectedCash)}
          </span>
          <Input
            value={countedCash}
            onChange={(e) => setCountedCash(e.target.value)}
            inputMode="decimal"
            placeholder="Counted cash"
            className="h-8 flex-1 text-right tabular-nums"
            autoFocus
          />
        </div>
        {countedCash !== "" && (
          <p className={`mt-1 text-right text-xs ${Math.abs(cashDiff) < 0.005 ? "text-muted-foreground" : cashDiff > 0 ? "text-emerald-600" : "text-destructive"}`}>
            {cashDiff > 0 ? "Over " : cashDiff < 0 ? "Short " : ""}
            {money(currency, Math.abs(cashDiff))}
          </p>
        )}
      </div>

      {nonCash.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Other tenders</p>
          <ul className="flex flex-col gap-1.5">
            {nonCash.map((m) => (
              <li key={m} className="flex items-center gap-2">
                <span className="w-28 text-xs text-muted-foreground">
                  {m} · {money(currency, shift.per_mode[m] || 0)}
                </span>
                <Input
                  value={counted[m] ?? ""}
                  onChange={(e) => setCounted((c) => ({ ...c, [m]: e.target.value }))}
                  inputMode="decimal"
                  placeholder="Counted"
                  className="h-8 flex-1 text-right tabular-nums"
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Notes (optional)"
        className="mt-3 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
      />
      {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={go} disabled={busy}>
          {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          Close &amp; cash up
        </Button>
      </div>
    </Modal>
  );
}

function ZReportModal({
  summary,
  currency,
  onClose,
}: {
  summary: ShiftSummary;
  currency: string;
  onClose: () => void;
}) {
  return (
    <Modal onClose={onClose} title="Till closed" icon={<DoorClosed className="h-6 w-6 text-emerald-600" />}>
      <p className="text-center text-xs text-muted-foreground">{summary.name}</p>
      <div className="mt-3 space-y-1 border-y py-3 text-sm">
        <Row label="Opening float" value={money(currency, summary.opening_cash)} />
        <Row label="Sales" value={`${summary.receipt_count} · ${money(currency, summary.total_sales)}`} />
        {summary.total_returns > 0 && <Row label="Returns" value={`−${money(currency, summary.total_returns)}`} />}
        <div className="flex justify-between font-semibold">
          <span>Net sales</span>
          <span className="tabular-nums">{money(currency, summary.net_sales)}</span>
        </div>
      </div>
      <div className="mt-3 space-y-1 text-sm">
        <p className="text-xs font-medium text-muted-foreground">Cash</p>
        <Row label="Expected" value={money(currency, summary.expected_cash)} />
        <Row label="Counted" value={money(currency, summary.counted_cash)} />
        <div className={`flex justify-between font-medium ${Math.abs(summary.cash_difference) < 0.005 ? "" : summary.cash_difference > 0 ? "text-emerald-600" : "text-destructive"}`}>
          <span>{summary.cash_difference >= 0 ? "Over" : "Short"}</span>
          <span className="tabular-nums">{money(currency, Math.abs(summary.cash_difference))}</span>
        </div>
      </div>
      {summary.tenders.length > 0 && (
        <div className="mt-3 space-y-1 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Other tenders</p>
          {summary.tenders.map((t, i) => (
            <div key={i} className="flex justify-between">
              <span className="text-muted-foreground">{t.mode_of_payment}</span>
              <span className="tabular-nums">
                {money(currency, t.counted_amount)}
                <span className={`ml-2 text-xs ${Math.abs(t.difference) < 0.005 ? "text-muted-foreground" : t.difference > 0 ? "text-emerald-600" : "text-destructive"}`}>
                  ({t.difference >= 0 ? "+" : ""}{money(currency, t.difference)})
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
      <Button className="mt-4 w-full" onClick={onClose}>
        Done
      </Button>
    </Modal>
  );
}

function Modal({
  title,
  icon,
  children,
  onClose,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-center gap-1 text-center">
          {icon}
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        </div>
        {children}
      </div>
    </div>
  );
}

type TillSettings = {
  default_warehouse: string | null;
  currency: string;
  default_tax_rate: number | string;
  selling_price_list: string | null;
  payment_methods: string;
  receipt_header: string | null;
  receipt_footer: string | null;
  require_shift: boolean;
  loyalty_enabled: boolean;
  loyalty_earn_rate: number | string;
  loyalty_redeem_value: number | string;
  enable_fiscalisation: boolean;
  fiscal_mode: string;
  fiscal_sidecar_url: string;
  warehouses: Array<{ name: string; warehouse_name: string }>;
  price_lists: string[];
  fiscal_modes: string[];
};

type FiscalHealth = { enabled: boolean; reachable: boolean; mode: string; url: string; detail?: unknown };

const inputCls =
  "w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function SettingToggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/40"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span
        className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${checked ? "bg-primary" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </span>
    </button>
  );
}

function SettingField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 text-sm font-semibold text-foreground first:mt-0">{children}</h3>;
}

function TillSettingsModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [s, setS] = useState<TillSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [health, setHealth] = useState<FiscalHealth | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [closingDay, setClosingDay] = useState(false);
  const [dayMsg, setDayMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await apiClient.apiCall<TillSettings>("colossal_stock.api.pos.get_settings", {});
        setS({
          ...r,
          require_shift: !!r.require_shift,
          loyalty_enabled: !!r.loyalty_enabled,
          enable_fiscalisation: !!r.enable_fiscalisation,
        });
      } catch {
        setLoadErr("Couldn't open till settings. Only a manager can change these.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const set = <K extends keyof TillSettings>(k: K, v: TillSettings[K]) =>
    setS((cur) => (cur ? { ...cur, [k]: v } : cur));

  const closeFiscalDay = async () => {
    setClosingDay(true);
    setDayMsg(null);
    try {
      const r = await apiClient.apiCall<{ closed: boolean; reason?: string }>(
        "colossal_stock.point_of_sale.fiscal.close_day_now",
        {},
      );
      setDayMsg(
        r.closed
          ? "Fiscal day closed and reported to ZIMRA."
          : r.reason === "no_open_day"
            ? "No fiscal day is open — nothing to close."
            : "Couldn't close the fiscal day. The device may be unreachable.",
      );
    } catch {
      setDayMsg("Couldn't close the fiscal day. Please try again.");
    } finally {
      setClosingDay(false);
      setConfirmClose(false);
    }
  };

  const checkDevice = async () => {
    setChecking(true);
    setHealth(null);
    try {
      const h = await apiClient.apiCall<FiscalHealth>("colossal_stock.point_of_sale.fiscal.fiscal_health", {});
      setHealth(h);
    } catch {
      setHealth({ enabled: true, reachable: false, mode: s?.fiscal_mode || "", url: s?.fiscal_sidecar_url || "" });
    } finally {
      setChecking(false);
    }
  };

  const save = async () => {
    if (!s) return;
    setSaving(true);
    setErr(null);
    setSaved(false);
    try {
      await apiClient.apiCall("colossal_stock.api.pos.save_settings", {
        default_warehouse: s.default_warehouse || "",
        currency: s.currency || "",
        default_tax_rate: s.default_tax_rate,
        selling_price_list: s.selling_price_list || "",
        payment_methods: s.payment_methods || "",
        receipt_header: s.receipt_header || "",
        receipt_footer: s.receipt_footer || "",
        require_shift: s.require_shift ? 1 : 0,
        loyalty_enabled: s.loyalty_enabled ? 1 : 0,
        loyalty_earn_rate: s.loyalty_earn_rate,
        loyalty_redeem_value: s.loyalty_redeem_value,
        enable_fiscalisation: s.enable_fiscalisation ? 1 : 0,
        fiscal_mode: s.fiscal_mode || "simulator",
        fiscal_sidecar_url: s.fiscal_sidecar_url || "",
      });
      setSaved(true);
      onSaved();
    } catch {
      setErr("Couldn't save the settings. Please check the values and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b pb-3">
          <Settings className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Till settings</h2>
        </div>

        {loading ? (
          <div className="grid h-28 place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : loadErr || !s ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{loadErr}</p>
        ) : (
          <>
            <SectionTitle>General</SectionTitle>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SettingField label="Default warehouse" hint="The store the till sells from.">
                <select className={inputCls} value={s.default_warehouse || ""} onChange={(e) => set("default_warehouse", e.target.value || null)}>
                  <option value="">Choose a warehouse</option>
                  {s.warehouses.map((w) => (
                    <option key={w.name} value={w.name}>{w.warehouse_name}</option>
                  ))}
                </select>
              </SettingField>
              <SettingField label="Currency">
                <input className={inputCls} value={s.currency || ""} onChange={(e) => set("currency", e.target.value)} />
              </SettingField>
              <SettingField label="Tax rate (%)" hint="Added to each sale.">
                <input className={inputCls} inputMode="decimal" value={String(s.default_tax_rate ?? "")} onChange={(e) => set("default_tax_rate", e.target.value)} />
              </SettingField>
              <SettingField label="Price list" hint="Leave blank to use each item's standard price.">
                <select className={inputCls} value={s.selling_price_list || ""} onChange={(e) => set("selling_price_list", e.target.value || null)}>
                  <option value="">Standard price</option>
                  {s.price_lists.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </SettingField>
            </div>
            <div className="mt-3">
              <SettingToggle
                checked={s.require_shift}
                onChange={(v) => set("require_shift", v)}
                label="Require a till session"
                hint="Cashiers must open the till before they can sell."
              />
            </div>

            <SectionTitle>Receipt</SectionTitle>
            <div className="mt-2 space-y-3">
              <SettingField label="Payment methods" hint="One per line (e.g. Cash, Card, Mobile Money).">
                <textarea className={inputCls} rows={3} value={s.payment_methods || ""} onChange={(e) => set("payment_methods", e.target.value)} />
              </SettingField>
              <SettingField label="Receipt header" hint="Business name and address at the top of the receipt. Blank uses the company name.">
                <textarea className={inputCls} rows={2} value={s.receipt_header || ""} onChange={(e) => set("receipt_header", e.target.value)} />
              </SettingField>
              <SettingField label="Receipt footer">
                <textarea className={inputCls} rows={2} value={s.receipt_footer || ""} onChange={(e) => set("receipt_footer", e.target.value)} />
              </SettingField>
            </div>

            <SectionTitle>Loyalty</SectionTitle>
            <div className="mt-2">
              <SettingToggle
                checked={s.loyalty_enabled}
                onChange={(v) => set("loyalty_enabled", v)}
                label="Collect loyalty points"
                hint="Customers earn points on what they spend."
              />
            </div>
            {s.loyalty_enabled && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SettingField label="Points earned per 1.00 spent">
                  <input className={inputCls} inputMode="decimal" value={String(s.loyalty_earn_rate ?? "")} onChange={(e) => set("loyalty_earn_rate", e.target.value)} />
                </SettingField>
                <SettingField label="Value of one point" hint="What each point is worth at checkout.">
                  <input className={inputCls} inputMode="decimal" value={String(s.loyalty_redeem_value ?? "")} onChange={(e) => set("loyalty_redeem_value", e.target.value)} />
                </SettingField>
              </div>
            )}

            <SectionTitle>Fiscalisation (ZIMRA)</SectionTitle>
            <div className="mt-2">
              <SettingToggle
                checked={s.enable_fiscalisation}
                onChange={(v) => set("enable_fiscalisation", v)}
                label="Send sales to the fiscal device"
                hint="Each completed sale is registered for a fiscal receipt number and QR."
              />
            </div>
            {s.enable_fiscalisation && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SettingField label="Mode" hint="Simulator for testing, Production for live devices.">
                    <select className={inputCls} value={s.fiscal_mode} onChange={(e) => set("fiscal_mode", e.target.value)}>
                      {s.fiscal_modes.map((m) => (
                        <option key={m} value={m}>{m === "prod" ? "Production" : m.charAt(0).toUpperCase() + m.slice(1)}</option>
                      ))}
                    </select>
                  </SettingField>
                  <SettingField label="Device address" hint="Where the fiscal service is reached.">
                    <input className={inputCls} value={s.fiscal_sidecar_url || ""} onChange={(e) => set("fiscal_sidecar_url", e.target.value)} />
                  </SettingField>
                </div>
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" onClick={checkDevice} disabled={checking}>
                    {checking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wifi className="mr-1.5 h-4 w-4" />}
                    Check device
                  </Button>
                  {health && (
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${health.reachable ? "text-emerald-600" : "text-destructive"}`}>
                      {health.reachable ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                      {health.reachable ? "Device reachable" : "Not reachable"}
                    </span>
                  )}
                </div>
                <p className="rounded-md bg-muted/50 px-3 py-2 text-[11px] text-muted-foreground">
                  Save the device address before checking. If the device is off or unreachable, sales still complete and can be fiscalised later from the receipt.
                </p>
                <div className="rounded-lg border p-3">
                  <p className="text-sm font-medium text-foreground">End-of-day close</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    The day&rsquo;s sales are reported to ZIMRA automatically each night. You can also close the day now, at the end of trading.
                  </p>
                  {dayMsg && <p className="mt-2 text-xs text-muted-foreground">{dayMsg}</p>}
                  <div className="mt-2 flex items-center gap-2">
                    {confirmClose ? (
                      <>
                        <Button size="sm" onClick={closeFiscalDay} disabled={closingDay}>
                          {closingDay ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                          Yes, close the day
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setConfirmClose(false)} disabled={closingDay}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => { setDayMsg(null); setConfirmClose(true); }}>
                        <DoorClosed className="mr-1.5 h-4 w-4" />
                        Close fiscal day now
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {err && <p className="mt-4 text-sm text-destructive">{err}</p>}
            <div className="mt-5 flex items-center gap-2 border-t pt-4">
              {saved && !saving && (
                <span className="mr-auto inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />Saved
                </span>
              )}
              <Button variant="outline" className={saved ? "" : "flex-1"} onClick={onClose} disabled={saving}>
                {saved ? "Close" : "Cancel"}
              </Button>
              <Button className={saved ? "" : "flex-1"} onClick={save} disabled={saving}>
                {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                Save settings
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CartRow({
  line,
  currency,
  warehouse,
  onQty,
  onRate,
  onUom,
  onBatch,
  onSerials,
  onRemove,
}: {
  line: CartLine;
  currency: string;
  warehouse: string;
  onQty: (q: number) => void;
  onRate: (r: number) => void;
  onUom: (u: string) => void;
  onBatch: (b: string) => void;
  onSerials: (s: string) => void;
  onRemove: () => void;
}) {
  const [editPrice, setEditPrice] = useState(false);
  const discounted = line.rate < line.priceListRate - EPS;

  // Available batches / serials for guided picking.
  const [batches, setBatches] = useState<Array<{ batch_no: string; qty: number; expiry_date: string | null }>>([]);
  const [serials, setSerials] = useState<Array<{ serial_no: string }>>([]);
  useEffect(() => {
    if (!warehouse) return;
    if (line.has_batch) {
      apiClient
        .apiCall<{ rows: Array<{ batch_no: string; qty: number; expiry_date: string | null }> }>(
          "colossal_stock.api.stock.batch_balance",
          { item: line.item, warehouse },
        )
        .then((r) => setBatches((r.rows || []).filter((b) => b.qty > 0)))
        .catch(() => setBatches([]));
    }
    if (line.has_serial) {
      apiClient
        .apiCall<{ rows: Array<{ serial_no: string }> }>("colossal_stock.api.stock.list_serials", {
          item: line.item,
          warehouse,
          status: "Active",
        })
        .then((r) => setSerials(r.rows || []))
        .catch(() => setSerials([]));
    }
  }, [line.item, line.has_batch, line.has_serial, warehouse]);

  const serialFactor = line.uoms.find((u) => u.uom === line.uom)?.conversion_factor || 1;
  const serialsNeeded = line.qty * serialFactor;
  const chosenSerials = line.serial_nos.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  const toggleSerial = (sn: string) => {
    const set = new Set(chosenSerials);
    if (set.has(sn)) set.delete(sn);
    else if (set.size < serialsNeeded) set.add(sn);
    onSerials(Array.from(set).join("\n"));
  };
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
        {line.uoms.length > 1 ? (
          <select
            value={line.uom}
            onChange={(e) => onUom(e.target.value)}
            className="h-7 rounded-md border border-input bg-background px-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Unit"
          >
            {line.uoms.map((u) => (
              <option key={u.uom} value={u.uom}>
                {u.uom}
                {u.uom !== line.baseUom ? ` (×${u.conversion_factor})` : ""}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs text-muted-foreground">{line.uom}</span>
        )}
        <button type="button" onClick={onRemove} className="ml-auto grid h-7 w-7 place-items-center text-muted-foreground hover:text-destructive">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {line.has_batch && (
        <select
          value={line.batch_no}
          onChange={(e) => onBatch(e.target.value)}
          className="mt-2 h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Choose a batch…</option>
          {batches.map((b) => (
            <option key={b.batch_no} value={b.batch_no}>
              {b.batch_no} · {b.qty} left{b.expiry_date ? ` · exp ${b.expiry_date}` : ""}
            </option>
          ))}
          {/* keep a manually-typed/unknown batch selectable */}
          {line.batch_no && !batches.some((b) => b.batch_no === line.batch_no) && (
            <option value={line.batch_no}>{line.batch_no}</option>
          )}
        </select>
      )}
      {line.has_serial && (
        <div className="mt-2">
          <p className="mb-1 text-xs text-muted-foreground">
            Pick {serialsNeeded} serial{serialsNeeded === 1 ? "" : "s"} ({chosenSerials.length}/{serialsNeeded})
          </p>
          {serials.length === 0 ? (
            <p className="text-xs text-muted-foreground">No serials in stock here.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {serials.map((s) => {
                const on = chosenSerials.includes(s.serial_no);
                return (
                  <button
                    key={s.serial_no}
                    type="button"
                    onClick={() => toggleSerial(s.serial_no)}
                    className={`rounded-md border px-2 py-1 text-xs transition ${
                      on ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:border-primary"
                    }`}
                  >
                    {s.serial_no}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function receiptStatus(receipt: Receipt): { label: string; cls: string; print: string } {
  if (receipt.is_return === 1) return { label: "REFUNDED", cls: "border-amber-200 bg-amber-50 text-amber-700", print: "#b45309" };
  const s = receipt.payment_status;
  if (s === "Paid") return { label: "PAID", cls: "border-emerald-200 bg-emerald-50 text-emerald-700", print: "#047857" };
  if (s === "Partial") return { label: "PART PAID", cls: "border-amber-200 bg-amber-50 text-amber-700", print: "#b45309" };
  return { label: "UNPAID", cls: "border-rose-200 bg-rose-50 text-rose-700", print: "#be123c" };
}

function ReceiptModal({
  receipt,
  header,
  footer,
  onClose,
  variant = "sale",
  onRefund,
}: {
  receipt: Receipt;
  header?: string | null;
  footer: string | null;
  onClose: () => void;
  variant?: "sale" | "view";
  onRefund?: (name: string) => void;
}) {
  const fiscal = receipt.fiscal_status;
  const isReturn = receipt.is_return === 1;
  const status = receiptStatus(receipt);
  const pays = (receipt.payments || []).map((p) =>
    "mode" in p ? p : { mode: p.mode_of_payment, amount: p.amount },
  ) as PayLine[];
  const printCanvasRef = useRef<HTMLCanvasElement>(null);
  const ownVerifyUrl =
    receipt.verify_token && typeof window !== "undefined"
      ? `${window.location.origin}/verify-receipt/${receipt.verify_token}`
      : null;
  // When the sale is fiscalised, the receipt must carry ZIMRA's own
  // verification QR; otherwise fall back to our in-app verification link.
  const isFiscalised = receipt.fiscal_status === "Fiscalised" && !!receipt.fiscal_qr;
  const qrValue = isFiscalised ? receipt.fiscal_qr : ownVerifyUrl;
  const qrCaption = isFiscalised ? "Scan to verify on ZIMRA" : "Scan to verify this receipt";
  const headerLines = (header || "").split("\n").map((l) => l.trim()).filter(Boolean);

  const printReceipt = () => {
    const qrImg = printCanvasRef.current?.toDataURL("image/png");
    const w = window.open("", "_blank", "width=380,height=640");
    if (!w) return;
    const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] as string));
    const rows = receipt.items
      .map((it) => `<tr><td>${esc(it.item_name)}<div class="s">${it.qty}${it.uom ? " " + esc(it.uom) : ""} × ${money(receipt.currency, it.rate ?? it.amount)}</div></td><td class="r">${money(receipt.currency, it.amount)}</td></tr>`)
      .join("");
    const headerHtml = headerLines.length
      ? `<div class="hd">${headerLines.map((l, i) => `<div class="${i === 0 ? "biz" : "addr"}">${esc(l)}</div>`).join("")}</div>`
      : "";
    const custHtml = receipt.customer_name ? `<div class="c">Customer: ${esc(receipt.customer_name)}</div>` : "";
    const payHtml = pays.map((p) => `<tr><td>Paid · ${esc(p.mode)}</td><td class="r">${money(receipt.currency, p.amount)}</td></tr>`).join("");
    const changeHtml = receipt.change_amount > EPS ? `<tr><td>Change</td><td class="r">${money(receipt.currency, receipt.change_amount)}</td></tr>` : "";
    const owingHtml = receipt.outstanding_amount > EPS ? `<tr><td>Still owing</td><td class="r">${money(receipt.currency, receipt.outstanding_amount)}</td></tr>` : "";
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(receipt.name)}</title><style>
      /* 80mm standard thermal till roll: 80mm wide, continuous (auto) length,
         no printer margins; ~72mm printable area after the body padding. */
      @page{size:80mm auto;margin:0}
      *{font-family:ui-monospace,'Courier New',Consolas,monospace;font-size:9pt;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      html,body{margin:0;padding:0}
      body{width:80mm;box-sizing:border-box;padding:3mm 4mm}
      .hd{text-align:center;margin-bottom:2mm}
      .biz{font-size:13pt;font-weight:700;letter-spacing:.3px;line-height:1.15}
      .addr{font-size:8pt}
      h1{font-size:10pt;text-align:center;margin:2mm 0 0;font-weight:700}
      .c{text-align:center;font-size:8pt;margin-bottom:2mm}
      .badge{display:block;text-align:center;margin:2mm auto;padding:1mm 0;border:1px solid #000;border-radius:1mm;font-weight:700;font-size:10pt;letter-spacing:1px;color:${status.print}}
      table{width:100%;border-collapse:collapse}
      td{padding:0.6mm 0;vertical-align:top}
      .r{text-align:right;white-space:nowrap}
      .s{font-size:7.5pt}
      .tot{border-top:1px dashed #000;margin-top:2mm;padding-top:2mm}
      .tot .g{font-weight:700;font-size:11pt}
      .qr{text-align:center;margin-top:3mm}
      .qr img{width:26mm;height:26mm}
      .qr div{font-size:7.5pt;margin-top:1mm}
    </style></head><body>
      ${headerHtml}
      <h1>${esc(receipt.name)}</h1>
      <div class="c">${isReturn ? "REFUND" : "SALE"} · ${esc(receipt.posting_date || "")}</div>
      ${custHtml}
      <div class="badge">${status.label}</div>
      <table>${rows}</table>
      <div class="tot">
        <table>
          <tr><td>Net</td><td class="r">${money(receipt.currency, receipt.net_total)}</td></tr>
          <tr><td>Tax</td><td class="r">${money(receipt.currency, receipt.tax_amount)}</td></tr>
          <tr><td class="g">${isReturn ? "Refunded" : "Total"}</td><td class="r g">${money(receipt.currency, receipt.grand_total)}</td></tr>
          ${payHtml}${changeHtml}${owingHtml}
        </table>
      </div>
      ${qrImg ? `<div class="qr"><img src="${qrImg}"/><div>${esc(qrCaption)}</div></div>` : ""}
      ${footer ? `<div class="c" style="margin-top:3mm">${esc(footer)}</div>` : ""}
      <script>window.onload=function(){window.print();setTimeout(function(){window.close()},300)}</script>
    </body></html>`);
    w.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        {variant === "sale" ? (
          <div className="flex flex-col items-center gap-1 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            <h2 className="text-lg font-semibold text-foreground">{isReturn ? "Refund complete" : "Sale complete"}</h2>
          </div>
        ) : null}
        {headerLines.length > 0 && (
          <div className="mt-1 text-center">
            <p className="text-base font-bold tracking-tight text-foreground">{headerLines[0]}</p>
            {headerLines.slice(1).map((l, i) => (
              <p key={i} className="text-xs text-muted-foreground">{l}</p>
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-col items-center gap-1 text-center">
          <p className="text-sm font-semibold text-foreground">{receipt.name}</p>
          <p className="text-xs text-muted-foreground">
            {(isReturn ? "Refund" : "Sale")}{receipt.posting_date ? ` · ${receipt.posting_date}` : ""}
            {receipt.customer_name ? ` · ${receipt.customer_name}` : ""}
          </p>
          <span className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide ${status.cls}`}>{status.label}</span>
        </div>
        <div className="mt-4 space-y-1 border-y py-3 text-sm">
          {receipt.items.map((it, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span className="truncate text-muted-foreground">
                {it.qty}{it.uom ? ` ${it.uom}` : ""} × {it.item_name}
              </span>
              <span className="tabular-nums">{money(receipt.currency, it.amount)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1 text-sm">
          <Row label="Net" value={money(receipt.currency, receipt.net_total)} />
          {(receipt.total_discount ?? receipt.discount_amount) > EPS && (
            <Row label="Discount" value={`−${money(receipt.currency, receipt.total_discount ?? receipt.discount_amount)}`} />
          )}
          <Row label="Tax" value={money(receipt.currency, receipt.tax_amount)} />
          <div className="flex justify-between font-semibold">
            <span>{isReturn ? "Refunded" : "Total"}</span>
            <span className="tabular-nums">{money(receipt.currency, receipt.grand_total)}</span>
          </div>
          {pays.map((p, i) => (
            <Row key={i} label={`Paid · ${p.mode}`} value={money(receipt.currency, p.amount)} />
          ))}
          {receipt.change_amount > EPS && <Row label="Change" value={money(receipt.currency, receipt.change_amount)} />}
          {receipt.outstanding_amount > EPS && (
            <Row label="Still owing" value={money(receipt.currency, receipt.outstanding_amount)} />
          )}
          {(receipt.points_earned ?? 0) > 0 && (
            <Row label="Points earned" value={`+${(receipt.points_earned ?? 0).toLocaleString()}`} />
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
        {qrValue && (
          <div className="mt-3 flex flex-col items-center gap-1.5 rounded-lg border border-dashed p-3">
            <div className="rounded bg-white p-1.5">
              <QRCodeSVG value={qrValue} size={92} />
            </div>
            <p className="text-[11px] text-muted-foreground">{qrCaption}</p>
            {/* Hidden canvas copy used to embed the QR in the printout. */}
            <div className="hidden"><QRCodeCanvas ref={printCanvasRef} value={qrValue} size={240} /></div>
          </div>
        )}
        {footer && <p className="mt-3 text-center text-xs text-muted-foreground">{footer}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={printReceipt}>
            <Printer className="mr-1.5 h-4 w-4" />Print
          </Button>
          {variant === "sale" ? (
            <Button className="flex-1" onClick={onClose}>New sale</Button>
          ) : (
            <>
              {onRefund && !isReturn && (
                <Button variant="outline" className="flex-1" onClick={() => onRefund(receipt.name)}>
                  <RotateCcw className="mr-1.5 h-4 w-4" />Refund
                </Button>
              )}
              <Button className="flex-1" onClick={onClose}>Done</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CouponField({
  net,
  onApply,
}: {
  net: number;
  onApply: (c: { code: string; type: string; value: number }) => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const apply = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await apiClient.apiCall<{ coupon_code: string; discount_type: string; discount_value: number }>(
        "colossal_stock.api.pos.validate_coupon",
        { code: code.trim(), net_total: net },
      );
      onApply({ code: r.coupon_code, type: r.discount_type, value: r.discount_value });
      setCode("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Invalid coupon.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setErr(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void apply();
            }
          }}
          placeholder="Coupon code"
          className="h-7 flex-1 rounded border bg-background px-2 text-xs"
        />
        <button
          type="button"
          onClick={() => void apply()}
          disabled={busy || !code.trim()}
          className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/70 disabled:opacity-50"
        >
          {busy ? "…" : "Apply"}
        </button>
      </div>
      {err && <p className="mt-0.5 text-[11px] text-destructive">{err}</p>}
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
