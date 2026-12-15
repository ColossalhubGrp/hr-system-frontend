import { Card, CardContent } from "@/components/ui/card";

/**
 * A slim horizontal proportion bar for a module home — how many documents
 * sit at each stage (draft / open / done). Theme-aware, direct-labelled,
 * no axes — in the spirit of the storytelling-with-data brief.
 */
export function PipelineCard({
  title,
  stages,
}: {
  title: string;
  stages: Array<{ label: string; value: number; tone: string }>;
}) {
  const total = stages.reduce((a, s) => a + s.value, 0) || 1;
  const realTotal = stages.reduce((a, s) => a + s.value, 0);
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <span className="text-xs text-muted-foreground">
            {realTotal} document{realTotal === 1 ? "" : "s"} in flight
          </span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
          {stages.map((s) => (
            <div key={s.label} className={s.tone} style={{ width: `${(s.value / total) * 100}%` }} aria-label={`${s.label}: ${s.value}`} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {stages.map((s) => (
            <div key={s.label} className="flex items-center gap-2 text-sm">
              <span className={`h-2.5 w-2.5 rounded-full ${s.tone}`} />
              <span className="font-semibold tabular-nums text-foreground">{s.value}</span>
              <span className="text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
