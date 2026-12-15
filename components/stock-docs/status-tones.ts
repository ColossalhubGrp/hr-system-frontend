/**
 * Status-pill tones for the buying/selling commitment documents
 * (orders & quotations). Passed to <StatusPill tones={ORDER_STATUS_TONES} />.
 *
 *   Draft              — not yet confirmed (amber)
 *   Submitted          — confirmed, awaiting fulfilment (primary/ink)
 *   Partially …        — some fulfilment in (amber)
 *   Received/Delivered — fully fulfilled (rise/green)
 *   Ordered            — quote turned into an order (rise/green)
 *   Closed             — short-closed, no more expected (muted)
 *   Expired            — quote lapsed (destructive)
 *   Cancelled          — reversed (muted)
 */
export const ORDER_STATUS_TONES: Record<string, string> = {
  Draft: "bg-amber-100 text-amber-800 ring-amber-200",
  Submitted: "bg-primary/10 text-primary ring-primary/20",
  "Partially Received": "bg-amber-100 text-amber-800 ring-amber-200",
  "Partially Delivered": "bg-amber-100 text-amber-800 ring-amber-200",
  Received: "bg-rise/10 text-rise ring-rise/20",
  Delivered: "bg-rise/10 text-rise ring-rise/20",
  Ordered: "bg-rise/10 text-rise ring-rise/20",
  Closed: "bg-muted text-muted-foreground ring-border",
  Expired: "bg-destructive/10 text-destructive ring-destructive/20",
  Cancelled: "bg-muted text-muted-foreground ring-border",
};
