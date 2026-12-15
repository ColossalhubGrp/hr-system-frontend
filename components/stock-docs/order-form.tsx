"use client";

import Link from "next/link";
import type { Route } from "next";
import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { AlertCircle, Plus, Save, Trash2 } from "lucide-react";
import { Field, FormSection, TextArea, TextInput } from "@/components/employee/form-bits";
import { LinkField } from "@/components/common/link-field";
import { cn } from "@/lib/cn";

export type OrderFormState = { error?: string; fieldErrors?: Record<string, string> };

export type OrderFormConfig = {
  /** "sales" → Customer / Deliver by; "purchase" → Supplier / Needed by. */
  partyDoctype: "Customer" | "Supplier";
  partyLabel: string;
  partyPlaceholder: string;
  dateLabel: string;
  secondDateLabel: string;
  itemsHint: string;
  listHref: string;
  /** singular noun for the Save-draft copy, e.g. "order". */
  noun: string;
};

export type StockItemRef = { code: string; name: string; uom: string; rate: number };

export type OrderFormInitial = {
  name: string;
  party: string;
  transactionDate: string;
  secondDate: string | null;
  remarks: string | null;
  lines: Array<{ item: string; itemName: string; qty: number; rate: number; uom: string | null }>;
};

type Line = { item: string; item_name: string; qty: string; rate: string; uom: string };
const EMPTY_LINE = (): Line => ({ item: "", item_name: "", qty: "1", rate: "0", uom: "" });

const EMPTY: OrderFormState = {};

export function OrderForm({
  config,
  items,
  defaultDate,
  initial,
  action,
}: {
  config: OrderFormConfig;
  items: StockItemRef[];
  defaultDate: string;
  initial?: OrderFormInitial;
  /** Bound server action (create, or update.bind(null, name)). */
  action: (prev: OrderFormState, formData: FormData) => Promise<OrderFormState>;
}) {
  const isEdit = Boolean(initial);
  const [state, dispatch] = useFormState(action, EMPTY);
  const fe = state.fieldErrors ?? {};

  const [lines, setLines] = useState<Line[]>(() =>
    initial && initial.lines.length > 0
      ? initial.lines.map((l) => ({
          item: l.item,
          item_name: l.itemName,
          qty: String(l.qty),
          rate: String(l.rate),
          uom: l.uom ?? "",
        }))
      : [EMPTY_LINE()],
  );

  const itemsByCode = useMemo(() => {
    const m = new Map<string, StockItemRef>();
    for (const it of items) m.set(it.code, it);
    return m;
  }, [items]);

  const total = useMemo(
    () => lines.reduce((acc, l) => acc + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0),
    [lines],
  );

  const onItemChange = (idx: number, code: string) => {
    const meta = itemsByCode.get(code);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              item: code,
              item_name: meta?.name ?? "",
              uom: meta?.uom ?? l.uom,
              rate: meta && !Number(l.rate) ? String(meta.rate) : l.rate,
            }
          : l,
      ),
    );
  };

  return (
    <form action={dispatch} className="flex flex-col gap-5">
      {state.error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>{state.error}</div>
        </div>
      )}

      <FormSection title="Details" description={`Who this ${config.noun} is with, and when.`}>
        <Field label={config.partyLabel} htmlFor="party" error={fe.party} required>
          <LinkField
            id="party"
            name="party"
            doctype={config.partyDoctype}
            defaultValue={initial?.party ?? ""}
            placeholder={config.partyPlaceholder}
            required
            invalid={Boolean(fe.party)}
          />
        </Field>
        <Field label={config.dateLabel} htmlFor="transaction_date" error={fe.transaction_date} required>
          <TextInput
            id="transaction_date"
            type="date"
            name="transaction_date"
            defaultValue={initial?.transactionDate ?? defaultDate}
          />
        </Field>
        <Field label={config.secondDateLabel} htmlFor="second_date" error={fe.second_date}>
          <TextInput
            id="second_date"
            type="date"
            name="second_date"
            defaultValue={initial?.secondDate ?? ""}
          />
        </Field>
        <Field label="Notes" htmlFor="remarks" error={fe.remarks} wide>
          <TextArea id="remarks" name="remarks" rows={2} defaultValue={initial?.remarks ?? ""} placeholder="Optional notes." />
        </Field>
      </FormSection>

      <FormSection title="Items" description={config.itemsHint}>
        <div className="col-span-full flex flex-col gap-3">
          {lines.map((line, idx) => (
            <div key={idx} className="grid grid-cols-12 items-start gap-2 rounded-xl border border-border/60 bg-muted/10 p-3">
              <div className="col-span-12 md:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">Item #{idx + 1}</label>
                <LinkField doctype="Stock Item" value={line.item} placeholder="Search an item…" onChange={(next) => onItemChange(idx, next)} />
              </div>
              <div className="col-span-4 md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">Qty</label>
                <TextInput type="number" step="0.01" min="0" value={line.qty} onChange={(e) => setLines((p) => p.map((l, i) => (i === idx ? { ...l, qty: e.target.value } : l)))} className="tabular-nums" />
              </div>
              <div className="col-span-4 md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">Rate</label>
                <TextInput type="number" step="0.01" min="0" value={line.rate} onChange={(e) => setLines((p) => p.map((l, i) => (i === idx ? { ...l, rate: e.target.value } : l)))} className="tabular-nums" />
              </div>
              <div className="col-span-3 md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">Amount</label>
                <div className="rounded-chip border border-border/60 bg-card px-3 py-2 text-right text-sm tabular-nums text-foreground">
                  {((Number(line.qty) || 0) * (Number(line.rate) || 0)).toFixed(2)}
                </div>
              </div>
              <div className="col-span-1 flex items-end justify-end">
                {lines.length > 1 && (
                  <button type="button" onClick={() => setLines((p) => p.filter((_, i) => i !== idx))} className="mt-6 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label={`Remove item ${idx + 1}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {fe.items_json && <p className="text-xs text-destructive">{fe.items_json}</p>}
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setLines((p) => [...p, EMPTY_LINE()])} className="inline-flex items-center gap-1.5 rounded-chip border border-input px-3 py-1.5 text-sm font-semibold hover:bg-muted/40">
              <Plus className="h-3.5 w-3.5" />
              Add item
            </button>
            <div className="text-sm">
              <span className="text-muted-foreground">Total </span>
              <strong className="tabular-nums text-foreground">{total.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        <input
          type="hidden"
          name="items_json"
          value={JSON.stringify(
            lines.map((l) => ({ item: l.item, qty: Number(l.qty) || 0, rate: Number(l.rate) || 0, uom: l.uom || undefined })),
          )}
        />
      </FormSection>

      <div className="flex items-center justify-end gap-2">
        <Link
          href={(isEdit ? `${config.listHref}/${encodeURIComponent(initial!.name)}` : config.listHref) as Route}
          className="rounded-chip border border-input px-4 py-2 text-sm font-semibold hover:bg-muted/40"
        >
          Cancel
        </Link>
        <SubmitButton isEdit={isEdit} noun={config.noun} />
      </div>
    </form>
  );
}

function SubmitButton({ isEdit, noun }: { isEdit: boolean; noun: string }) {
  const { pending } = useFormStatus();
  const label = isEdit
    ? pending ? "Saving changes…" : "Save changes"
    : pending ? "Saving…" : `Save ${noun}`;
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-chip px-4 text-sm font-semibold text-white transition focus-ring",
        pending ? "bg-muted-foreground cursor-not-allowed" : "bg-ink-800 hover:bg-ink-700",
      )}
    >
      <Save className="h-4 w-4" />
      {label}
    </button>
  );
}
