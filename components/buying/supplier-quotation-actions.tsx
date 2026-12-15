"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Route } from "next";
import { Send, Ban, Pencil, CheckCircle2, AlertCircle, X } from "lucide-react";
import {
  submitSupplierQuotationAction,
  cancelSupplierQuotationAction,
  convertSupplierQuotationAction,
} from "@/app/(workspace)/buying/supplier-quotations/actions";

export function SupplierQuotationActions({
  name,
  docstatus,
  status,
}: {
  name: string;
  docstatus: 0 | 1 | 2;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (docstatus === 2) return null;
  const isDraft = docstatus === 0;
  const canConvert = docstatus === 1 && status !== "Ordered";

  const run = (fn: () => Promise<{ error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
      else router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isDraft && (
          <Link
            href={`/buying/supplier-quotations/${encodeURIComponent(name)}/edit` as Route}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip border border-input px-3 text-sm font-semibold hover:bg-muted/40 focus-ring"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Link>
        )}
        {canConvert && (
          <button
            type="button"
            onClick={() => run(() => convertSupplierQuotationAction(name))}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip bg-ink-800 px-3 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {pending ? "Converting…" : "Accept & create order"}
          </button>
        )}
        {isDraft ? (
          <button
            type="button"
            onClick={() => run(() => submitSupplierQuotationAction(name))}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip bg-ink-800 px-3 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {pending ? "Recording…" : "Record quote"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run(() => cancelSupplierQuotationAction(name))}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip bg-destructive px-3 text-sm font-semibold text-white transition hover:bg-destructive/90 focus-ring disabled:opacity-60"
          >
            <Ban className="h-3.5 w-3.5" />
            {pending ? "Cancelling…" : "Cancel"}
          </button>
        )}
      </div>
      {error && (
        <div className="flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss"><X className="h-3 w-3" /></button>
        </div>
      )}
    </div>
  );
}
