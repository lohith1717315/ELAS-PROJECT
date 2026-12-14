import "./LoanForm.css";
import { useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  BriefcaseBusiness,
  CreditCard,
  FileText,
  Loader2,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
<Card className="loan-form-card overflow-hidden border-slate-200 shadow-lg dark:border-slate-800 animate-slide-up"></Card>
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

import type { ApplicantForm, FormOptions } from "@/lib/api";

interface LoanFormProps {
  form: ApplicantForm;
  options: FormOptions;
  onChange: (form: ApplicantForm) => void;
  onSubmit: () => void;
  loading: boolean;
  onDocumentsChange?: (documents: File[]) => void;
}

const MAX_DOCUMENTS = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

export function LoanForm({
  form,
  options,
  onChange,
  onSubmit,
  loading,
  onDocumentsChange,
}: LoanFormProps) {
  const c = options.constraints;
  const [documents, setDocuments] = useState<File[]>([]);

  const update = <K extends keyof ApplicantForm>(
    key: K,
    value: ApplicantForm[K],
  ) => {
    onChange({ ...form, [key]: value });
  };

  const hintRange = (key: keyof FormOptions["constraints"]) => {
    const rule = c[key];
    return `${rule.min} – ${rule.max}`;
  };

  const setSelectedDocuments = (nextDocuments: File[]) => {
    setDocuments(nextDocuments);
    onDocumentsChange?.(nextDocuments);
  };

  const handleDocumentSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    const remainingSlots = MAX_DOCUMENTS - documents.length;
    const acceptedFiles: File[] = [];

    for (const file of selectedFiles) {
      const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;

      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        alert(`${file.name}: choose a PDF, JPG, or PNG file.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        alert(`${file.name}: each file must be 5 MB or smaller.`);
        continue;
      }

      if (acceptedFiles.length >= remainingSlots) {
        alert(`You can attach up to ${MAX_DOCUMENTS} files.`);
        break;
      }

      acceptedFiles.push(file);
    }

    if (acceptedFiles.length > 0) {
      setSelectedDocuments([...documents, ...acceptedFiles]);
    }

    event.currentTarget.value = "";
  };

  const removeDocument = (indexToRemove: number) => {
    setSelectedDocuments(
      documents.filter((_, index) => index !== indexToRemove),
    );
  };

  const validateForm = () => {
    const numericFields = [
      "loan_amnt",
      "int_rate",
      "annual_inc",
      "dti",
      "delinq_2yrs",
      "open_acc",
      "pub_rec",
      "revol_bal",
      "revol_util",
    ] as const;

    for (const key of numericFields) {
      const value = form[key];
      const rule = c[key];

      if (!Number.isFinite(value)) {
        alert(`Please enter a valid value for ${key.replaceAll("_", " ")}.`);
        return false;
      }

      if (value < rule.min || value > rule.max) {
        alert(
          `${key.replaceAll("_", " ")} must be between ${rule.min} and ${rule.max}.`,
        );
        return false;
      }
    }

    if (!form.term || !form.emp_length || !form.home_ownership || !form.purpose) {
      alert("Please complete all the loan application fields.");
      return false;
    }

    return true;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validateForm()) return;

    onSubmit();
  };

  return (
    <Card className="overflow-hidden border-slate-200 shadow-lg dark:border-slate-800 animate-slide-up">
      <CardHeader className="border-b border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-sky-500/10 p-3">
            <Sparkles className="h-6 w-6 text-sky-500" />
          </div>

          <div>
            <CardTitle className="text-xl font-bold">
              ELAS Loan Application
            </CardTitle>
            <CardDescription className="mt-1">
              Enter your financial information to assess your loan risk.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        <form className="space-y-8" onSubmit={handleSubmit}>
          <FormSection
            icon={<Wallet className="h-5 w-5" />}
            title="Loan Details"
            description="Enter the amount and terms of the loan."
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label="Loan Amount ($)"
                hint={hintRange("loan_amnt")}
              >
                <Input
                  type="number"
                  min={c.loan_amnt.min}
                  max={c.loan_amnt.max}
                  step="any"
                  required
                  value={form.loan_amnt}
                  onChange={(event) =>
                    update("loan_amnt", Number(event.target.value))
                  }
                />
              </Field>

              <Field label="Loan Term">
                <Select
                  value={String(form.term)}
                  onValueChange={(value) => update("term", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select loan term" />
                  </SelectTrigger>

                  <SelectContent>
                    {options.term.map((label) => (
                      <SelectItem key={label} value={label}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field
                label={`Interest Rate: ${form.int_rate.toFixed(1)}%`}
                hint={`${c.int_rate.min}% – ${c.int_rate.max}%`}
              >
                <Slider
                  min={c.int_rate.min}
                  max={c.int_rate.max}
                  step={c.int_rate.step ?? 0.1}
                  value={[form.int_rate]}
                  onValueChange={([value]) => update("int_rate", value)}
                />
              </Field>

              <Field label="Loan Purpose">
                <Select
                  value={form.purpose}
                  onValueChange={(value) => update("purpose", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select loan purpose" />
                  </SelectTrigger>

                  <SelectContent>
                    {options.purpose.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={<BriefcaseBusiness className="h-5 w-5" />}
            title="Income & Employment"
            description="Provide your income and employment information."
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label="Annual Income ($)"
                hint={hintRange("annual_inc")}
              >
                <Input
                  type="number"
                  min={c.annual_inc.min}
                  max={c.annual_inc.max}
                  step="any"
                  required
                  value={form.annual_inc}
                  onChange={(event) =>
                    update("annual_inc", Number(event.target.value))
                  }
                />
              </Field>

              <Field label="Employment Length">
                <Select
                  value={form.emp_length}
                  onValueChange={(value) => update("emp_length", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select employment length" />
                  </SelectTrigger>

                  <SelectContent>
                    {options.emp_length.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field
                label={`Debt-to-Income Ratio: ${form.dti.toFixed(1)}%`}
                hint={`${c.dti.min}% – ${c.dti.max}%`}
              >
                <Slider
                  min={c.dti.min}
                  max={c.dti.max}
                  step={c.dti.step ?? 0.1}
                  value={[form.dti]}
                  onValueChange={([value]) => update("dti", value)}
                />
              </Field>

              <Field label="Home Ownership">
                <Select
                  value={form.home_ownership}
                  onValueChange={(value) => update("home_ownership", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select home ownership" />
                  </SelectTrigger>

                  <SelectContent>
                    {options.home_ownership.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={<CreditCard className="h-5 w-5" />}
            title="Credit Information"
            description="Enter the credit-related information used by the prediction model."
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field
                label="Open Credit Accounts"
                hint={hintRange("open_acc")}
              >
                <Input
                  type="number"
                  min={c.open_acc.min}
                  max={c.open_acc.max}
                  step="1"
                  required
                  value={form.open_acc}
                  onChange={(event) =>
                    update("open_acc", Number(event.target.value))
                  }
                />
              </Field>

              <Field label="Public Records" hint={hintRange("pub_rec")}>
                <Input
                  type="number"
                  min={c.pub_rec.min}
                  max={c.pub_rec.max}
                  step="1"
                  required
                  value={form.pub_rec}
                  onChange={(event) =>
                    update("pub_rec", Number(event.target.value))
                  }
                />
              </Field>

              <Field
                label="Delinquencies (Last 2 Years)"
                hint={hintRange("delinq_2yrs")}
              >
                <Input
                  type="number"
                  min={c.delinq_2yrs.min}
                  max={c.delinq_2yrs.max}
                  step="1"
                  required
                  value={form.delinq_2yrs}
                  onChange={(event) =>
                    update("delinq_2yrs", Number(event.target.value))
                  }
                />
              </Field>

              <Field
                label="Revolving Balance ($)"
                hint={hintRange("revol_bal")}
              >
                <Input
                  type="number"
                  min={c.revol_bal.min}
                  max={c.revol_bal.max}
                  step="any"
                  required
                  value={form.revol_bal}
                  onChange={(event) =>
                    update("revol_bal", Number(event.target.value))
                  }
                />
              </Field>

              <Field
                label={`Revolving Utilization: ${form.revol_util}%`}
                hint={`${c.revol_util.min}% – ${c.revol_util.max}%`}
              >
                <Slider
                  min={c.revol_util.min}
                  max={c.revol_util.max}
                  step={c.revol_util.step ?? 1}
                  value={[form.revol_util]}
                  onValueChange={([value]) => update("revol_util", value)}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={<FileText className="h-5 w-5" />}
            title="Supporting Documents"
            description="Optionally select up to 3 PDF, JPG, or PNG files (5 MB maximum each)."
          >
            <div className="space-y-3">
              <Label htmlFor="supporting-documents">
                Choose sample documents
              </Label>
              <input
                id="supporting-documents"
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                disabled={loading || documents.length >= MAX_DOCUMENTS}
                onChange={handleDocumentSelect}
                className="block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-sky-100 file:px-4 file:py-2 file:font-medium file:text-sky-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:file:bg-sky-950 dark:file:text-sky-200"
              />
              <p className="text-xs text-slate-500">
                Use sample files for this demo. Don’t select real identity or
                financial documents.
              </p>

              {documents.length > 0 ? (
                <ul className="space-y-2">
                  {documents.map((file, index) => (
                    <li
                      key={`${file.name}-${file.lastModified}-${index}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm text-slate-300">
                        {file.name} · {(file.size / (1024 * 1024)).toFixed(2)}{" "}
                        MB
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        disabled={loading}
                        onClick={() => removeDocument(index)}
                        className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </FormSection>

          <div className="space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="rounded-lg bg-sky-50 p-4 text-sm text-sky-800 dark:bg-sky-950/30 dark:text-sky-300">
              <p className="font-semibold">ELAS Prediction System</p>
              <p className="mt-1">
                Your submitted financial information will be processed by the
                existing XGBoost prediction system. SHAP is used to explain
                the prediction.
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full bg-sky-600 text-white hover:bg-sky-700"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving application and preparing estimate...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Submit Application & Get Estimate
                </>
              )}
            </Button>

            <p className="text-center text-xs text-slate-500">
              ELAS provides a model-based risk assessment, not a guaranteed
              loan approval decision.
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function FormSection({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-sky-500/10 p-2 text-sky-500">
          {icon}
        </div>

        <div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
      </div>

      {children}
    </section>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {hint ? (
        <p className="text-xs text-slate-500">Allowed range: {hint}</p>
      ) : null}
    </div>
  );
}