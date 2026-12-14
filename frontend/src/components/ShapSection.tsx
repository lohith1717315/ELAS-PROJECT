import { BarChart3, Minus, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ServerPlotlyFigure } from "@/components/PlotlyChart";
import type { PredictResponse, ShapContribution } from "@/lib/api";

interface ShapSectionProps {
  result: PredictResponse;
}

export function ShapSection({ result }: ShapSectionProps) {
  const { shap, charts } = result;

  return (
    <Card className="border-slate-200 bg-white text-slate-900 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
            <BarChart3 className="h-5 w-5" />
          </span>
          Why did the model make this prediction?
        </CardTitle>
        <CardDescription className="text-slate-600">
          SHAP shows how each feature contributed to the model output.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-8">
        {charts.shap_waterfall_png ? (
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              SHAP waterfall
            </h3>
            <img
              src={`data:image/png;base64,${charts.shap_waterfall_png}`}
              alt="SHAP waterfall explanation from TreeExplainer"
              className="w-full rounded-2xl border border-slate-200 bg-white"
            />
          </section>
        ) : null}

        <section>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            SHAP impact waterfall
          </h3>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-5">
            <ServerPlotlyFigure figure={charts.waterfall} />
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <ContributorCard
            title="Top Positive Contributors"
            subtitle="Features pushing the model output upward"
            items={shap.positive.slice(0, 8)}
            positive
          />

          <ContributorCard
            title="Top Negative Contributors"
            subtitle="Features pushing the model output downward"
            items={shap.negative.slice(0, 8)}
            positive={false}
          />
        </div>

        <p className="text-center text-sm text-slate-500">
          Base value (expected):{" "}
          <span className="font-mono font-semibold text-slate-700">
            {shap.expected_value.toFixed(4)}
          </span>
        </p>
      </CardContent>
    </Card>
  );
}

function ContributorCard({
  title,
  subtitle,
  items,
  positive,
}: {
  title: string;
  subtitle: string;
  items: ShapContribution[];
  positive: boolean;
}) {
  const palette = positive
    ? {
        card: "border-emerald-200 bg-emerald-50/60",
        icon: "bg-emerald-100 text-emerald-700",
        bar: "bg-emerald-500",
        value: "text-emerald-700",
        rank: "bg-white text-emerald-700 ring-emerald-200",
        track: "bg-emerald-100",
      }
    : {
        card: "border-rose-200 bg-rose-50/60",
        icon: "bg-rose-100 text-rose-700",
        bar: "bg-rose-500",
        value: "text-rose-700",
        rank: "bg-white text-rose-700 ring-rose-200",
        track: "bg-rose-100",
      };

  const maxImpact = Math.max(
    ...items.map((item) => Math.abs(item.impact)),
    0.0001,
  );

  const Icon = positive ? Plus : Minus;

  return (
    <section className={`rounded-2xl border p-5 ${palette.card}`}>
      <header className="mb-5 flex items-start gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${palette.icon}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="rounded-xl bg-white/80 px-4 py-5 text-sm text-slate-600">
          No contributors in this category.
        </p>
      ) : (
        <ol className="space-y-3">
          {items.map((item, index) => {
            const barWidth = Math.max(
              4,
              (Math.abs(item.impact) / maxImpact) * 100,
            );

            return (
              <li
                key={`${item.feature}-${index}`}
                className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ring-1 ${palette.rank}`}
                    >
                      {index + 1}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800">
                      {item.label}
                    </span>
                  </div>

                  <span className={`shrink-0 font-mono text-sm font-semibold ${palette.value}`}>
                    {item.impact > 0 ? "+" : ""}
                    {item.impact.toFixed(4)}
                  </span>
                </div>

                <div
                  className={`ml-10 mt-3 h-1.5 overflow-hidden rounded-full ${palette.track}`}
                  aria-label={`Relative SHAP impact: ${barWidth.toFixed(0)} percent`}
                >
                  <div
                    className={`h-full rounded-full ${palette.bar}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}