import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileSearch,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  fetchAdminApplications,
  fetchAdminDashboard,
  reviewAdminApplication,
  type AdminApplicationRecord,
  type AdminDashboardStats,
  type ApplicationStatus,
} from "@/lib/api";

const STAT_CARDS: {
  key: keyof AdminDashboardStats;
  label: string;
  icon: typeof ClipboardList;
  iconClass: string;
}[] = [
  {
    key: "total_applications",
    label: "Total applications",
    icon: ClipboardList,
    iconClass: "bg-sky-50 text-sky-700",
  },
  {
    key: "pending",
    label: "Pending",
    icon: Clock3,
    iconClass: "bg-amber-50 text-amber-700",
  },
  {
    key: "in_review",
    label: "In review",
    icon: Activity,
    iconClass: "bg-blue-50 text-blue-700",
  },
  {
    key: "approved",
    label: "Approved",
    icon: CheckCircle2,
    iconClass: "bg-emerald-50 text-emerald-700",
  },
];

const STATUSES: ApplicationStatus[] = [
  "Pending",
  "In Review",
  "Approved",
  "Rejected",
];

const STATUS_ITEMS = [
  { key: "pending", label: "Pending", color: "#d69e2e" },
  { key: "in_review", label: "In review", color: "#3b82f6" },
  { key: "approved", label: "Approved", color: "#14a88f" },
  { key: "rejected", label: "Rejected", color: "#e56b6f" },
] as const;

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  "In Review": "border-blue-200 bg-blue-50 text-blue-800",
  Approved: "border-teal-200 bg-teal-50 text-teal-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

