import type { PlotlyFigureJson } from "@/components/PlotlyChart";

export interface ApplicantForm {
  loan_amnt: number;
  term: string | number;
  int_rate: number;
  emp_length: string;
  annual_inc: number;
  dti: number;
  delinq_2yrs: number;
  open_acc: number;
  pub_rec: number;
  revol_bal: number;
  revol_util: number;
  home_ownership: string;
  purpose: string;
}

export interface ShapContribution {
  feature: string;
  label: string;
  impact: number;
  value: number;
}

export interface PredictionDetails {
  label: string;
  is_safe: boolean;
  predicted_class: number;
  prob_safe: number;
  prob_risk: number;
  pred_probability_pct: number;
  confidence_pct: number;
  risk_pct: number;
  risk_category: string;
  threshold: number;
  risk_bands: {
    low_max_pct: number;
    moderate_max_pct: number;
  };
  decision_rule: string;
}

export interface AssessmentResult {
  summary: string;
  key_drivers: string[];
  top_risk_factors: string[];
  top_positive_factors: string[];
}

export interface PredictResponse {
  prediction: string;
  probability: number;
  confidence: number;
  prediction_details: PredictionDetails;
  assessment: AssessmentResult;
  shap: {
    contributions: ShapContribution[];
    positive: ShapContribution[];
    negative: ShapContribution[];
    expected_value: number;
  };
  engineered_features: {
    loan_income_ratio: number;
    credit_history_risk: number;
    debt_load: number;
  };
  charts: {
    gauge: PlotlyFigureJson;
    waterfall: PlotlyFigureJson;
    shap_waterfall_png: string;
  };
}

export interface FormOptions {
  emp_length: string[];
  home_ownership: string[];
  purpose: string[];
  term: string[];
  defaults: ApplicantForm;
  constraints: Record<string, { min: number; max: number; step?: number }>;
  model?: { loaded: boolean; threshold?: number | null; error?: string };
}

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchFormOptions(): Promise<FormOptions> {
  const response = await fetch(`${API_BASE}/api/options`);
  const data = (await response.json()) as FormOptions & { error?: string };

  if (!response.ok) {
    throw new Error(data.error ?? "Failed to load form options from API");
  }

  return data;
}

export async function predictRisk(form: ApplicantForm): Promise<PredictResponse> {
  const response = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });

  let data: PredictResponse & { error?: string };

  try {
    data = (await response.json()) as PredictResponse & { error?: string };
  } catch {
    throw new Error(
      "Invalid response from server. Is the Flask API running on port 5000?",
    );
  }

  if (!response.ok) {
    throw new Error(data.error ?? "Prediction request failed");
  }

  if (typeof data.prediction !== "string" || data.prediction_details == null) {
    throw new Error("Invalid prediction payload from server.");
  }

  return data;
}

export async function predictSavedApplication(
  reference: string,
): Promise<PredictResponse> {
  return authRequest<PredictResponse>(
    `/api/applications/${encodeURIComponent(reference)}/prediction`,
    { method: "POST" },
  );
}

export interface UploadedDocument {
  id: number;
  application_id: number;
  original_name: string;
  mime_type: string;
  uploaded_at: string;
}

export async function uploadApplicationDocument(
  reference: string,
  file: File,
): Promise<UploadedDocument> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE}/api/applications/${encodeURIComponent(reference)}/documents`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    },
  );

  const data = (await response.json().catch(() => ({}))) as {
    document?: UploadedDocument;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error ?? "Document upload failed.");
  }

  if (!data.document) {
    throw new Error("The server returned an invalid document response.");
  }

  return data.document;
}

export async function downloadReport(
  form: ApplicantForm,
  applicationReference?: string,
): Promise<Blob> {
  const response = await fetch(`${API_BASE}/api/report`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...form,
      ...(applicationReference
        ? { application_reference: applicationReference }
        : {}),
    }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new Error(
      (data as { error?: string }).error ?? "Report download failed",
    );
  }

  return response.blob();
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`);

    if (!response.ok) {
      return false;
    }

    const data = (await response.json()) as { model_loaded?: boolean };
    return Boolean(data.model_loaded);
  } catch {
    return false;
  }
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: "applicant" | "admin";
  created_at: string;
}

async function authRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      (data as { error?: string }).error ?? "Authentication request failed.",
    );
  }

  return data as T;
}

export async function registerAccount(input: {
  full_name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const data = await authRequest<{ user: AuthUser }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return data.user;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const data = await authRequest<{ user: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return data.user;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      (data as { error?: string }).error ?? "Could not check the current account.",
    );
  }

  return (data as { user: AuthUser }).user;
}

export async function logoutAccount(): Promise<void> {
  await authRequest<{ message: string }>("/api/auth/logout", {
    method: "POST",
  });
}

export type ApplicationStatus =
  | "Pending"
  | "In Review"
  | "Approved"
  | "Rejected";

export interface ApplicationRecord {
  id: number;
  reference: string;
  user_id: number;
  status: ApplicationStatus;
  applicant_data: ApplicantForm;
  prediction_data: PredictResponse | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export async function submitApplication(
  form: ApplicantForm,
): Promise<ApplicationRecord> {
  const data = await authRequest<{ application: ApplicationRecord }>(
    "/api/applications",
    {
      method: "POST",
      body: JSON.stringify(form),
    },
  );

  return data.application;
}

export async function fetchApplications(): Promise<ApplicationRecord[]> {
  const data = await authRequest<{ applications: ApplicationRecord[] }>(
    "/api/applications",
  );

  return data.applications;
}

export async function fetchApplication(
  reference: string,
): Promise<ApplicationRecord> {
  const data = await authRequest<{ application: ApplicationRecord }>(
    `/api/applications/${encodeURIComponent(reference)}`,
  );

  return data.application;
}

export interface AdminDashboardStats {
  total_applications: number;
  pending: number;
  in_review: number;
  approved: number;
  rejected: number;
  total_applicants: number;
}

export interface AdminApplicationRecord extends ApplicationRecord {
  applicant_name: string;
  applicant_email: string;
}

export interface AdminDashboardResponse {
  stats: AdminDashboardStats;
  recent_applications: AdminApplicationRecord[];
}

export async function fetchAdminDashboard(): Promise<AdminDashboardResponse> {
  return authRequest<AdminDashboardResponse>("/api/admin/dashboard");
}

export async function fetchAdminApplications(
  limit = 50,
  offset = 0,
): Promise<AdminApplicationRecord[]> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });

  const data = await authRequest<{ applications: AdminApplicationRecord[] }>(
    `/api/admin/applications?${query.toString()}`,
  );

  return data.applications;
}

export async function reviewAdminApplication(
  reference: string,
  status: ApplicationStatus,
  admin_note: string,
): Promise<AdminApplicationRecord> {
  const data = await authRequest<{ application: AdminApplicationRecord }>(
    `/api/admin/applications/${encodeURIComponent(reference)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, admin_note }),
    },
  );

  return data.application;
}