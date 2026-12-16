import {
  Home,
  CircleUser,
  Users,
  ContactRound,
  Briefcase,
  HeartHandshake,
  Sparkles,
  Banknote,
  Landmark,
  HandCoins,
  ShieldCheck,
  Database,
  Settings,
  TrendingUp,
  Package,
  ShoppingCart,
  Store,
  Factory,
  type LucideIcon,
} from "lucide-react";

import type { RoleGroup } from "@/lib/frappe/roles";

export type NavChild = {
  label: string;
  href: string;
  external?: boolean;
  /** Role bundle required to see this child item. Omit for "any signed-in
   *  user can see it" (e.g. own profile, own dashboard). */
  requires?: RoleGroup;
  /** Extra pathname prefixes that should also light up this child as
   *  active. Needed when the "canonical" href lives at a search-param
   *  variant of the parent (e.g. `/accounting?s=reports`) but deep
   *  routes under a different pathname (`/accounting/reports/*`)
   *  logically belong to the same section. */
  matchPrefixes?: string[];
  /** Hidden for tenant sessions. The nao-backed Intelligence surfaces
   *  only recognise control-site sign-ins (their pages redirect tenants
   *  to /analytics/ask), so tenants shouldn't be offered the links. */
  controlSiteOnly?: boolean;
};
export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  external?: boolean;
  children?: NavChild[];
  /** Same semantics as NavChild.requires — applies to the top-level item. */
  requires?: RoleGroup;
  /** Module is on the roadmap but not built — sidebar shows a "Soon"
   *  chip, hides children, and the route renders a coming-soon page. */
  soon?: boolean;
};

/**
 * Section groups rendered as uppercase labels in the sidebar rail.
 * Ordered — this is the top-to-bottom reading order.
 *
 * Picked for a small-org mental model: one operator typically scans the
 * sidebar left-to-right the first few days, and these labels mirror the
 * question "what am I about to do?" more cleanly than product names.
 */
export type NavGroupId =
  | "workspace"
  | "people"
  | "operations"
  | "finance"
  | "intelligence"
  | "admin";

export const NAV_GROUPS: Array<{ id: NavGroupId; label: string }> = [
  { id: "workspace",    label: "Workspace" },
  { id: "people",       label: "People" },
  { id: "operations",   label: "Operations" },
  { id: "finance",      label: "Finance" },
  { id: "intelligence", label: "Intelligence" },
  { id: "admin",        label: "Admin" },
];

/**
 * Assigns each top-level NavItem.label to a group id. Items without an
 * entry fall through to "workspace" so a new entry is never silently
 * dropped from the rail.
 */
export const GROUP_BY_ITEM: Record<string, NavGroupId> = {
  "Home": "workspace",
  "My Workspace": "workspace",
  "My Team": "workspace",

  "Employee": "people",
  "People": "people",
  "Recruit": "people",
  "Payroll": "people",
  "Loans": "people",

  "Sales": "operations",
  "Stock": "operations",
  "Point of sale": "operations",
  "Buying": "operations",
  "Manufacturing": "operations",

  "Accounting": "finance",
  "Audit": "finance",

  "Intelligence": "intelligence",
  "Data": "intelligence",

  "Platform": "admin",
  "Configuration": "admin",
};

/**
 * Top-level workspace nav. Employee, Payroll and Loans are their own products —
 * they sit alongside HR so a customer can subscribe to one without the other.
 * The `requires` field maps each entry to one of the SRS-named role bundles in
 * lib/frappe/roles.ts; the sidebar filters this list against the signed-in
 * user's roles before rendering.
 */
