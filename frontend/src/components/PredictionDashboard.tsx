import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileText,
  Gauge,
  Lightbulb,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ShapSection } from "@/components/ShapSection";
import type { ApplicantForm, PredictResponse } from "@/lib/api";
import { downloadReport } from "@/lib/api";

interface PredictionDashboardProps {
  result: PredictResponse;
  form: ApplicantForm;
  applicationReference?: string | null;
}

export function PredictionDashboard({
  result,
  form,
  applicationReference = null,
}: PredictionDashboardProps) {
  const {
    prediction_details: prediction,
    assessment,
    engineered_features,
  } = result;

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownload() {
    if (downloading) return;

    setDownloading(true);
    setDownloadError(null);

    try {
      const blob = await downloadReport(
        form,
        applicationReference ?? undefined,
      );

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = "loan_risk_report.pdf";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : "PDF report download failed.",
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <Card
          className={
            prediction.is_safe
              ? "border-emerald-200 bg-gradient-to-b from-white to-emerald-50 shadow-sm"
              : "border-rose-200 bg-gradient-to-b from-white to-rose-50 shadow-sm"
          }
        >
          <CardContent className="p-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
              Model estimate
            </p>

            <div className="mt-4 flex items-center gap-3">
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
                  prediction.is_safe
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {prediction.is_safe ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </span>
              <h2 className="text-xl font-bold leading-tight text-slate-900">
                {result.prediction}
              </h2>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Risk probability
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-slate-900">
                {prediction.risk_pct.toFixed(1)}%
              </p>
              <span className="mt-2 inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
                {prediction.risk_category}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <RailStat
                label="Confidence"
                value={`${result.confidence.toFixed(1)}%`}
              />
              <RailStat
                label="Threshold"
                value={prediction.threshold.toFixed(2)}
              />
              <RailStat
                label="P(safe)"
                value={`${(prediction.prob_safe * 100).toFixed(1)}%`}
              />
              <RailStat
                label="P(risk)"
                value={`${(prediction.prob_risk * 100).toFixed(1)}%`}
              />
            </div>

            {applicationReference ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Application reference
                </p>
                <p className="mt-1 break-all font-mono text-xs font-semibold text-sky-800">
                  {applicationReference}
                </p>
              </div>
            ) : null}

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              {prediction.decision_rule}
            </p>
          </CardContent>
        </Card>

        <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-teal-50 p-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-sky-700 shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Human review required
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            This is a model estimate, not a loan approval or rejection. A
            qualified person makes the final lending decision.
          </p>
        </div>
      </aside>

      <div className="min-w-0 space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
                  <Gauge className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle className="text-slate-900">
                    Risk Probability Gauge
                  </CardTitle>
                  <CardDescription className="mt-1 text-slate-500">
                    Risk bands use the saved model thresholds.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <RiskProbabilityGauge
                value={prediction.risk_pct}
                category={prediction.risk_category}
                bands={prediction.risk_bands}
              />
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <Lightbulb className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle className="text-slate-900">
                    Risk Assessment Summary
                  </CardTitle>
                  <CardDescription className="mt-1 text-slate-500">
                    Explanation based on the model’s signals.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 pt-3">
              <p className="leading-relaxed text-slate-700">
                {assessment.summary}
              </p>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                  Key drivers · SHAP rankings
                </p>
                <div className="flex flex-wrap gap-2">
                  {assessment.key_drivers.map((driver) => (
                    <span
                      key={driver}
                      className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800"
                    >
                      {driver}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FactorList
                  title="Top Risk Factors"
                  icon={<TrendingDown className="h-4 w-4" />}
                  tone="rose"
                  items={assessment.top_risk_factors}
                />
                <FactorList
                  title="Top Positive Factors"
                  icon={<TrendingUp className="h-4 w-4" />}
                  tone="green"
                  items={assessment.top_positive_factors}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                <BarChart3 className="h-5 w-5" />
              </span>
              <div>
                <CardTitle className="text-slate-900">
                  Engineered Features
                </CardTitle>
                <CardDescription className="mt-1 text-slate-500">
                  Values computed by the server before model inference.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <EngineeredStat
              label="Loan-to-Income Ratio"
              value={engineered_features.loan_income_ratio.toFixed(4)}
            />
            <EngineeredStat
              label="Credit History Risk"
              value={engineered_features.credit_history_risk.toFixed(2)}
            />
            <EngineeredStat
              label="Debt Load"
              value={engineered_features.debt_load.toFixed(2)}
            />
          </CardContent>
        </Card>

        <ShapSection result={result} />

        <Card className="overflow-hidden border-sky-100 bg-gradient-to-r from-white via-sky-50/70 to-teal-50/70 shadow-sm">
          <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-sky-700">
              <FileText className="h-6 w-6" />
            </span>

            <div className="flex-1">
              <h3 className="text-lg font-semibold text-slate-900">
                Download PDF Report
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Branded report with the estimate, risk explanation, and
                application reference.
              </p>
              {downloadError ? (
                <p role="alert" className="mt-2 text-sm text-rose-700">
                  {downloadError}
                </p>
              ) : null}
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleDownload}
              disabled={downloading}
              aria-busy={downloading}
              className="rounded-xl bg-sky-700 text-white hover:bg-sky-800"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Generating…" : "Download PDF Report"}
            </Button>
          </CardContent>
        </Card>

        <p className="px-2 text-center text-xs leading-relaxed text-slate-500">
          AI results are estimates for review. A qualified human must make the
          final lending decision.
        </p>
      </div>
    </div>
  );
}

function RiskProbabilityGauge({
  value,
  category,
  bands,
}: {
  value: number;
  category: string;
  bands: { low_max_pct: number; moderate_max_pct: number };
}) {
  const risk = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;

  const angle = Math.PI * (1 - risk / 100);
  const markerX = 180 + 140 * Math.cos(angle);
  const markerY = 190 - 140 * Math.sin(angle);

  return (
    <div>
      <div
        className="relative mx-auto h-[220px] w-full max-w-[460px]"
        role="img"
        aria-label={`Risk probability ${risk.toFixed(1)} percent, ${category}`}
      >
        <svg
          viewBox="0 0 360 220"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="riskGaugeGradient"
              x1="0"
              y1="0"
              x2="1"
              y2="0"
            >
              <stop offset="0%" stopColor="#14a88f" />
              <stop offset="55%" stopColor="#e7b34e" />
              <stop offset="100%" stopColor="#e46b78" />
            </linearGradient>
          </defs>

          <path
            d="M 40 190 A 140 140 0 0 1 320 190"
            fill="none"
            stroke="#e7eef4"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <path
            d="M 40 190 A 140 140 0 0 1 320 190"
            fill="none"
            stroke="url(#riskGaugeGradient)"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <circle
            cx={markerX}
            cy={markerY}
            r="11"
            fill="white"
            stroke="#1687e8"
            strokeWidth="5"
          />
        </svg>

        <div className="absolute inset-x-0 top-[108px] text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
            Risk probability
          </p>
          <p className="mt-1 text-4xl font-bold tracking-tight text-slate-900">
            {risk.toFixed(1)}%
          </p>
          <span className="mt-1 inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
            {category}
          </span>
        </div>

        <span className="absolute bottom-1 left-3 text-xs font-medium text-slate-500">
          0%
        </span>
        <span className="absolute bottom-1 right-3 text-xs font-medium text-slate-500">
          100%
        </span>
      </div>

      <div className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Low ≤ {bands.low_max_pct}%
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          Moderate ≤ {bands.moderate_max_pct}%
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          High
        </span>
      </div>
    </div>
  );
}

function RailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <p className="truncate text-[11px] font-medium text-slate-500">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-slate-800">{value}</p>
    </div>
  );
}

function EngineeredStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 font-mono text-lg font-semibold text-sky-800">
        {value}
      </p>
    </div>
  );
}

