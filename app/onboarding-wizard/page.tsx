

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Mail,
  Bell,
  Briefcase,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Globe2,
  Clock3,
  Image as ImageIcon,
  Link2,
  Upload,
  Check,
} from "lucide-react";

import { submitOnboarding, saveJob } from "@/lib/api";
import { useToast } from "@/lib/toast-context";

const STEPS = [
  "Company",
  "Contact",
  "Preferences",
  "Candidate Intake",
  "First Job",
  "Done",
];

type IntakeMethod = "EMAIL" | "APPLICATION_LINK";

export default function OnboardingWizard() {
  const router = useRouter();
  const { show } = useToast();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [company, setCompany] = useState({
    companyName: "",
    companyEmail: "",
    hrEmail: "",
    logoUrl: "",
    timezone: "UTC",
    language: "en",
  });

  const [intake, setIntake] = useState({
    emailEnabled: false,
    applicationLinkEnabled: true,
    manualUploadEnabled: true,
  });

  const [job, setJob] = useState({
    jobTitle: "",
    jobDescription: "",
    threshold: 60,
    applicationEnabled: true,
  });

  async function handleFinish() {
    setSaving(true);

    try {
      await submitOnboarding({
        companyName: company.companyName,
        companyEmail: company.companyEmail,
        hrEmail: company.hrEmail,
        logoUrl: company.logoUrl,
        timezone: company.timezone,
        language: company.language,

        emailEnabled: intake.emailEnabled,
        emailMode: "SYSTEM",
        applicationLinkEnabled:
          intake.applicationLinkEnabled,
        manualUploadEnabled: true,
      });

      if (job.jobTitle.trim()) {
        await saveJob({
          id: "",
          jobTitle: job.jobTitle.trim(),
          jobDescription: job.jobDescription.trim(),
          requiredSkills: "",
          threshold: job.threshold,
          status: "Active",
          applicationEnabled:
            intake.applicationLinkEnabled &&
            job.applicationEnabled,
        });
      }

      show(
        "Setup complete — welcome aboard!",
        "success"
      );

      setStep(5);
    } catch (e) {
      console.error(e);

      show(
        e instanceof Error
          ? e.message
          : "Something went wrong finishing setup. Please try again.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  function canContinue() {
    if (step === 0) {
      return company.companyName.trim().length > 0;
    }

    if (step === 1) {
      return (
        company.companyEmail.trim().length > 0 &&
        company.hrEmail.trim().length > 0
      );
    }

    if (step === 2) {
      return (
        company.timezone.trim().length > 0 &&
        company.language.trim().length > 0
      );
    }

    if (step === 3) {
      return (
        intake.emailEnabled ||
        intake.applicationLinkEnabled ||
        intake.manualUploadEnabled
      );
    }

    return true;
  }

  function toggleIntakeMethod(method: IntakeMethod) {
    if (method === "EMAIL") {
      setIntake((current) => ({
        ...current,
        emailEnabled: !current.emailEnabled,
      }));
      return;
    }

    setIntake((current) => ({
      ...current,
      applicationLinkEnabled:
        !current.applicationLinkEnabled,
    }));
  }

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[560px]">
        {/* Progress indicator */}
        <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-1">
          {STEPS.map((label, i) => (
            <div
              key={label}
              className="min-w-[78px] flex-1"
            >
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  i <= step
                    ? "bg-brand"
                    : "bg-line"
                }`}
              />

              <p
                className={`text-[10.5px] font-semibold mt-1.5 whitespace-nowrap ${
                  i <= step
                    ? "text-ink"
                    : "text-inkFaint"
                }`}
              >
                {label}
              </p>
            </div>
          ))}
        </div>

        <div className="card-soft p-8">
          {/* STEP 0 — COMPANY */}
          {step === 0 && (
            <>
              <div className="w-11 h-11 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
                <Building2 className="w-5 h-5 text-white" />
              </div>

              <h1 className="text-[19px] font-bold text-ink mb-1.5">
                Set up your company
              </h1>

              <p className="text-[13.5px] text-inkSoft mb-6">
                Tell us a little about your company.
              </p>

              <label className="form-label">
                Company name
              </label>

              <input
                value={company.companyName}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    companyName: e.target.value,
                  })
                }
                className="input-field mb-5"
                placeholder="Acme Inc."
                autoFocus
              />

              <label className="form-label">
                <ImageIcon className="w-3.5 h-3.5 inline mr-1" />
                Company logo URL
              </label>

              <input
                value={company.logoUrl}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    logoUrl: e.target.value,
                  })
                }
                className="input-field"
                placeholder="https://example.com/logo.png"
              />

              <p className="text-[11px] text-inkFaint mt-2">
                Optional. Logo upload can be completed later from company settings.
              </p>
            </>
          )}

          {/* STEP 1 — CONTACT */}
          {step === 1 && (
            <>
              <div className="w-11 h-11 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
                <Mail className="w-5 h-5 text-white" />
              </div>

              <h1 className="text-[19px] font-bold text-ink mb-1.5">
                Contact channels
              </h1>

              <p className="text-[13.5px] text-inkSoft mb-6">
                Where should we reach your company and HR team?
              </p>

              <label className="form-label">
                Company email
              </label>

              <input
                type="email"
                value={company.companyEmail}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    companyEmail: e.target.value,
                  })
                }
                className="input-field mb-5"
                placeholder="contact@company.com"
              />

              <label className="form-label">
                <Bell className="w-3.5 h-3.5 inline mr-1" />
                HR email
              </label>

              <input
                type="email"
                value={company.hrEmail}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    hrEmail: e.target.value,
                  })
                }
                className="input-field"
                placeholder="hr@company.com"
              />

              <p className="text-[11px] text-inkFaint mt-2">
                This address can be used for recruitment notifications.
              </p>
            </>
          )}

          {/* STEP 2 — PREFERENCES */}
          {step === 2 && (
            <>
              <div className="w-11 h-11 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
                <Globe2 className="w-5 h-5 text-white" />
              </div>

              <h1 className="text-[19px] font-bold text-ink mb-1.5">
                Company preferences
              </h1>

              <p className="text-[13.5px] text-inkSoft mb-6">
                Choose your preferred language and timezone.
              </p>

              <label className="form-label">
                <Globe2 className="w-3.5 h-3.5 inline mr-1" />
                Language
              </label>

              <select
                value={company.language}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    language: e.target.value,
                  })
                }
                className="input-field mb-5"
              >
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="ar">العربية</option>
              </select>

              <label className="form-label">
                <Clock3 className="w-3.5 h-3.5 inline mr-1" />
                Timezone
              </label>

              <select
                value={company.timezone}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    timezone: e.target.value,
                  })
                }
                className="input-field"
              >
                <option value="UTC">UTC</option>
                <option value="Africa/Algiers">Africa/Algiers</option>
                <option value="Europe/Paris">Europe/Paris</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
                <option value="America/Los_Angeles">America/Los_Angeles</option>
                <option value="Asia/Dubai">Asia/Dubai</option>
              </select>
            </>
          )}

          {/* STEP 3 — CANDIDATE INTAKE */}
          {step === 3 && (
            <>
              <div className="w-11 h-11 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
                <Upload className="w-5 h-5 text-white" />
              </div>

              <h1 className="text-[19px] font-bold text-ink mb-1.5">
                How do you want to receive candidates?
              </h1>

              <p className="text-[13.5px] text-inkSoft mb-6">
                Choose the ways your team can send candidates into the screening workflow. You can change these settings later.
              </p>

              {/* Email */}
              <button
                type="button"
                onClick={() =>
                  toggleIntakeMethod("EMAIL")
                }
                className={`w-full text-left rounded-[12px] border p-4 mb-3 transition-all ${
                  intake.emailEnabled
                    ? "border-brand bg-brand/5 shadow-soft"
                    : "border-line hover:border-brand/40 hover:bg-paper"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-brand/10 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-brand" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-ink">
                        Email
                      </p>

                      {intake.emailEnabled && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand/10 text-brand">
                          Selected
                        </span>
                      )}
                    </div>

                    <p className="text-[11.5px] text-inkSoft mt-1 leading-5">
                      Candidates can send CVs by email. The platform email option is available immediately; company mailbox connection can be configured later.
                    </p>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      intake.emailEnabled
                        ? "border-brand bg-brand"
                        : "border-line"
                    }`}
                  >
                    {intake.emailEnabled && (
                      <Check className="w-3 h-3 text-white" />
                    )}
                  </div>
                </div>
              </button>

              {/* Application Link */}
              <button
                type="button"
                onClick={() =>
                  toggleIntakeMethod("APPLICATION_LINK")
                }
                className={`w-full text-left rounded-[12px] border p-4 mb-3 transition-all ${
                  intake.applicationLinkEnabled
                    ? "border-brand bg-brand/5 shadow-soft"
                    : "border-line hover:border-brand/40 hover:bg-paper"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-shortlistedBg flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4 text-shortlisted" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-ink">
                        Application Link
                      </p>

                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-shortlistedBg text-shortlisted">
                        Recommended
                      </span>
                    </div>

                    <p className="text-[11.5px] text-inkSoft mt-1 leading-5">
                      Give candidates a direct application page for each open job. The link will be generated automatically after your job is created.
                    </p>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      intake.applicationLinkEnabled
                        ? "border-brand bg-brand"
                        : "border-line"
                    }`}
                  >
                    {intake.applicationLinkEnabled && (
                      <Check className="w-3 h-3 text-white" />
                    )}
                  </div>
                </div>
              </button>

              {/* Manual Upload */}
              <div className="w-full rounded-[12px] border border-line p-4 bg-paper/40">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-maybeBg flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4 text-maybe" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ink">
                      Manual Upload
                    </p>

                    <p className="text-[11.5px] text-inkSoft mt-1 leading-5">
                      HR can always upload CVs directly from the dashboard. This option is always available.
                    </p>
                  </div>

                  <div className="w-5 h-5 rounded-full border border-shortlisted bg-shortlistedBg flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-shortlisted" />
                  </div>
                </div>
              </div>
            </>
          )}
           {/* STEP 4 — FIRST JOB */}
{step === 4 && (
  <>
    <div className="w-11 h-11 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
      <Briefcase className="w-5 h-5 text-white" />
    </div>

    <h1 className="text-[19px] font-bold text-ink mb-1.5">
      Create your first job
    </h1>

    <p className="text-[13.5px] text-inkSoft mb-6">
      You can always add more later. Optional — skip if you&apos;re not ready.
    </p>

    <label className="form-label">
      Job title
    </label>

    <input
      value={job.jobTitle}
      onChange={(e) =>
        setJob({
          ...job,
          jobTitle: e.target.value,
        })
      }
      className="input-field mb-5"
      placeholder="AI Engineer"
    />

    <label className="form-label">
      Job description
    </label>

              <textarea
                value={job.jobDescription}
                onChange={(e) =>
                  setJob({
                    ...job,
                    jobDescription: e.target.value,
                  })
                }
                rows={5}
                className="input-field mb-4"
                placeholder="Describe the role, responsibilities, required skills, experience, qualifications, and other important requirements..."
              />

              <label className="form-label">
                Minimum match score
              </label>

              <div className="flex items-center gap-3 mb-5">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={job.threshold}
                  onChange={(e) =>
                    setJob({
                      ...job,
                      threshold: Number(e.target.value),
                    })
                  }
                  className="flex-1"
                />

                <span className="text-[13px] font-semibold text-ink w-10 text-right">
                  {job.threshold}%
                </span>
              </div>

              <p className="text-[11px] text-inkFaint mb-5">
                Candidates meeting or exceeding this score can be considered for shortlisting.
              </p>

              {intake.applicationLinkEnabled && (
                <button
                  type="button"
                  onClick={() =>
                    setJob({
                      ...job,
                      applicationEnabled:
                        !job.applicationEnabled,
                    })
                  }
                  className={`w-full text-left rounded-[12px] border p-4 transition-all ${
                    job.applicationEnabled
                      ? "border-brand bg-brand/5 shadow-soft"
                      : "border-line hover:border-brand/40 hover:bg-paper"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[10px] bg-shortlistedBg flex items-center justify-center">
                      <Link2 className="w-4 h-4 text-shortlisted" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        Enable public application link for this job
                      </p>
                      <p className="text-[11.5px] text-inkSoft mt-1">
                        A public application URL will be generated automatically.
                      </p>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        job.applicationEnabled
                          ? "border-brand bg-brand"
                          : "border-line"
                      }`}
                    >
                      {job.applicationEnabled && (
                        <Check className="w-3 h-3 text-white" />
                      )}
                    </div>
                  </div>
                </button>
              )}
            </>
          )}

          {/* STEP 5 — DONE */}
          {step === 5 && (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-full bg-shortlistedBg flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7 text-shortlisted" />
              </div>

              <h1 className="text-[19px] font-bold text-ink mb-1.5">
                You&apos;re all set!
              </h1>

              <p className="text-[13.5px] text-inkSoft mb-5">
                Your workspace is ready. You can now receive candidates and start screening them with AI.
              </p>

              <div className="text-left rounded-[12px] border border-line bg-paper/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[12px] text-inkSoft">
                    Email intake
                  </span>
                  <span className="text-[12px] font-semibold text-ink">
                    {intake.emailEnabled ? "Enabled" : "Off"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-[12px] text-inkSoft">
                    Application links
                  </span>
                  <span className="text-[12px] font-semibold text-ink">
                    {intake.applicationLinkEnabled
                      ? "Enabled"
                      : "Off"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-[12px] text-inkSoft">
                    Manual upload
                  </span>
                  <span className="text-[12px] font-semibold text-shortlisted">
                    Always available
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* NAVIGATION */}
          <div className="flex items-center justify-between mt-8">
            {step > 0 && step < 5 ? (
              <button
                type="button"
                onClick={() =>
                  setStep((s) => s - 1)
                }
                disabled={saving}
                className="btn-secondary text-[13px] py-2 px-3.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <span />
            )}

            {step < 4 && (
              <button
                type="button"
                onClick={() =>
                  setStep((s) => s + 1)
                }
                disabled={!canContinue()}
                className="btn-gradient text-[13px] py-2.5 px-4"
              >
                Continue
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="btn-gradient text-[13px] py-2.5 px-4"
              >
                {saving ? "Finishing setup…" : "Finish setup"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 5 && (
              <button
                type="button"
                onClick={() => router.push("/")}
                className="btn-gradient w-full"
              >
                Go to dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}