export const NAV: NavItem[] = [
  // HR-flavored landing for managers/admins; pure employees get
  // /me as their default landing (see the workspace layout).
  { label: "Home", href: "/dashboard", icon: Home, requires: "HR_ANY" },

  // Every signed-in employee gets a self-service hub at /me.
  { label: "My Workspace", href: "/me", icon: CircleUser },

  // Blog authoring and the AI marketing team are VENDOR-only surfaces (they
  // market/train Colossal Hub's own customers), so they live in the separate
  // admin console at admin.colossalhub.com — never in the tenant app. The
  // public blog readers see is on the marketing site at colossalhub.com/blog.

  // Employee records are the FREE product; People (below) is the
  // subscription HR module. They stay separate entries so a customer
  // can have one without the other (2026-11-08, user decision —
  // overrides the brief-5 "one product, one entry" fold).
  {
    label: "Employee",
    href: "/employee",
    icon: ContactRound,
    requires: "HR_ANY",
    children: [
      { label: "Master Data", href: "/employee", requires: "HR_ANY" },
      { label: "Lifecycle", href: "/employee/lifecycle", requires: "HR_ANY" },
      { label: "Organisation Chart", href: "/employee/organization", requires: "HR_ANY" },
    ],
  },

  // "My Team" hidden from the sidebar for everyone (2026-10-31, user
  // request). The /team routes and their code stay intact — restore by
  // uncommenting this block.
  // {
  //   label: "My Team",
  //   href: "/team",
  //   icon: Users,
  //   requires: "LINE_MANAGER",
  //   children: [
  //     { label: "Directory", href: "/team", requires: "LINE_MANAGER" },
  //     { label: "Pending leave", href: "/team/leave", requires: "LINE_MANAGER" },
  //     { label: "Goals", href: "/team/goals", requires: "LINE_MANAGER" },
  //   ],
  // },

  {
    label: "Recruit",
    // Land on the HR Dashboard — the overview HR opens first each day.
    href: "/recruitment/hr/dashboard",
    icon: Briefcase,
    requires: "RECRUITER",
    children: [
      // HR-side surfaces — copied verbatim from the recruitment app.
      // The recruitment app draws a distinction between the public Jobs board
      // (/jobs) and the HR-side jobs control panel (/hr/jobs); both are
      // surfaced here so HR users can reach either.
      { label: "HR Dashboard", href: "/recruitment/hr/dashboard", requires: "RECRUITER" },
      { label: "HR Jobs", href: "/recruitment/hr/jobs", requires: "RECRUITER" },
      { label: "Jobs (public)", href: "/recruitment/jobs", requires: "RECRUITER" },
      { label: "Candidates", href: "/recruitment/candidates", requires: "RECRUITER" },
      { label: "Upload CVs", href: "/recruitment/candidates/upload", requires: "RECRUITER" },
      { label: "Shortlist Reports", href: "/recruitment/reports", requires: "RECRUITER" },
      { label: "Interview Reviews", href: "/recruitment/interviewsreview", requires: "RECRUITER" },
      { label: "Interview Reports", href: "/recruitment/interviewreports", requires: "RECRUITER" },
      { label: "Feedback", href: "/recruitment/feedback", requires: "RECRUITER" },
      { label: "Billing", href: "/recruitment/billing", requires: "RECRUITER" },
      { label: "Billing analytics", href: "/recruitment/billing/analytics", requires: "RECRUITER" },
      // HR Messages temporarily hidden — the /recruitment/hr/messages
      // page still exists but is off the nav until the messaging
      // surface is ready for HR to use. Restore this line to bring
      // it back.
      // { label: "HR Messages", href: "/recruitment/hr/messages", requires: "RECRUITER" },
    ],
  },

  // People = the subscription HR module (leaves, attendance,
  // performance, …). Employee records live in their own free entry
  // above.
  {
    label: "People",
    href: "/hr",
    icon: HeartHandshake,
    requires: "HR_ANY",
    children: [
      { label: "Shift Management", href: "/hr/shift-management", requires: "SHIFT_ADMIN" },
      { label: "Leaves", href: "/hr/leaves", requires: "HR_ANY" },
      { label: "Attendance", href: "/hr/attendance", requires: "HR_ANY" },
      { label: "Expense Claims", href: "/hr/expense-claims", requires: "HR_ANY" },
      { label: "Training", href: "/hr/training", requires: "HR_ANY" },
      { label: "Performance", href: "/hr/performance", requires: "HR_ANY" },
      { label: "Calibration (9-box)", href: "/hr/performance/calibration", requires: "HR_ANY" },
    ],
  },

  // Business Intelligence is its own top-level entry so Executive Viewers
  // (who don't have HR_ANY) can reach it without tripping the /hr layout
  // guard. Landing surface is the AI chat — Overview was removed.
  {
    label: "Intelligence",
    href: "/analytics/ask",
    icon: Sparkles,
    requires: "EXECUTIVE_VIEWER",
    children: [
      { label: "Ask (AI)", href: "/analytics/ask", requires: "EXECUTIVE_VIEWER" },
      // Chats / Stories / Feed replace the nao inner sidebar's
      // equivalents (which is hidden in embed mode). Each iframes
      // the same nao runtime at a different path via NaoChatFrame's
      // naoPath prop. `/chats` is a route added by our fork
      // (colossal-embed branch) since upstream nao doesn't ship a
      // full-page chats list; the other two use nao's built-in routes.
      { label: "Chats", href: "/analytics/chats", requires: "EXECUTIVE_VIEWER", controlSiteOnly: true },
      { label: "Stories", href: "/analytics/stories", requires: "EXECUTIVE_VIEWER", controlSiteOnly: true },
      { label: "Feed", href: "/analytics/feed", requires: "EXECUTIVE_VIEWER", controlSiteOnly: true },
      { label: "Dashboards", href: "/analytics/dashboards", requires: "EXECUTIVE_VIEWER" },
      { label: "Semantics", href: "/analytics/semantics", requires: "EXECUTIVE_VIEWER" },
      // AI Settings iframes nao's own settings surface (starts on the
      // Experimental tab — that's where "Dangerous write permissions"
      // lives). Admin-gated because that toggle lets nao run raw
      // INSERT/UPDATE/DELETE/DDL against the DB, bypassing every
      // Frappe hook, validation and audit trail.
      { label: "AI Settings", href: "/analytics/settings", requires: "HR_ADMIN", controlSiteOnly: true },
    ],
  },

  {
    label: "Payroll",
    // Landing point when the group is expanded — the Dashboard is
    // the "story" surface, so it goes first + is what users see.
    href: "/payroll/dashboard",
    icon: Banknote,
    // PAYROLL_ANY = admin ∪ reviewer. Members of both bundles (HR
    // Director, System Manager) see everything.
    requires: "PAYROLL_ANY",
    children: [
      // Most sub-surfaces (Overview / People / Transactions / Accounting
      // / Reports / Docs / Tax Notices / Tax Exemptions / Audit) live
      // in the in-page tab bar. Only the three that don't fit there
      // are sidebar entries:
      //   • Dashboard — landing surface with charts & KPIs
      //   • Payroll  — Pay Runs list (the operational hub)
      //   • Setup    — 6 master-data sub-tabs of its own
      { label: "Dashboard", href: "/payroll/dashboard", requires: "PAYROLL_ANY" },
      { label: "Payroll", href: "/payroll", requires: "PAYROLL_ANY" },
      { label: "Setup", href: "/payroll/setup", requires: "PAYROLL_ADMIN" },
    ],
  },

  {
    label: "Accounting",
    // Landing surface — the module Overview is the entry point.
    // Children mirror the 11 sections on /accounting's sub-sidebar
    // so the whole module is reachable from the main rail in one
    // click without opening the Overview first.
    //
    // Gate relaxed to HR_ADMIN so HR / platform admins see the full
    // group alongside dedicated accounting roles (Accounts Manager,
    // Finance Reviewer, HR Director — all of which already satisfy
    // HR_ADMIN via the role-bundle rules).
    href: "/accounting",
    icon: Landmark,
    requires: "HR_ADMIN",
    children: [
      { label: "Overview", href: "/accounting", requires: "HR_ADMIN" },
      {
        label: "Masters",
        href: "/accounting?s=masters",
        requires: "HR_ADMIN",
        matchPrefixes: [
          "/accounting/chart-of-accounts",
          "/accounting/items",
          "/accounting/masters",
        ],
      },
      {
        label: "Transactions",
        href: "/accounting?s=transactions",
        requires: "HR_ADMIN",
        matchPrefixes: [
          "/accounting/journal-entries",
          "/accounting/payment-entries",
          "/accounting/sales-invoices",
          "/accounting/purchase-invoices",
        ],
      },
      {
        label: "Tax",
        href: "/accounting?s=tax",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/tax"],
      },
      {
        label: "Cost & Budget",
        href: "/accounting?s=cost-centers",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/cost-centers", "/accounting/budgets"],
      },
      {
        label: "Multi-currency",
        href: "/accounting?s=multi-currency",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/multi-currency"],
      },
      {
        label: "Banking",
        href: "/accounting?s=banking",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/banking"],
      },
      {
        label: "Opening & Closing",
        href: "/accounting?s=opening",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/tools"],
      },
      {
        label: "Subscriptions",
        href: "/accounting?s=subscriptions",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/subscriptions"],
      },
      {
        label: "Shares",
        href: "/accounting?s=shares",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/shares"],
      },
      {
        label: "Reports",
        href: "/accounting?s=reports",
        requires: "HR_ADMIN",
        matchPrefixes: ["/accounting/reports"],
      },
    ],
  },

  {
    label: "Loans",
    href: "/loans",
    icon: HandCoins,
    requires: "HR_ANY",
    soon: true,
    children: [
      { label: "Loans", href: "/loans", requires: "HR_ANY" },
      { label: "Applications", href: "/loans/applications", requires: "HR_ANY" },
      { label: "Loan Types", href: "/loans/types", requires: "HR_ADMIN" },
    ],
  },

  // Auditor sees a read-only audit log.
  {
    label: "Audit",
    href: "/audit",
    icon: ShieldCheck,
    requires: "AUDITOR",
  },

  // Data Steward workspace — metric catalog + ref data + data-quality probes.
  {
    label: "Data",
    href: "/data-steward",
    icon: Database,
    requires: "DATA_STEWARD",
  },

  // Platform (subscriptions / multi-tenant settings) is Desk-only
  // (2026-11-09, user decision): the platform operator manages the
  // Company Subscription records in the Frappe Desk, never from this
  // app. The /platform routes also redirect away (see
  // app/(workspace)/platform/layout.tsx). Restore by uncommenting.
  // {
  //   label: "Platform",
  //   href: "/platform/subscriptions",
  //   icon: Boxes,
  //   requires: "PLATFORM_OPERATOR",
  //   children: [
  //     { label: "Subscriptions", href: "/platform/subscriptions", requires: "PLATFORM_OPERATOR" },
  //   ],
  // },

  // Configuration is shared between HR-policy admins and IT admins. The
  // landing page renders tabs (Company-wide / HR policy / IT administration)
  // filtered by which sub-pages each persona can use — sub-items live there,
  // not in the side nav.
  {
    label: "Configuration",
    href: "/settings",
    icon: Settings,
    requires: "SETTINGS_ANY",
  },

  // ERPNext modules — admin-only by default. (Accounting is handled
  // further up with its own 11-section child list, so it doesn't
  // appear here.)
  {
    label: "Sales",
    href: "/sales",
    icon: TrendingUp,
    requires: "HR_ADMIN",
    children: [
      { label: "Overview", href: "/sales", requires: "HR_ADMIN" },
      { label: "Quotations", href: "/sales/quotations", requires: "HR_ADMIN" },
      { label: "Sales Orders", href: "/sales/sales-orders", requires: "HR_ADMIN" },
      { label: "Customers", href: "/sales/customers", requires: "HR_ADMIN" },
      { label: "Customer Groups", href: "/sales/customer-groups", requires: "HR_ADMIN" },
    ],
  },

  // The "Stock" hub holds the inventory warehouse suite. Point of sale is
  // its own top-level entry (below) so the till is one click from the rail
  // rather than buried under Stock.
  {
    label: "Stock",
    href: "/stock",
    icon: Package,
    requires: "HR_ADMIN",
    children: [
      // matchPrefixes keeps "Items & stock" active on deep /stock/* routes
      // without lighting up on sibling /stock-* pages (strict equality elsewhere).
      { label: "Items & stock", href: "/stock", requires: "HR_ADMIN", matchPrefixes: ["/stock/"] },
      { label: "Goods in & out", href: "/stock-trade", requires: "HR_ADMIN" },
      { label: "Warehouse operations", href: "/stock-operations", requires: "HR_ADMIN" },
      { label: "Pricing & promotions", href: "/pricing", requires: "HR_ADMIN" },
      { label: "Reports", href: "/stock-reports", requires: "HR_ADMIN" },
      { label: "Settings", href: "/stock-settings", requires: "HR_ADMIN" },
    ],
  },

  // Point of sale — the retail till, split out from the Stock hub so it
  // sits on the rail in its own right.
  {
    label: "Point of sale",
    href: "/pos",
    icon: Store,
    requires: "HR_ADMIN",
  },
  {
    label: "Buying",
    href: "/buying",
    icon: ShoppingCart,
    requires: "HR_ADMIN",
    children: [
      { label: "Overview", href: "/buying", requires: "HR_ADMIN" },
      { label: "Supplier Quotes", href: "/buying/supplier-quotations", requires: "HR_ADMIN" },
      { label: "Purchase Orders", href: "/buying/purchase-orders", requires: "HR_ADMIN" },
      { label: "Suppliers", href: "/buying/suppliers", requires: "HR_ADMIN" },
      { label: "Supplier Groups", href: "/buying/supplier-groups", requires: "HR_ADMIN" },
    ],
  },
  { label: "Manufacturing", href: "/manufacturing", icon: Factory, requires: "HR_ADMIN", soon: true },
];
