import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardList,
  Loader2,
  Sparkles,
} from "lucide-react";
import { LoanForm } from "@/components/LoanForm";
import { PredictionDashboard } from "@/components/PredictionDashboard";
import { Card, CardContent } from "@/components/ui/card";
import {
  checkHealth,
  fetchFormOptions,
  predictSavedApplication,
  submitApplication,
  type ApplicantForm,
  type FormOptions,
  type PredictResponse,
} from "@/lib/api";

export function AssessmentPage() {
  const [formOptions, setFormOptions] = useState<FormOptions | null>(null);
  const [form, setForm] = useState<ApplicantForm | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [applicationReference, setApplicationReference] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setOptionsLoading(true);
      setError(null);

      try {
        const [ready, options] = await Promise.all([
          checkHealth(),
          fetchFormOptions(),
        ]);

        if (cancelled) return;

        setModelReady(ready);
        setFormOptions(options);
        setForm(options.defaults);
      } catch (err) {
        if (cancelled) return;

        setModelReady(false);
        setError(
          err instanceof Error
            ? err.message
            : "Could not load form options. Check that the Flask API is running.",
        );
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [result]);

  async function handlePredict() {
    if (!form) return;

    setLoading(true);
    setError(null);
    let referenceForRequest = applicationReference;

    try {
      // Persist first so the prediction and generated PDF can be tied to the
      // same application shown in the user's profile and admin review.
      if (!referenceForRequest) {
        const application = await submitApplication(form);
        referenceForRequest = application.reference;
        setApplicationReference(referenceForRequest);
      }

      const response = await predictSavedApplication(referenceForRequest);
      setResult(response);
    } catch (err) {
      setResult(null);
      const message = err instanceof Error ? err.message : "Assessment failed.";
      setError(
        referenceForRequest
          ? `${message} Application ${referenceForRequest} is saved; submit again to retry its estimate.`
          : message,
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFormChange(nextForm: ApplicantForm) {
    setForm(nextForm);
    // Editing a saved application's inputs starts a new application on the
    // next submit, preserving the original submitted record.
    if (applicationReference) {
      setApplicationReference(null);
      setResult(null);
    }
  }

  if (optionsLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 bg-[#f2f7fc]">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sky-100">
          <Loader2 className="h-7 w-7 animate-spin text-sky-600" />
        </span>
        <p className="text-sm font-medium text-slate-600">
          Loading assessment form…
        </p>
      </div>
    );
  }

  if (!formOptions || !form) {
    return (
      <main className="min-h-[70vh] bg-[#f2f7fc] px-4 py-16">
        <Card className="mx-auto max-w-xl rounded-3xl border-slate-200 bg-white shadow-sm">
          <CardContent className="p-8 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              Could not load assessment
            </h1>
            <p className="mt-2 text-slate-600">{error ?? "Unknown error."}</p>
            <p className="mt-4 text-sm text-slate-500">
              Check that the Flask API is running, then reload this page.
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  const activeStep = result ? 2 : loading ? 1 : 0;
  const steps = ["Loan details", "Risk assessment", "Result"];

  return (
    <main className="min-h-screen bg-[#f2f7fc] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <header className="relative overflow-hidden rounded-[2rem] border border-sky-100 bg-gradient-to-br from-white via-sky-50 to-indigo-50 p-6 shadow-sm sm:p-9">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-200/30 blur-3xl" />

          <div className="relative">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-sky-700">
              <Sparkles className="h-4 w-4" />
              ELAS application workspace
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#102a43] sm:text-4xl">
              Loan Risk Assessment
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Submit an application and review its explainable AI risk estimate.
            </p>

            {formOptions.model?.threshold != null && (
              <p className="mt-4 inline-flex rounded-lg bg-white/80 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">
                Model threshold:
                <strong className="ml-1.5 text-slate-900">
                  {formOptions.model.threshold.toFixed(2)}
                </strong>
              </p>
            )}
          </div>
        </header>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-6 text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>
            <strong>Demonstration estimate:</strong> Results are model estimates
            for review. They are not loan approvals or rejections; a qualified
            person must make the final lending decision.
          </p>
        </div>

        {modelReady === false && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              {formOptions.model?.error ??
                "The model may not be ready. Check the API status before submitting."}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <StepProgress steps={steps} activeStep={activeStep} />

        <section className="mt-6 rounded-[2rem] border border-slate-200 bg-white p-4 shadow-[0_18px_50px_rgba(15,55,90,0.08)] sm:p-7">
          <div className="mb-6 flex items-center gap-4 border-b border-slate-100 pb-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-sky-600">
              <ClipboardList className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-[#102a43]">
                Loan Application
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Enter the applicant and loan details to assess risk.
              </p>
            </div>
          </div>

          <LoanForm
            form={form}
            options={formOptions}
            onChange={handleFormChange}
            onSubmit={handlePredict}
            loading={loading}
          />
        </section>

        <div ref={resultsRef} className="mt-8 scroll-mt-6">
          {loading ? (
            <Card className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border-sky-100 bg-white">
              <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-sky-50">
                  <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
                </span>
                <h2 className="text-xl font-bold text-slate-900">
                  Assessing application
                </h2>
                <p className="text-slate-600">
                  The model is preparing the estimate and explanation.
                </p>
              </CardContent>
            </Card>
          ) : result ? (
            <PredictionDashboard
              result={result}
              form={form}
              applicationReference={applicationReference}
            />
          ) : (
            <Card className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-dashed border-slate-300 bg-white/70 text-center">
              <CardContent className="flex max-w-md flex-col items-center gap-4 p-10">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <ClipboardList className="h-8 w-8" />
                </span>
                <h2 className="text-xl font-bold text-slate-900">
                  Your assessment will appear here
                </h2>
                <p className="text-slate-600">
                  Complete the application and submit it to view the model
                  estimate and its explanation.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}

function StepProgress({
  steps,
  activeStep,
}: {
  steps: string[];
  activeStep: number;
}) {
  return (
    <nav
      aria-label="Assessment progress"
      className="mt-6 rounded-2xl border border-slate-200 bg-white/80 px-4 py-5 shadow-sm sm:px-7"
    >
      <ol className="grid grid-cols-3 gap-2">
        {steps.map((step, index) => {
          const completed = index < activeStep;
          const active = index === activeStep;

          return (
            <li key={step} className="relative">
              {index > 0 && (
                <span
                  className={`absolute right-1/2 top-4 -z-0 h-0.5 w-full ${
                    completed ? "bg-sky-500" : "bg-slate-200"
                  }`}
                  aria-hidden="true"
                />
              )}

              <div className="relative z-10 flex flex-col items-center gap-2 text-center">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold ring-4 ring-white ${
                    completed
                      ? "bg-sky-600 text-white"
                      : active
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {completed ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span
                  className={`text-xs font-semibold sm:text-sm ${
                    active || completed ? "text-slate-900" : "text-slate-500"
                  }`}
                >
                  {step}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