interface Draft {
  status: ApplicationStatus;
  note: string;
}

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [applications, setApplications] = useState<AdminApplicationRecord[]>(
    [],
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [savingReference, setSavingReference] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");

    const [dashboard, applicationList] = await Promise.all([
      fetchAdminDashboard(),
      fetchAdminApplications(50, 0),
    ]);

    setStats(dashboard.stats);
    setApplications(applicationList);

    setDrafts((current) => {
      const next = { ...current };

      for (const application of applicationList) {
        next[application.reference] ??= {
          status: application.status,
          note: application.admin_note ?? "",
        };
      }

      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        await loadDashboard();
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the admin dashboard.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [loadDashboard]);

  function updateDraft(reference: string, changes: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [reference]: {
        status: current[reference]?.status ?? "Pending",
        note: current[reference]?.note ?? "",
        ...changes,
      },
    }));
  }

  async function saveReview(application: AdminApplicationRecord) {
    const draft = drafts[application.reference] ?? {
      status: application.status,
      note: application.admin_note ?? "",
    };

    setSavingReference(application.reference);
    setError("");

    try {
      await reviewAdminApplication(
        application.reference,
        draft.status,
        draft.note,
      );
      await loadDashboard();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the application review.",
      );
    } finally {
      setSavingReference(null);
    }
  }

  const filteredApplications = applications.filter((application) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;

    return [
      application.applicant_name,
      application.applicant_email,
      application.reference,
      application.status,
    ].some((value) => value.toLowerCase().includes(query));
  });

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-600">
        <Activity className="h-5 w-5 animate-pulse text-teal-700" />
        <span>Loading admin dashboard…</span>
      </div>
    );
  }

  const total = stats?.total_applications ?? 0;

  return (
    <div className="min-h-screen bg-[#f4f8fc]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-slate-200 bg-white/85 px-4 py-6 lg:flex">
          <div className="mb-8 flex items-center gap-3 px-2">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/20">
              <Building2 className="h-5 w-5" />
            </span>
            <span>
              <strong className="block text-sm text-slate-900">ELAS Risk</strong>
              <small className="text-xs text-slate-500">Admin workspace</small>
            </span>
          </div>

          <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>

          <nav className="space-y-1">
            <SidebarLink
              href="#overview"
              label="Overview"
              icon={LayoutDashboard}
              active
            />
            <SidebarLink
              href="#applications"
              label="Applications"
              icon={ClipboardList}
            />
            <SidebarLink
              href="#review-queue"
              label="Review queue"
              icon={FileSearch}
            />
          </nav>

          <div className="mt-auto rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-sky-50 p-4">
            <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-white text-teal-700 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-slate-800">
              Human review matters
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              AI estimates support the review. A qualified person makes the
              final lending decision.
            </p>
          </div>
        </aside>

        <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
          <nav className="mb-5 flex gap-2 overflow-x-auto lg:hidden">
            <SidebarLink
              href="#overview"
              label="Overview"
              icon={LayoutDashboard}
              active
            />
            <SidebarLink
              href="#applications"
              label="Applications"
              icon={ClipboardList}
            />
            <SidebarLink
              href="#review-queue"
              label="Review queue"
              icon={FileSearch}
            />
          </nav>

          <div id="overview" className="space-y-8">
            <header className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.17em] text-teal-700">
                  <LayoutDashboard className="h-4 w-4" />
                  ELAS administration
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Loan Risk Analytics
                </h1>
                <p className="mt-2 max-w-2xl text-slate-600">
                  Review applications, monitor their status, and record human
                  decisions. AI estimates are supporting information only.
                </p>
              </div>

              <div className="flex w-fit items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-700">
                  <Users className="h-5 w-5" />
                </span>
                <span>
                  <strong className="block text-lg leading-tight text-slate-900">
                    {stats?.total_applicants ?? 0}
                  </strong>
                  <small className="text-slate-500">Applicants</small>
                </span>
              </div>
            </header>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
              >
                {error}
              </div>
            ) : null}

            <section
              aria-label="Application statistics"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {STAT_CARDS.map((card) => {
                const Icon = card.icon;

                return (
                  <article
                    key={card.key}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-500">
                          {card.label}
                        </p>
                        <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                          {stats?.[card.key] ?? 0}
                        </p>
                      </div>
                      <span
                        className={`grid h-11 w-11 place-items-center rounded-2xl ${card.iconClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </section>

            <section
              aria-label="Application status distribution"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-6 flex items-start gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                  <BarChart3 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Application status
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Current review progress across {total} applications.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {STATUS_ITEMS.map((item) => {
                  const count = stats?.[item.key] ?? 0;
                  const percentage = total > 0 ? (count / total) * 100 : 0;

                  return (
                    <div key={item.key}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-slate-700">
                          {item.label}
                        </span>
                        <span className="text-slate-500">
                          {count} · {percentage.toFixed(0)}%
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`${item.label} applications`}
                        aria-valuenow={count}
                        aria-valuemin={0}
                        aria-valuemax={Math.max(total, 1)}
                        className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              id="applications"
              aria-labelledby="applications-heading"
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <div>
                    <h2
                      id="applications-heading"
                      className="text-lg font-semibold text-slate-900"
                    >
                      Application history
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Showing {filteredApplications.length} of{" "}
                      {applications.length} recent applications.
                    </p>
                  </div>
                </div>

                <label className="relative block w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search applicants or reference"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </label>
              </div>

              {filteredApplications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {applications.length === 0
                    ? "No applications have been submitted yet."
                    : "No applications match your search."}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredApplications.map((application) => {
                    const draft = drafts[application.reference] ?? {
                      status: application.status,
                      note: application.admin_note ?? "",
                    };
                    const form = application.applicant_data;
                    const prediction = application.prediction_data;
                    const risk = prediction?.prediction_details.risk_pct;
                    const initials =
                      application.applicant_name
                        .split(/\s+/)
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase() || "AP";

                    return (
                      <article
                        key={application.reference}
                        className="p-5 transition hover:bg-slate-50/70 sm:p-6"
                      >
                        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-center">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-sm font-bold text-sky-800">
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {application.applicant_name}
                              </p>
                              <p className="truncate text-sm text-slate-500">
                                {application.applicant_email}
                              </p>
                              <p className="mt-1 truncate font-mono text-xs text-teal-700">
                                {application.reference}
                              </p>
                            </div>
                          </div>

                          <Metric
                            icon={Wallet}
                            label="Loan amount"
                            value={money.format(Number(form.loan_amnt) || 0)}
                          />
                          <Metric
                            icon={Users}
                            label="Annual income"
                            value={money.format(Number(form.annual_inc) || 0)}
                          />
                          <Metric
                            icon={Activity}
                            label="AI risk estimate"
                            value={
                              prediction
                                ? `${prediction.prediction}${risk != null ? ` · ${risk.toFixed(1)}% risk` : ""}`
                                : "Not available"
                            }
                          />

                          <span
                            className={`w-fit rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[application.status]}`}
                          >
                            {application.status}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <p className="flex items-center gap-2 text-xs text-slate-500">
                            <Clock3 className="h-3.5 w-3.5" />
                            Submitted{" "}
                            {new Date(application.created_at).toLocaleString()}
                          </p>

                          <details
                            id="review-queue"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:max-w-2xl"
                          >
                            <summary className="cursor-pointer text-sm font-semibold text-teal-800 marker:text-teal-700">
                              Review application
                            </summary>

                            <div className="mt-4 grid gap-4 sm:grid-cols-[220px_1fr]">
                              <label className="block text-sm font-medium text-slate-700">
                                Review status
                                <select
                                  value={draft.status}
                                  onChange={(event) =>
                                    updateDraft(application.reference, {
                                      status: event.target
                                        .value as ApplicationStatus,
                                    })
                                  }
                                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                                >
                                  {STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                      {status}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <label className="block text-sm font-medium text-slate-700">
                                Admin note
                                <textarea
                                  value={draft.note}
                                  maxLength={2000}
                                  rows={2}
                                  onChange={(event) =>
                                    updateDraft(application.reference, {
                                      note: event.target.value,
                                    })
                                  }
                                  placeholder="Add a review note (optional)"
                                  className="mt-2 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-800 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                                />
                              </label>
                            </div>

                            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <p className="max-w-xl text-xs text-slate-500">
                                The AI estimate is supporting information.
                                Record a human review decision here.
                              </p>
                              <button
                                type="button"
                                onClick={() => void saveReview(application)}
                                disabled={
                                  savingReference === application.reference
                                }
                                className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {savingReference === application.reference
                                  ? "Saving…"
                                  : "Save review"}
                              </button>
                            </div>
                          </details>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-6">
                <ShieldCheck className="h-4 w-4 text-teal-700" />
                Final lending decisions require qualified human review.
              </div>
            </section>

            <footer className="pb-4 text-center text-xs text-slate-500">
              ELAS Risk · Explainable Loan Analytics
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarLink({
  href,
  label,
  icon: Icon,
  active = false,
}: {
  href: string;
  label: string;
  icon: typeof ClipboardList;
  active?: boolean;
}) {
  return (
    <a
      href={href}
      className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
        active
          ? "bg-sky-50 text-sky-800"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </a>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-800">
          {value}
        </p>
      </div>
    </div>
  );
}