"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Route } from "next";
import { Send, Ban, Pencil, PackageCheck, Lock, AlertCircle, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { SelectInput, TextInput } from "@/components/employee/form-bits";
import {
  submitPurchaseOrderAction,
  cancelPurchaseOrderAction,
  closePurchaseOrderAction,
  createReceiptAction,
} from "@/app/(workspace)/buying/purchase-orders/actions";
import { cn } from "@/lib/cn";

type Warehouse = { name: string; label: string };

export function PurchaseOrderActions({
  name,
  docstatus,
  status,
  warehouses,
}: {
  name: string;
  docstatus: 0 | 1 | 2;
  status: string;
  warehouses: Warehouse[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [warehouse, setWarehouse] = useState(warehouses[0]?.name ?? "");
  const [invoiceNo, setInvoiceNo] = useState("");

  if (docstatus === 2) return null;
  const isDraft = docstatus === 0;
  const canReceive = docstatus === 1 && status !== "Received" && status !== "Closed";
  const canClose = canReceive;

  const run = (fn: () => Promise<{ error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
      else {
        setReceiveOpen(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isDraft && (
          <Link
            href={`/buying/purchase-orders/${encodeURIComponent(name)}/edit` as Route}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip border border-input px-3 text-sm font-semibold hover:bg-muted/40 focus-ring"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Link>
        )}
        {canReceive && (
          <button
            type="button"
            onClick={() => setReceiveOpen(true)}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip bg-ink-800 px-3 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring disabled:opacity-60"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Receive stock
          </button>
        )}
        {canClose && (
          <button
            type="button"
            onClick={() => run(() => closePurchaseOrderAction(name))}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip border border-input px-3 text-sm font-semibold hover:bg-muted/40 focus-ring disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            Close
          </button>
        )}
        {isDraft ? (
          <button
            type="button"
            onClick={() => run(() => submitPurchaseOrderAction(name))}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1.5 rounded-chip bg-ink-800 px-3 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {pending ? "Confirming…" : "Confirm order"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run(() => cancelPurchaseOrderAction(name))}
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

      <Dialog open={receiveOpen} onOpenChange={setReceiveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Receive stock</DialogTitle>
            <DialogDescription>
              This brings in the goods still outstanding on this order and records the stock movement.
              Pick the warehouse they arrive into.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Receive into</label>
              <SelectInput
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                options={warehouses.map((w) => ({ value: w.name, label: w.label }))}
                placeholder="Choose a warehouse…"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">Supplier invoice no.</label>
              <TextInput value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setReceiveOpen(false)}
              className="rounded-chip border border-input px-4 py-2 text-sm font-semibold hover:bg-muted/40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pending || !warehouse}
              onClick={() => run(() => createReceiptAction(name, warehouse, invoiceNo))}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-chip px-4 py-2 text-sm font-semibold text-white transition focus-ring",
                pending || !warehouse ? "bg-muted-foreground cursor-not-allowed" : "bg-ink-800 hover:bg-ink-700",
              )}
            >
              <PackageCheck className="h-4 w-4" />
              {pending ? "Receiving…" : "Receive stock"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
