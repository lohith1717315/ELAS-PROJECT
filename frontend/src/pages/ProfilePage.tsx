import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/AuthContext";
import {
  fetchApplications,
  type ApplicationRecord,
} from "@/lib/api";

export function ProfilePage() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    fetchApplications()
      .then((items) => {
        if (!ignore) setApplications(items);
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(
            err instanceof Error ? err.message : "Could not load applications.",
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  if (!user) return null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold text-white">Your profile</h1>
        <p className="mt-2 text-slate-400">
          Review your account and submitted applications.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Account information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <ProfileField label="Full name" value={user.full_name} />
          <ProfileField label="Email" value={user.email} />
          <ProfileField label="Account type" value={user.role} />
          <ProfileField
            label="Registered"
            value={new Date(user.created_at).toLocaleDateString()}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Application history</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-slate-400">Loading applications…</p>
          ) : error ? (
            <p role="alert" className="text-rose-300">
              {error}
            </p>
          ) : applications.length === 0 ? (
            <p className="text-slate-400">
              No applications have been submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {applications.map((application) => {
                const prediction = application.prediction_data;
                const details = prediction?.prediction_details;

                return (
                  <article
                    key={application.reference}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-4"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-semibold text-white">
                          {application.reference}
                        </p>
                        <p className="mt-1 text-sm capitalize text-slate-400">
                          ${application.applicant_data.loan_amnt.toLocaleString()}{" "}
                          ·{" "}
                          {application.applicant_data.purpose.replaceAll(
                            "_",
                            " ",
                          )}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Submitted{" "}
                          {new Date(application.created_at).toLocaleString()}
                        </p>
                      </div>

                      <span className="w-fit rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-1 text-xs text-sky-200">
                        {application.status}
                      </span>
                    </div>

                    <div className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        AI risk estimate
                      </p>

                      {prediction && details ? (
                        <>
                          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                            <p className="text-slate-300">
                              Model label:{" "}
                              <span className="font-medium text-white">
                                {prediction.prediction}
                              </span>
                            </p>
                            <p className="text-slate-300">
                              Risk category:{" "}
                              <span className="font-medium text-white">
                                {details.risk_category}
                              </span>
                            </p>
                            <p className="text-slate-300">
                              Risk probability:{" "}
                              <span className="font-medium text-white">
                                {details.risk_pct.toFixed(1)}%
                              </span>
                            </p>
                            <p className="text-slate-300">
                              Model confidence:{" "}
                              <span className="font-medium text-white">
                                {details.confidence_pct.toFixed(2)}%
                              </span>
                            </p>
                          </div>

                          <p className="mt-3 text-xs text-slate-500">
                            This is an AI estimate for review, not a loan
                            approval or rejection. A qualified human must make
                            the final lending decision.
                          </p>
                        </>
                      ) : (
                        <p className="mt-2 text-sm text-slate-400">
                          No prediction is saved for this application.
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function ProfileField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 font-medium capitalize text-white">{value}</p>
    </div>
  );
}