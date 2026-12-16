"use client";

import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import { CHART_HEX } from "@/lib/charts/palette";

// ArcElement is intentionally not registered — donuts are retired per the
// Storytelling-with-Data brief (part-to-whole is shown as a horizontal bar).
ChartJS.register(
  BarElement,
  CategoryScale,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
);

// chart.js takes literal colour strings (not CSS variables), so this pulls
// the light-mode brand accent hex from the shared palette.
const PAYROLL_ACCENT = CHART_HEX.light.accent;

// ── Formatters ─────────────────────────────────────────────────────

const num = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const usd = (n: number) =>
  `US$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

// ── Direct value labels ────────────────────────────────────────────
// House style (matches "Employees by department"): no number axis —
// every point/bar carries its own value instead.

const valueLabelPlugin = {
  id: "valueLabels",
  afterDatasetsDraw(chart: ChartJS) {
    const { ctx } = chart;
    const horizontal =
      (chart.options as { indexAxis?: string }).indexAxis === "y";
    ctx.save();
    ctx.font = "600 11px Inter, ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "#64748B";
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden) return;
      meta.data.forEach((el, i) => {
        const v = Number(ds.data[i] ?? 0);
        if (!v) return;
        if (horizontal) {
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(num(v), el.x + 6, el.y);
        } else {
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(num(v), el.x, el.y - 8);
        }
      });
    });
    ctx.restore();
  },
};

// ── Trend chart ────────────────────────────────────────────────────

export interface TrendPoint {
  label: string;
  value: number;
  isForecast?: boolean;
}

export function TrendChart({
  points,
  height = 240,
  color = PAYROLL_ACCENT,
  label,
}: {
  points: TrendPoint[];
  height?: number;
  color?: string;
  label?: string;
}) {
  const data = {
    labels: points.map((p) => p.label),
    datasets: [
      {
        label: "Net pay (USD)",
        data: points.map((p) => p.value),
        borderColor: color,
        backgroundColor: `${color}25`,
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointRadius: points.map((p) => (p.isForecast ? 5 : 4)),
        pointBackgroundColor: points.map((p) => (p.isForecast ? "#ffffff" : color)),
        pointBorderColor: color,
        pointBorderWidth: 2,
        pointHoverRadius: 6,
      },
    ],
  };
  return (
    <div className="rounded-xl border bg-card p-5">
      {label && (
        <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
      )}
      <div style={{ height }}>
        <Line
          data={data}
          plugins={[valueLabelPlugin]}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 18, left: 8, right: 8 } },
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => ` ${usd(Number(ctx.raw ?? 0))}`,
                },
              },
            },
            scales: {
              // No y-axis — every point carries its own value label.
              y: { display: false, beginAtZero: true, grace: "12%" },
              x: { grid: { display: false } },
            },
          }}
        />
      </div>
    </div>
  );
}

// ── Horizontal bars ───────────────────────────────────────────────

export function BarsCard({
  title,
  rows,
  color = PAYROLL_ACCENT,
  emptyLabel = "No data yet.",
  height = 260,
}: {
  title: string;
  rows: Array<{ label: string; value: number }>;
  color?: string;
  emptyLabel?: string;
  height?: number;
}) {
  const data = {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        label: "Net pay (USD)",
        data: rows.map((r) => r.value),
        backgroundColor: color,
        borderRadius: 6,
        maxBarThickness: 22,
      },
    ],
  };
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div style={{ height }}>
          <Bar
            data={data}
            plugins={[valueLabelPlugin]}
            options={{
              indexAxis: "y",
              responsive: true,
              maintainAspectRatio: false,
              layout: { padding: { right: 64 } },
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    label: (ctx) => ` ${usd(Number(ctx.raw ?? 0))}`,
                  },
                },
              },
              scales: {
                // No number axis — the value sits at the end of each
                // bar, like the Employees by department chart.
                x: { display: false, beginAtZero: true, grace: "10%" },
                y: { grid: { display: false } },
              },
            }}
          />
        </div>
      )}
    </div>
  );
}

// ── KPI tile (server-safe) ────────────────────────────────────────

export function KpiTile({
  label,
  value,
  hint,
  accent = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: "primary" | "emerald" | "amber" | "rose";
}) {
  const accentCls = {
    primary: "text-primary",
    emerald: "text-emerald-700",
    amber: "text-amber-700",
    rose: "text-rose-700",
  }[accent];
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-2 text-2xl font-extrabold tracking-tight ${accentCls}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