function FactorList({
  title,
  icon,
  tone,
  items,
}: {
  title: string;
  icon: ReactNode;
  tone: "rose" | "green";
  items: string[];
}) {
  const styles =
    tone === "rose"
      ? {
          panel: "border-rose-200 bg-rose-50/80",
          heading: "text-rose-900",
          icon: "text-rose-600",
          item: "text-rose-800",
          empty: "text-rose-600",
        }
      : {
          panel: "border-emerald-200 bg-emerald-50/80",
          heading: "text-emerald-900",
          icon: "text-emerald-700",
          item: "text-emerald-800",
          empty: "text-emerald-700",
        };

  return (
    <div className={`rounded-2xl border p-4 ${styles.panel}`}>
      <p
        className={`mb-3 flex items-center gap-2 text-sm font-bold ${styles.heading}`}
      >
        <span className={styles.icon}>{icon}</span>
        {title}
      </p>
      <ul className="space-y-2 text-sm">
        {items.length ? (
          items.map((item, index) => (
            <li key={`${item}-${index}`} className={styles.item}>
              <span className="mr-2 font-semibold opacity-60">
                {index + 1}.
              </span>
              {item}
            </li>
          ))
        ) : (
          <li className={styles.empty}>No significant contributors</li>
        )}
      </ul>
    </div>
  );
}
