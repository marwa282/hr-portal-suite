


"use client";

import { useEffect, useState } from "react";
import {
  Upload,
  X,
  FileText,
  Loader2,
} from "lucide-react";

import {
  getJobs,
  type Job,
} from "@/lib/api";

import { useToast } from "@/lib/toast-context";

type ManualUploadModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void | Promise<void>;
};

export default function ManualUploadModal({
  open,
  onClose,
  onSuccess,
}: ManualUploadModalProps) {
  const { show } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [fullName, setFullName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [jobId, setJobId] =
    useState("");

  const [cv, setCv] =
    useState<File | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    async function loadJobs() {
      setLoadingJobs(true);

      try {
        const data =
          await getJobs();

        const activeJobs =
          Array.isArray(data)
            ? data.filter(
                (job) =>
                  String(job.status).toLowerCase() ===
                  "active"
              )
            : [];

        setJobs(activeJobs);
      } catch (error) {
        console.error(
          "Failed to load jobs:",
          error
        );

        show(
          "Couldn't load jobs.",
          "error"
        );
      } finally {
        setLoadingJobs(false);
      }
    }

    loadJobs();
  }, [open, show]);

  function resetForm() {
    setFullName("");
    setEmail("");
    setPhone("");
    setJobId("");
    setCv(null);
  }

  function handleClose() {
    if (submitting) {
      return;
    }

    resetForm();
    onClose();
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!fullName.trim()) {
      show(
        "Please enter the candidate's name.",
        "error"
      );
      return;
    }

    if (!email.trim()) {
      show(
        "Please enter the candidate's email.",
        "error"
      );
      return;
    }

    if (!jobId) {
      show(
        "Please select a job.",
        "error"
      );
      return;
    }

    if (!cv) {
      show(
        "Please upload a CV.",
        "error"
      );
      return;
    }

    if (
      cv.type !==
      "application/pdf"
    ) {
      show(
        "Only PDF CV files are supported.",
        "error"
      );
      return;
    }

    if (
      cv.size >
      10 * 1024 * 1024
    ) {
      show(
        "CV must be 10MB or smaller.",
        "error"
      );
      return;
    }

    setSubmitting(true);

    try {
      const formData =
        new FormData();

      formData.append(
        "fullName",
        fullName.trim()
      );

      formData.append(
        "email",
        email.trim().toLowerCase()
      );

      formData.append(
        "phone",
        phone.trim()
      );

      formData.append(
        "jobId",
        jobId
      );

      formData.append(
        "cv",
        cv
      );

      const response =
        await fetch(
          "/api/manual-upload",
          {
            method: "POST",
            body: formData,
          }
        );

      const data =
        await response.json();

      if (
        !response.ok ||
        !data?.success
      ) {
        throw new Error(
          data?.error ||
            "Manual upload failed."
        );
      }

      show(
        "CV uploaded successfully and processing has started.",
        "success"
      );

      resetForm();
      onClose();

      if (onSuccess) {
        await onSuccess();
      }
    } catch (error) {
      console.error(
        "Manual upload error:",
        error
      );

      show(
        error instanceof Error
          ? error.message
          : "Manual upload failed.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
      <div className="w-full max-w-[560px] rounded-2xl bg-paper border border-line shadow-2xl overflow-hidden">
        {/* HEADER */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-line">
          <div>
            <h2 className="text-[18px] font-bold text-ink">
              Upload Candidate CV
            </h2>

            <p className="text-[12.5px] text-inkSoft mt-1">
              Add a candidate manually and start AI screening.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="w-9 h-9 rounded-control flex items-center justify-center text-inkFaint hover:text-ink hover:bg-paperMuted disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FORM */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5"
        >
          {/* NAME */}
          <div>
            <label className="form-label">
              Full name
            </label>

            <input
              type="text"
              value={fullName}
              onChange={(event) =>
                setFullName(
                  event.target.value
                )
              }
              placeholder="John Smith"
              className="input-field"
              disabled={submitting}
            />
          </div>

          {/* EMAIL */}
          <div>
            <label className="form-label">
              Email
            </label>

            <input
              type="email"
              value={email}
              onChange={(event) =>
                setEmail(
                  event.target.value
                )
              }
              placeholder="john@example.com"
              className="input-field"
              disabled={submitting}
            />
          </div>

          {/* PHONE */}
          <div>
            <label className="form-label">
              Phone
              <span className="text-inkFaint font-normal">
                {" "}
                (optional)
              </span>
            </label>

            <input
              type="text"
              value={phone}
              onChange={(event) =>
                setPhone(
                  event.target.value
                )
              }
              placeholder="+213 ..."
              className="input-field"
              disabled={submitting}
            />
          </div>

          {/* JOB */}
          <div>
            <label className="form-label">
              Target job
            </label>

            <select
              value={jobId}
              onChange={(event) =>
                setJobId(
                  event.target.value
                )
              }
              className="input-field"
              disabled={
                submitting ||
                loadingJobs
              }
            >
              <option value="">
                {loadingJobs
                  ? "Loading jobs..."
                  : "Select a job"}
              </option>

              {jobs.map((job) => (
                <option
                  key={String(job.id)}
                  value={String(job.id)}
                >
                  {job.jobTitle}
                </option>
              ))}
            </select>
          </div>

          {/* CV */}
          <div>
            <label className="form-label">
              CV
            </label>

            <label
              className={`flex items-center gap-3 p-4 rounded-xl border border-dashed border-line cursor-pointer transition-colors ${
                submitting
                  ? "opacity-50 cursor-not-allowed"
                  : "hover:border-brand hover:bg-brandSoft/30"
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-brandSoft flex items-center justify-center shrink-0">
                {cv ? (
                  <FileText className="w-5 h-5 text-brand" />
                ) : (
                  <Upload className="w-5 h-5 text-brand" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ink truncate">
                  {cv
                    ? cv.name
                    : "Choose PDF CV"}
                </p>

                <p className="text-[11px] text-inkFaint mt-1">
                  PDF only · Max 10MB
                </p>
              </div>

              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                disabled={submitting}
                onChange={(event) => {
                  const file =
                    event.target.files?.[0] ??
                    null;

                  setCv(file);
                }}
              />
            </label>
          </div>

          {/* ACTIONS */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-control text-[13px] font-semibold text-inkSoft hover:text-ink hover:bg-paperMuted disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                loadingJobs ||
                jobs.length === 0
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-control text-[13px] font-semibold text-white bg-brand hover:brightness-105 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload & Screen
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

