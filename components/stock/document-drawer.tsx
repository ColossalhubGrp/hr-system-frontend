"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiClient } from "@/lib/recruitment/api-client";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

/**
 * One slide-over that opens any stock document a row links to. The caller
 * holds a `target` ({doctype, name}) and sets it null to close; this fetches
 * the normalised `documents.detail` shape and lays it out the same way for
 * every document — headline (what moved), who it was for, when, the goods,
 * and whatever extra facts that kind of record carries.
 */

export type DocTarget = { doctype: string; name: string };

type Line = {
  detail: string;
  sub: string | null;
  qty: number | null;
  uom: string | null;
  rate: number | null;
  amount: number | null;
  received?: number;
};

type Detail = {
  doctype: string;
  name: string;
  kind: string;
  headline: string;
  status: string;
  tone: "positive" | "pending" | "negative" | "neutral";
  party: { role: string; name: string } | null;
  date: { label: string; value: string };
  amount: number | null;
  currency: string;
  facts: Array<{ label: string; value: string }>;
  lines_title: string;
  lines: Line[];
};

const TONES: Record<string, string> = {
  positive: "bg-rise/10 text-rise ring-rise/20",
  pending: "bg-amber-100 text-amber-800 ring-amber-200",
  negative: "bg-muted text-muted-foreground ring-border",
  neutral: "bg-muted text-muted-foreground ring-border",
};

function fmtMoney(n: number | null | undefined, currency: string) {
  const sym = currency === "USD" ? "US$" : currency;
  return `${sym} ${Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
const fmtQty = (n: number | null | undefined) =>
  Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });

/**
 * Wrap a stock screen in this once; any row inside can then call
 * `useOpenDocument()(doctype, name)` to slide the detail panel open. The
 * provider owns the one shared drawer so individual tables don't each
 * carry their own open/close state.
 */
const OpenDocCtx = createContext<(doctype: string, name: string) => void>(() => {});

export function useOpenDocument() {
  return useContext(OpenDocCtx);
}

export function DocumentDrawerProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<DocTarget | null>(null);
  const open = useCallback((doctype: string, name: string) => setTarget({ doctype, name }), []);
  const value = useMemo(() => open, [open]);
  return (
    <OpenDocCtx.Provider value={value}>
      {children}
      <DocumentDrawer target={target} onClose={() => setTarget(null)} />
    </OpenDocCtx.Provider>
  );
}

export function DocumentDrawer({
  target,
  onClose,
}: {
  target: DocTarget | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    let active = true;
    setLoading(true);
    setData(null);
    setErr(null);
    apiClient
      .apiCall<Detail>("colossal_stock.api.documents.detail", {
        doctype: target.doctype,
        name: target.name,
      })
      .then((r) => active && setData(r))
      .catch((e) => active && setErr(e instanceof Error ? e.message : "Couldn't open this record."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [target]);

  return (
    <Sheet open={!!target} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full max-w-lg overflow-y-auto">
        {loading && (
          <div className="grid flex-1 place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}

        {!loading && err && (
          <div className="grid flex-1 place-items-center px-6 text-center text-sm text-muted-foreground">
            {err}
          </div>
        )}

        {!loading && data && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {data.kind}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                    TONES[data.tone] || TONES.neutral,
                  )}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {data.status}
                </span>
              </div>
              <SheetTitle className="pr-8 text-lg">{data.headline}</SheetTitle>
              <SheetDescription>Reference {data.name}</SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-5 px-5 py-4">
              {/* Top facts */}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                {data.party && (
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">{data.party.role}</dt>
                    <dd className="font-medium text-foreground">{data.party.name}</dd>
                  </div>
                )}
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">{data.date.label}</dt>
                  <dd className="font-medium text-foreground">{data.date.value || "—"}</dd>
                </div>
                {data.amount != null && (
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">Amount</dt>
                    <dd className="font-semibold tabular-nums text-foreground">{fmtMoney(data.amount, data.currency)}</dd>
                  </div>
                )}
                {data.facts.map((f, i) => (
                  <div key={i} className="flex flex-col gap-0.5">
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">{f.label}</dt>
                    <dd className="font-medium text-foreground">{f.value}</dd>
                  </div>
                ))}
              </dl>

              {/* Line items */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {data.lines_title}
                </p>
                {data.lines.length === 0 ? (
                  <p className="rounded-lg border bg-muted/30 px-3 py-4 text-center text-sm text-muted-foreground">
                    Nothing listed.
                  </p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {data.lines.map((l, i) => (
                      <li key={i} className="flex items-start justify-between gap-3 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{l.detail}</p>
                          {l.sub && <p className="truncate text-xs text-muted-foreground">{l.sub}</p>}
                          {l.received != null && l.qty != null && (
                            <p className="text-xs text-muted-foreground">
                              {fmtQty(l.received)} of {fmtQty(l.qty)} received
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right text-sm">
                          {l.qty != null && (
                            <p className="tabular-nums font-medium text-foreground">
                              {fmtQty(l.qty)} {l.uom || ""}
                            </p>
                          )}
                          {l.amount != null ? (
                            <p className="tabular-nums text-xs text-muted-foreground">{fmtMoney(l.amount, data.currency)}</p>
                          ) : l.rate != null ? (
                            <p className="tabular-nums text-xs text-muted-foreground">@ {fmtMoney(l.rate, data.currency)}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
