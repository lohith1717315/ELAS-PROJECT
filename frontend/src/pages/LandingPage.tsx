import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Check,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  {
    image: "/feature-risk.png",
    title: "Explainable risk estimates",
    description:
      "Review the model estimate alongside the factors that influenced it.",
  },
  {
    image: "/feature-financial.png",
    title: "Clear financial context",
    description:
      "See an application's key figures together in one organized view.",
  },
  {
    image: "/feature-report.png",
    title: "Downloadable reports",
    description:
      "Save a report of the estimate and its explanation for later review.",
  },
];

const previewBars = [38, 57, 44, 78, 62, 92, 70, 83, 48, 68, 41, 59];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f2f7fc] text-[#102a43]">
      <section className="relative overflow-hidden px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_35%,rgba(56,189,248,0.14),transparent_34%),radial-gradient(circle_at_85%_65%,rgba(99,102,241,0.10),transparent_30%)]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-700 shadow-sm">
              <Sparkles className="h-4 w-4" />
              Explainable loan analytics
            </div>

            <h1
              className="flex flex-col text-5xl font-black leading-[0.98] tracking-[-0.065em] sm:text-6xl lg:text-7xl"
              style={{
                textShadow:
                  "1px 1px 0 #0b5979, 2px 2px 0 #08749a, 3px 3px 0 #0794b5, 4px 5px 0 rgba(8,116,154,.22), 0 12px 24px rgba(16,42,67,.16)",
              }}
            >
              <span>Explainable</span>
              <span>Loan Approval</span>
              <span className="text-[#087da0]">System</span>
            </h1>

            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
              Explore a model-based loan risk estimate, understand the signals
              behind it, and review the results in a clear report.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="h-14 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-500 px-7 text-base font-bold text-white shadow-lg shadow-sky-500/20 hover:from-sky-600 hover:to-cyan-600"
                asChild
              >
                <Link to="/assess">
                  Start an assessment
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>

              <Button
                variant="ghost"
                size="lg"
                className="h-14 rounded-2xl px-6 text-base font-semibold text-slate-700 hover:bg-white"
                asChild
              >
                <a href="#features">
                  Explore features
                  <ArrowDownRight className="ml-2 h-5 w-5" />
                </a>
              </Button>
            </div>

            <p className="mt-7 flex items-start gap-2 text-sm leading-6 text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Estimates support review. A qualified person makes the final
              lending decision.
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <Card className="rounded-[2rem] border border-white bg-white/90 shadow-[0_28px_80px_rgba(15,55,90,0.14)] backdrop-blur">
              <CardContent className="p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                      Application overview
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold text-[#102a43]">
                      Risk insights
                    </h2>
                  </div>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-sky-600">
                    <BarChart3 className="h-6 w-6" />
                  </span>
                </div>

                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Risk probability
                      </p>
                      <p className="mt-2 text-xl font-bold text-[#102a43]">
                        Estimate
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                      Model result
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex h-44 items-end gap-2 overflow-hidden rounded-2xl bg-[linear-gradient(to_bottom,#f8fbfe,#f1f7fc)] px-4 pb-3 pt-6">
                  {previewBars.map((height, index) => (
                    <div
                      key={`${height}-${index}`}
                      className={`min-w-0 flex-1 rounded-t-md ${
                        index === 5 || index === 8
                          ? "bg-indigo-400/80"
                          : "bg-gradient-to-t from-sky-500 to-teal-400"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Wallet className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Loan application
                      </p>
                      <p className="mt-1 font-semibold text-[#102a43]">
                        Review key factors
                      </p>
                    </div>
                  </div>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-5 w-5" />
                  </span>
                </div>

                <p className="mt-4 text-right text-xs text-slate-400">
                  Interface preview · Sample visualization
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section id="features" className="px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-5 md:grid-cols-3">
          {features.map(({ image, title, description }) => (
            <Card
              key={title}
              className="rounded-3xl border-slate-200 bg-white/90 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg"
            >
              <CardContent className="p-7">
                <img
                  src={image}
                  alt=""
                  aria-hidden="true"
                  className="mb-5 h-20 w-20 object-contain"
                />
                <h3 className="text-lg font-semibold text-[#102a43]">
                  {title}
                </h3>
                <p className="mt-2 leading-7 text-slate-600">{description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}