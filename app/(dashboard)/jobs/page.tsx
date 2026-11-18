
"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Plus,
  Pencil,
  Trash2,
  X,
  BriefcaseBusiness,
  Sparkles,
  Target,
  CheckCircle2,
  Archive,
  Search,
  Loader2,
  RefreshCw,
  Copy,
  ExternalLink,
  BrainCircuit,
  Trophy,
  Users,
  BarChart3,
  MoreVertical,
  Code2,
  Brain,
  Database,
  Palette,
  Cloud,
} from "lucide-react";

import {
  getJobs,
  saveJob,
  deleteJob,
  getApplicationLinkForJob,
  Job,
} from "@/lib/api";

import { useToast } from "@/lib/toast-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { createClient } from "@/lib/supabase/client";
import { hasPermission } from "@/lib/permissions";


/* =========================================================
   TYPES
========================================================= */

type JobStatus =
  | "Active"
  | "Closed";

type UserRole = "OWNER" | "ADMIN" | "RECRUITER" | "VIEWER";

function normalizeUserRole(value: unknown): UserRole | null {
  return value === "OWNER" || value === "ADMIN" ||
    value === "RECRUITER" || value === "VIEWER"
    ? value
    : null;
}

type JobForm = {
  id: string;
  jobTitle: string;
  jobDescription: string;
  threshold: number;
  status: JobStatus;
  applicationEnabled: boolean;
};


/* =========================================================
   EMPTY FORM
========================================================= */

const emptyForm: JobForm = {
  id: "",
  jobTitle: "",
  jobDescription: "",
  threshold: 60,
  status: "Active",
  applicationEnabled: false,
};


/* =========================================================
   SAFE HELPERS
========================================================= */

function safeString(
  value: unknown
): string {
  if (typeof value === "string") {
    return value;
  }

  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  return String(value);
}


function normalizeStatus(
  value: unknown
): JobStatus {
  const status =
    safeString(value)
      .trim()
      .toLowerCase();

  if (
    status === "active" ||
    status === "open"
  ) {
    return "Active";
  }

  return "Closed";
}


function normalizeJob(
  raw: unknown,
  index: number
): Job {
  const item =
    raw &&
    typeof raw === "object"
      ? (
        raw as Record<
          string,
          unknown
        >
      )
      : {};

  const jobDescription =
    safeString(
      item.jobDescription ??
      item.job_description ??
      item.description ??
      item["Job Description"]
    ).trim();
    
  return {
    id: String(
    item.id ??
    item.ID ??
    item.jobId ??
    item.job_id ??
    `job-${index}`
    ),

    jobTitle:
      safeString(
        item.jobTitle ??
        item.job_title ??
        item.title ??
        item.JobTitle ??
        item["Job Title"]
      ).trim() ||
      "",

    jobDescription,

        requiredSkills:
      safeString(
        item.requiredSkills ??
        item.required_skills ??
        item.skills ??
        item.RequiredSkills ??
        ""
      ).trim(),

    threshold:
      Number(
        item.threshold ??
        item.minimum_match ??
        item.minimum_match_score ??
        item.minimumMatchScore ??
        item.matchThreshold ??
        item.match_threshold ??
        item.Threshold ??
        0
      ) || 0,

    status:
      normalizeStatus(
        item.status ??
        item.Status ??
        "Active"
      ),

    createdDate:
      safeString(
        item.createdDate ??
        item.created_at ??
        item.created_date ??
        item.date ??
        item.CreatedDate
      ),

    slug:
      safeString(
        item.slug
      ) || undefined,

    applicationEnabled:
      item.applicationEnabled === true ||
      item.application_enabled === true ||
      String(
        item.applicationEnabled ??
          item.application_enabled ??
          ""
      ).toUpperCase() === "TRUE",
  };
}


function getJobIcon(
  title?: string
) {
  const value =
    safeString(title)
      .toLowerCase();

  if (
    value.includes("developer") ||
    value.includes("engineer") ||
    value.includes("software") ||
    value.includes("frontend") ||
    value.includes("backend")
  ) {
    return Code2;
  }

  if (
    value.includes("data") ||
    value.includes("scientist") ||
    value.includes("analyst")
  ) {
    return Database;
  }

  if (
    value.includes("design") ||
    value.includes("designer") ||
    value.includes("ux") ||
    value.includes("ui")
  ) {
    return Palette;
  }

  if (
    value.includes("cloud") ||
    value.includes("devops") ||
    value.includes("infrastructure")
  ) {
    return Cloud;
  }

  if (
    value.includes("ai") ||
    value.includes("machine learning")
  ) {
    return Brain;
  }

  return BriefcaseBusiness;
}


function getJobIconStyle(
  title?: string
) {
  const value =
    safeString(title)
      .toLowerCase();

  if (
    value.includes("developer") ||
    value.includes("engineer") ||
    value.includes("software")
  ) {
    return "bg-brand/15 text-brand border-brand/20";
  }

  if (
    value.includes("data") ||
    value.includes("scientist") ||
    value.includes("analyst")
  ) {
    return "bg-orange-500/10 text-orange-500 border-orange-500/20";
  }

  if (
    value.includes("design") ||
    value.includes("designer") ||
    value.includes("ux") ||
    value.includes("ui")
  ) {
    return "bg-pink-500/10 text-pink-500 border-pink-500/20";
  }

  if (
    value.includes("cloud") ||
    value.includes("devops")
  ) {
    return "bg-sky-500/10 text-sky-500 border-sky-500/20";
  }

  return "bg-shortlistedBg text-shortlisted border-shortlisted/20";
}


/* =========================================================
   COMPONENT
========================================================= */

export default function JobPostings() {
  const { show } =
    useToast();
  const { t, direction } = useLanguage();
  const supabase = createClient();

  const [currentUserRole, setCurrentUserRole] =
    useState<UserRole | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);

  const canViewJobs = currentUserRole !== null &&
    hasPermission(currentUserRole, "jobs:view");
  const canCreateJob = currentUserRole !== null &&
    hasPermission(currentUserRole, "jobs:create");
  const canEditJob = currentUserRole !== null &&
    hasPermission(currentUserRole, "jobs:update");
  const canDeleteJob = currentUserRole !== null &&
    hasPermission(currentUserRole, "jobs:delete");

  const [
    jobs,
    setJobs,
  ] = useState<Job[]>([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState<
    string | null
  >(null);

  const [
    showForm,
    setShowForm,
  ] = useState(false);

  const [
    form,
    setForm,
  ] = useState<JobForm>(
    emptyForm
  );

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    deletingId,
    setDeletingId,
  ] = useState<
    string | number | null
  >(null);

  const [
    applicationActionId,
    setApplicationActionId,
  ] = useState<string | null>(null);

  const [
    search,
    setSearch,
  ] = useState("");

  const [
    filter,
    setFilter,
  ] = useState<
    "All" | JobStatus
  >("All");
  

  const [
    sort,
    setSort,
  ] = useState<
    "Newest" |
    "Name" |
    "Threshold"
  >("Newest");
  

  /* =========================================================
     LOAD JOBS
  ========================================================= */

  async function load() {
    setLoading(true);
    setRoleLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw new Error(userError.message);
      if (!user) throw new Error("You must be signed in to view jobs.");

      const { data: membership, error: membershipError } = await supabase
        .from("organization_members")
        .select("role")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle();

      if (membershipError) throw new Error(membershipError.message);
      if (!membership) throw new Error("You do not belong to an organization.");

      const role = normalizeUserRole(membership.role);
      if (!role) throw new Error("Your organization role is invalid.");

      setCurrentUserRole(role);
      setRoleLoading(false);

      if (!hasPermission(role, "jobs:view")) {
        setJobs([]);
        return;
      }

      const data = await getJobs();
      let jobsData: unknown[] = [];

      if (Array.isArray(data)) {
        jobsData = data;
      } else if (data && typeof data === "object") {
        const response = data as Record<string, unknown>;
        if (Array.isArray(response.jobs)) jobsData = response.jobs;
        else if (Array.isArray(response.data)) jobsData = response.data;
      }

      setJobs(jobsData.map((job, index) => normalizeJob(job, index)));
    } catch (err) {
      console.error("Failed to load jobs:", err);
      setJobs([]);
      setCurrentUserRole(null);
      setError(err instanceof Error ? err.message : t("loadJobsError"));
    } finally {
      setLoading(false);
      setRoleLoading(false);
    }
  }


  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  /* =========================================================
     NEW JOB
  ========================================================= */

  function openNew() {
    if (!canCreateJob) {
      show("You do not have permission to create jobs.", "error");
      return;
    }
    setForm(
      emptyForm
    );

    setShowForm(true);
  }


  /* =========================================================
     EDIT JOB
  ========================================================= */

  function openEdit(
    job: Job
  ) {
    if (!canEditJob) {
      show("You do not have permission to edit jobs.", "error");
      return;
    }
    setForm({
      id:
        safeString(
          job.id
        ),

      jobTitle:
        safeString(
          job.jobTitle
        ),

      jobDescription:
        safeString(
          job.jobDescription
        ),

      threshold:
        Number(
          job.threshold
        ) || 60,

      status:
        normalizeStatus(
          job.status
        ),

      applicationEnabled:
        job.applicationEnabled === true,
    });

    setShowForm(true);
  }


  /* =========================================================
     CLOSE FORM
  ========================================================= */

  function closeForm() {
    if (saving) {
      return;
    }

    setShowForm(false);

    setForm(
      emptyForm
    );
  }


  /* =========================================================
     SAVE JOB
  ========================================================= */

  async function handleSave() {
    const allowedToSave = form.id ? canEditJob : canCreateJob;
    if (!allowedToSave) {
      show(
        form.id
          ? "You do not have permission to edit jobs."
          : "You do not have permission to create jobs.",
        "error"
      );
      return;
    }

    if (
      !form.jobTitle.trim()
    ) {
      show(t("enterJobTitle"), "error");

      return;
    }

    if (
      !form.jobDescription.trim()
    ) {
      show(t("enterJobDescription"), "error");

      return;
    }

    setSaving(true);

    const isNew =
      !form.id;

    try {
      await saveJob({
        id: String(form.id ?? ""),

        jobTitle:
          form.jobTitle.trim(),

        /*
          This is the important field.
          lib/api.ts converts it to:

          job_description
        */

        jobDescription:
          form.jobDescription.trim(),
          requiredSkills: form.jobDescription.trim(),
          
        threshold:
          Number(
            form.threshold
          ) || 0,

        status:
          form.status,

        applicationEnabled:
          form.applicationEnabled,
      });

      setShowForm(false);

      setForm(
        emptyForm
      );

      await load();

      show(
        isNew
          ? t("jobCreatedSuccess")
          : t("jobUpdatedSuccess"),
        "success"
      );

    } catch (err) {
      console.error(
        "Failed to save job:",
        err
      );

      show(t("saveJobFailed"), "error");

    } finally {
      setSaving(false);
    }
  }


  /* =========================================================
     DELETE JOB
  ========================================================= */

  async function handleDelete(
    id: string | number
  ) {
    if (!canDeleteJob) {
      show("You do not have permission to delete jobs.", "error");
      return;
    }
    const confirmed =
      confirm(t("confirmDeleteJob"));

    if (!confirmed) {
      return;
    }

    setDeletingId(id);

    try {
      await deleteJob(String(id));

      setJobs(
        (previous) =>
          previous.filter(
            (job) =>
              String(
                job.id
              ) !==
              String(id)
          )
      );

      show(t("jobRemovedSuccess"), "success");

    } catch (err) {
      console.error(
        "Failed to delete job:",
        err
      );

      show(t("deleteJobFailed"), "error");

    } finally {
      setDeletingId(null);
    }
  }


  /* =========================================================
     APPLICATION LINK
  ========================================================= */

  async function getPublicApplicationLink(
    jobId: string | number
  ): Promise<string | null> {
    const normalizedId = String(jobId ?? "").trim();

    if (!normalizedId) {
      throw new Error("Job ID is required.");
    }

    return getApplicationLinkForJob(
      normalizedId
    );
  }

  async function handleCopyApplicationLink(
    jobId: string | number
  ) {
    const normalizedId = String(jobId ?? "").trim();

    if (!normalizedId) {
      show("This job does not have a valid ID.", "error");
      return;
    }

    setApplicationActionId(normalizedId);

    try {
      const link =
        await getPublicApplicationLink(
          normalizedId
        );

      if (!link) {
        show(
          "Application link is not available. Enable Application Links for the workspace and this active job.",
          "error"
        );
        return;
      }

      await navigator.clipboard.writeText(link);

      show(
        "Application link copied to clipboard.",
        "success"
      );
    } catch (err) {
      console.error(
        "Failed to copy application link:",
        err
      );

      show(
        err instanceof Error
          ? err.message
          : "Couldn't copy the application link.",
        "error"
      );
    } finally {
      setApplicationActionId(null);
    }
  }

  async function handleOpenApplicationLink(
    jobId: string | number
  ) {
    const normalizedId = String(jobId ?? "").trim();

    if (!normalizedId) {
      show("This job does not have a valid ID.", "error");
      return;
    }

    setApplicationActionId(normalizedId);

    try {
      const link =
        await getPublicApplicationLink(
          normalizedId
        );

      if (!link) {
        show(
          "Application link is not available. Enable Application Links for the workspace and this active job.",
          "error"
        );
        return;
      }

      window.open(
        link,
        "_blank",
        "noopener,noreferrer"
      );
    } catch (err) {
      console.error(
        "Failed to open application link:",
        err
      );

      show(
        err instanceof Error
          ? err.message
          : "Couldn't open the application link.",
        "error"
      );
    } finally {
      setApplicationActionId(null);
    }
  }


  /* =========================================================
     STATS
  ========================================================= */

  const stats =
    useMemo(() => {
      const total =
        jobs.length;

      const active =
        jobs.filter(
          (job) =>
            normalizeStatus(
              job.status
            ) ===
            "Active"
        ).length;

      const closed =
        jobs.filter(
          (job) =>
            normalizeStatus(
              job.status
            ) ===
            "Closed"
        ).length;

      const averageThreshold =
        total > 0
          ? Math.round(
              jobs.reduce(
                (
                  sum,
                  job
                ) =>
                  sum +
                  (
                    Number(
                      job.threshold
                    ) || 0
                  ),
                0
              ) / total
            )
          : 0;

      return {
        total,
        active,
        closed,
        averageThreshold,
      };

    }, [
      jobs,
    ]);


  /* =========================================================
     FILTER + SEARCH + SORT
  ========================================================= */

  const filteredJobs =
    useMemo(() => {
      const query =
        search
          .trim()
          .toLowerCase();

      const result =
        jobs.filter(
          (job) => {
            const title =
              safeString(
                job.jobTitle
              ).toLowerCase();

            const description =
              safeString(
                job.jobDescription
              ).toLowerCase();

            const matchesSearch =
              !query ||
              title.includes(query) ||
              description.includes(
                query
              );

            const matchesFilter =
              filter === "All" ||
              normalizeStatus(
                job.status
              ) === filter;

            return (
              matchesSearch &&
              matchesFilter
            );
          }
        );

      if (
        sort === "Name"
      ) {
        return [
          ...result,
        ].sort(
          (a, b) =>
            safeString(
              a.jobTitle
            ).localeCompare(
              safeString(
                b.jobTitle
              )
            )
        );
      }

      if (
        sort === "Threshold"
      ) {
        return [
          ...result,
        ].sort(
          (a, b) =>
            (
              Number(
                b.threshold
              ) || 0
            ) -
            (
              Number(
                a.threshold
              ) || 0
            )
        );
      }

      /*
        Newest
      */

      return [
        ...result,
      ].sort(
        (a, b) =>
          new Date(
            safeString(
              b.createdDate
            )
          ).getTime() -
          new Date(
            safeString(
              a.createdDate
            )
          ).getTime()
      );

    }, [
      jobs,
      search,
      filter,
      sort,
    ]);


  /* =========================================================
     TOP JOB
  ========================================================= */

  const topJob =
    useMemo(() => {
      if (
        jobs.length === 0
      ) {
        return null;
      }

      return [
        ...jobs,
      ].sort(
        (a, b) =>
          (
            Number(
              b.threshold
            ) || 0
          ) -
          (
            Number(
              a.threshold
            ) || 0
          )
      )[0];

    }, [
      jobs,
    ]);


  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <>
      {roleLoading ? (
        <div className="page-container max-w-[1500px] py-12 text-center text-inkSoft">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-3" />
          Checking your permissions...
        </div>
      ) : !canViewJobs ? (
        <div className="page-container max-w-[1500px] py-12 text-center text-inkSoft">
          You do not have permission to view jobs.
        </div>
      ) : (
      <div dir={direction} className="page-container max-w-[1500px]">

        {/* HEADER */}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 mb-7">

          <div className="flex items-start gap-3">

            <div className="w-11 h-11 rounded-[11px] icon-gradient flex items-center justify-center shrink-0">
              <BriefcaseBusiness className="w-5 h-5 text-white" />
            </div>

            <div>
              <h1 className="font-display text-[25px] font-bold text-ink leading-tight">
                {t("jobPostingsTitle")}
              </h1>

              <p className="text-[13px] text-inkSoft mt-1">
                {t("jobPostingsDesc")}
              </p>
            </div>

          </div>

          <div className="flex items-center gap-3">

            {canCreateJob && (
              <button
                type="button"
                onClick={openNew}
                className="btn-gradient"
              >
                <Plus className="w-4 h-4" />
                {t("addNewJob")}
              </button>
            )}

            <button
              onClick={load}
              disabled={loading}
              className="w-10 h-10 rounded-control border border-line flex items-center justify-center text-inkFaint hover:text-brand hover:border-brand/40 transition-all"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  loading
                    ? "animate-spin"
                    : ""
                }`}
              />
            </button>

          </div>

        </div>


        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_260px] gap-5">

          {/* LEFT SIDE */}

          <div className="min-w-0">

            {/* STATS */}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">

              <div className="card-soft p-4">

                <div className="w-10 h-10 rounded-[10px] bg-brand/10 text-brand flex items-center justify-center">
                  <BriefcaseBusiness className="w-[18px] h-[18px]" />
                </div>

                <p className="text-[11px] text-inkFaint mt-4">
                  {t("totalJobs")}
                </p>

                <p className="text-[27px] font-bold text-ink mt-1">
                  {loading
                    ? "—"
                    : stats.total}
                </p>

              </div>


              <div className="card-soft p-4">

                <div className="w-10 h-10 rounded-[10px] bg-shortlistedBg text-shortlisted flex items-center justify-center">
                  <Users className="w-[18px] h-[18px]" />
                </div>

                <p className="text-[11px] text-inkFaint mt-4">
                  {t("activeJobsLabel")}
                </p>

                <p className="text-[27px] font-bold text-ink mt-1">
                  {loading
                    ? "—"
                    : stats.active}
                </p>

              </div>


              <div className="card-soft p-4">

                <div className="w-10 h-10 rounded-[10px] bg-orange-500/10 text-orange-500 flex items-center justify-center">
                  <Archive className="w-[18px] h-[18px]" />
                </div>

                <p className="text-[11px] text-inkFaint mt-4">
                  {t("inactiveJobsLabel")}
                </p>

                <p className="text-[27px] font-bold text-ink mt-1">
                  {loading
                    ? "—"
                    : stats.closed}
                </p>

              </div>


              <div className="card-soft p-4">

                <div className="w-10 h-10 rounded-[10px] bg-sky-500/10 text-sky-500 flex items-center justify-center">
                  <Target className="w-[18px] h-[18px]" />
                </div>

                <p className="text-[11px] text-inkFaint mt-4">
                  {t("avgMatchScore")}
                </p>

                <p className="text-[27px] font-bold text-ink mt-1">
                  {loading
                    ? "—"
                    : `${stats.averageThreshold}%`}
                </p>

              </div>

            </div>


            {/* JOBS TABLE */}

            <div className="table-wrap overflow-hidden">

              {/* TOOLBAR */}

              <div className="px-5 py-4 border-b border-line flex flex-col xl:flex-row xl:items-center gap-3">

                <div className="relative flex-1">

                  <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-inkFaint" />

                  <input
                    value={search}
                    onChange={(
                      event
                    ) =>
                      setSearch(
                        event.target.value
                      )
                    }
                    placeholder={t("searchJobsPlaceholder")}
                    className="w-full h-10 ps-10 pe-4 rounded-control border border-line bg-paper text-[12.5px] text-ink outline-none focus:border-brand/50"
                  />

                </div>


                <div className="flex items-center gap-2 flex-wrap">

                  <select
                    value={filter}
                    onChange={(
                      event
                    ) =>
                      setFilter(
                        event.target.value as
                          | "All"
                          | JobStatus
                      )
                    }
                    className="h-10 px-3 rounded-control border border-line bg-paper text-[12px] text-inkSoft outline-none"
                  >
                    <option value="All">
                      {t("allStatus")}
                    </option>

                    <option value="Active">
                      {t("activeStatus")}
                    </option>

                    <option value="Closed">
                      {t("inactiveStatus")}
                    </option>

                  </select>


                  <select
                    value={sort}
                    onChange={(
                      event
                    ) =>
                      setSort(
                        event.target.value as
                          | "Newest"
                          | "Name"
                          | "Threshold"
                      )
                    }
                    className="h-10 px-3 rounded-control border border-line bg-paper text-[12px] text-inkSoft outline-none"
                  >
                    <option value="Newest">
                      {t("sortNewest")}
                    </option>

                    <option value="Name">
                      {t("sortName")}
                    </option>

                    <option value="Threshold">
                      {t("sortScore")}
                    </option>

                  </select>

                </div>

              </div>


              {/* ERROR */}

              {error && (

                <div className="px-5 py-3 flex items-center justify-between bg-rejectedBg border-b border-line">

                  <p className="text-[12px] text-rejected">
                    {error}
                  </p>

                  <button
                    onClick={load}
                    className="text-[12px] font-semibold text-rejected hover:underline"
                  >
                    {t("tryAgain")}
                  </button>

                </div>

              )}


              <div className="overflow-x-auto">

                <table className="w-full min-w-[980px] text-start">

                  <thead>
                    <tr className="table-head-row">

                      <th>
                        {t("jobTitleLabel")}
                      </th>

                      <th>
                        {t("jobDescriptionLabel")}
                      </th>

                      <th>
                        {t("thresholdLabel")}
                      </th>

                      <th>
                        {t("status")}
                      </th>

                      <th>
                        Application
                      </th>

                      <th>
                        {t("actionsLabel")}
                      </th>

                    </tr>
                  </thead>


                  <tbody>

                    {loading ? (

                      Array.from(
                        {
                          length: 5,
                        }
                      ).map(
                        (_, index) => (

                          <tr
                            key={index}
                            className="border-b border-line"
                          >

                            <td className="px-5 py-4">
                              <div className="skeleton h-10 w-48" />
                            </td>

                            <td>
                              <div className="skeleton h-4 w-32" />
                            </td>

                            <td>
                              <div className="skeleton h-10 w-10 rounded-full" />
                            </td>

                            <td>
                              <div className="skeleton h-6 w-20" />
                            </td>

                            <td>
                              <div className="skeleton h-8 w-20" />
                            </td>

                          </tr>

                        )
                      )

                    ) : filteredJobs.length === 0 ? (

                      <tr>

                        <td colSpan={6}>

                          <div className="empty-state">

                            <div className="empty-state-icon">
                              <BriefcaseBusiness className="w-6 h-6" />
                            </div>

                            <p className="text-[14px] font-semibold text-ink">

                              {jobs.length === 0
                                ? t("noJobPostingsYet")
                                : t("noJobsFound")}

                            </p>

                            <p className="text-[12px] text-inkFaint mt-1">
                              {t("createOrChangeFilters")}
                            </p>

                            {jobs.length === 0 && canCreateJob && (
                              <button
                                type="button"
                                onClick={openNew}
                                className="btn-gradient mt-5"
                              >
                                <Plus className="w-4 h-4" />
                                {t("createJobBtn")}
                              </button>
                            )}

                          </div>

                        </td>

                      </tr>

                    ) : (

                      filteredJobs.map(
                        (job) => {

                          const title =
                            safeString(
                              job.jobTitle
                            ) ||
                            t("untitledJob");

                          const Icon =
                            getJobIcon(
                              title
                            );

                          const iconStyle =
                            getJobIconStyle(
                              title
                            );

                          const description =
                            safeString(
                              job.jobDescription
                            );

                          const threshold =
                            Math.max(
                              0,
                              Math.min(
                                100,
                                Number(
                                  job.threshold
                                ) || 0
                              )
                            );

                          const status =
                            normalizeStatus(
                              job.status
                            );

                          return (

                            <tr
                              key={String(
                                job.id
                              )}
                              className="table-row"
                            >

                              {/* JOB */}

                              <td>

                                <div className="flex items-center gap-3">

                                  <div
                                    className={`w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 ${iconStyle}`}
                                  >
                                    <Icon className="w-[18px] h-[18px]" />
                                  </div>

                                  <div>

                                    <div className="flex items-center gap-2">

                                      <p className="text-[13px] font-semibold text-ink">
                                        {title}
                                      </p>

                                      <span className="hidden lg:inline-flex px-2 py-0.5 rounded-md bg-brand/10 text-brand text-[9px] font-bold">
                                        {t("aiBadge")}
                                      </span>

                                    </div>

                                    <p className="text-[10.5px] text-inkFaint mt-1">
                                      {t("aiEvaluationCriteria")}
                                    </p>

                                  </div>

                                </div>

                              </td>


                              {/* DESCRIPTION */}

                              <td>

                                <div className="max-w-[280px]">

                                  <p className="text-[11px] text-inkSoft leading-5 line-clamp-2">

                                    {description ||
                                      t("noDescriptionDefined")}

                                  </p>

                                </div>

                              </td>


                              {/* THRESHOLD */}

                              <td>

                                <div className="relative w-11 h-11">

                                  <svg
                                    width="44"
                                    height="44"
                                    viewBox="0 0 44 44"
                                    className="-rotate-90"
                                  >

                                    <circle
                                      cx="22"
                                      cy="22"
                                      r="17"
                                      fill="none"
                                      strokeWidth="4"
                                      className="stroke-line"
                                    />

                                    <circle
                                      cx="22"
                                      cy="22"
                                      r="17"
                                      fill="none"
                                      strokeWidth="4"
                                      strokeLinecap="round"
                                      stroke="currentColor"
                                      className="text-brand"
                                      strokeDasharray="106.8"
                                      strokeDashoffset={
                                        106.8 -
                                        (
                                          threshold /
                                          100
                                        ) *
                                        106.8
                                      }
                                    />

                                  </svg>

                                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-ink">
                                    {threshold}%
                                  </span>

                                </div>

                              </td>


                              {/* STATUS */}

                              <td>

                                {status === "Active" ? (

                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-shortlisted bg-shortlistedBg border border-shortlisted/20">

                                    <span className="w-1.5 h-1.5 rounded-full bg-shortlisted" />

                                    {t("activeStatus")}

                                  </span>

                                ) : (

                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-inkFaint bg-paper border border-line">

                                    {t("inactiveStatus")}

                                  </span>

                                )}

                              </td>


                              {/* APPLICATION LINK */}

                              <td>

                                {job.applicationEnabled ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopyApplicationLink(
                                          job.id
                                        )
                                      }
                                      disabled={
                                        applicationActionId ===
                                        String(job.id)
                                      }
                                      title="Copy application link"
                                      className="w-8 h-8 rounded-[8px] border border-line flex items-center justify-center text-inkFaint hover:text-brand hover:border-brand/40 transition-all disabled:opacity-50"
                                    >
                                      {applicationActionId ===
                                      String(job.id) ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenApplicationLink(
                                          job.id
                                        )
                                      }
                                      disabled={
                                        applicationActionId ===
                                        String(job.id)
                                      }
                                      title="Open application page"
                                      className="w-8 h-8 rounded-[8px] border border-line flex items-center justify-center text-inkFaint hover:text-brand hover:border-brand/40 transition-all disabled:opacity-50"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold text-inkFaint bg-paper border border-line">
                                    Off
                                  </span>
                                )}

                              </td>


                              {/* ACTIONS */}

                              <td>

                                <div className="flex items-center gap-2">

                                  {canEditJob && (
                                    <button
                                      type="button"
                                      onClick={() => openEdit(job)}
                                      title="Edit job"
                                      className="w-8 h-8 rounded-[8px] border border-line flex items-center justify-center text-inkFaint hover:text-brand hover:border-brand/40 transition-all"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {canDeleteJob && (
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(job.id)}
                                      disabled={deletingId === job.id}
                                      title="Delete job"
                                      className="w-8 h-8 rounded-[8px] border border-line flex items-center justify-center text-inkFaint hover:text-rejected hover:border-rejected/40 transition-all disabled:opacity-50"
                                    >
                                      {deletingId === job.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}


                                  <button
                                    className="w-8 h-8 rounded-[8px] border border-line flex items-center justify-center text-inkFaint"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>

                                </div>

                              </td>

                            </tr>

                          );

                        }
                      )

                    )}

                  </tbody>

                </table>

              </div>

            </div>

          </div>


          {/* RIGHT SIDEBAR */}

          <aside className="space-y-4">

            {/* AI INSIGHTS */}

            <div className="card-soft p-5">

              <div className="flex items-center gap-2">

                <BrainCircuit className="w-4 h-4 text-brand" />

                <p className="text-[12px] font-semibold text-ink">
                  {t("aiJobInsights")}
                </p>

              </div>


              <div className="flex justify-center my-6">

                <div className="relative w-[145px] h-[145px]">

                  <svg
                    viewBox="0 0 120 120"
                    className="-rotate-90"
                  >

                    <circle
                      cx="60"
                      cy="60"
                      r="45"
                      fill="none"
                      strokeWidth="7"
                      className="stroke-line"
                    />

                    <circle
                      cx="60"
                      cy="60"
                      r="45"
                      fill="none"
                      strokeWidth="7"
                      strokeLinecap="round"
                      stroke="currentColor"
                      className="text-brand"
                      strokeDasharray="282.7"
                      strokeDashoffset={
                        282.7 -
                        (
                          Math.min(
                            100,
                            stats.averageThreshold
                          ) /
                          100
                        ) *
                        282.7
                      }
                    />

                  </svg>


                  <div className="absolute inset-0 flex flex-col items-center justify-center">

                    <span className="text-[27px] font-bold text-ink">
                      {stats.averageThreshold}%
                    </span>

                    <span className="text-[9px] text-inkFaint">
                      {t("overallMatchLabel")}
                    </span>

                  </div>

                </div>

              </div>


              <p className="text-[11px] leading-5 text-inkSoft">
                {t("jobCriteriaReadyDesc")}
              </p>


              <button className="btn-gradient w-full mt-5 text-[11px]">

                <Sparkles className="w-3.5 h-3.5" />

                {t("optimizeAiJobs")}

              </button>

            </div>


            {/* TOP JOB */}

            <div className="card-soft p-4">

              <div className="flex items-center gap-2 mb-4">

                <Trophy className="w-4 h-4 text-orange-500" />

                <p className="text-[12px] font-semibold text-ink">
                  {t("topPerformingJob")}
                </p>

              </div>


              {topJob ? (

                <>
                  <div className="flex items-center gap-3 mb-5">

                    <div className="w-9 h-9 rounded-[9px] bg-brand/10 text-brand flex items-center justify-center">
                      <BriefcaseBusiness className="w-4 h-4" />
                    </div>

                    <p className="text-[12px] font-semibold text-ink truncate">
                      {safeString(
                        topJob.jobTitle
                      ) ||
                        t("untitledJob")}
                    </p>

                  </div>


                  <div className="space-y-3">

                    <div className="flex items-center justify-between">

                      <span className="text-[10px] text-inkFaint">
                        {t("matchScoreLabel")}
                      </span>

                      <span className="text-[10px] font-bold text-shortlisted">
                        {Number(
                          topJob.threshold
                        ) ||
                          0}%
                      </span>

                    </div>


                    <div className="flex items-center justify-between">

                      <span className="text-[10px] text-inkFaint">
                        {t("status")}
                      </span>

                      <span className="text-[10px] font-semibold text-ink">
                        {normalizeStatus(
                          topJob.status
                        ) === "Active"
                          ? t("activeStatus")
                          : t("inactiveStatus")}
                      </span>

                    </div>

                  </div>


                  <button
                    onClick={() =>
                      openEdit(
                        topJob
                      )
                    }
                    className="btn-gradient w-full mt-5 text-[11px]"
                  >
                    {t("viewDetails")}
                  </button>

                </>

              ) : (

                <p className="text-[11px] text-inkFaint">
                  {t("noJobsAvailableYet")}
                </p>

              )}

            </div>


            {/* STATUS */}

            <div className="card-soft p-4">

              <div className="flex items-center gap-2 mb-5">

                <BarChart3 className="w-4 h-4 text-brand" />

                <p className="text-[12px] font-semibold text-ink">
                  {t("jobStatusOverview")}
                </p>

              </div>


              <div className="space-y-3 text-[11px]">

                <div className="flex items-center justify-between">

                  <span className="flex items-center gap-2 text-inkSoft">

                    <span className="w-2 h-2 rounded-full bg-shortlisted" />

                    {t("activeStatus")}

                  </span>

                  <strong>
                    {stats.active}
                  </strong>

                </div>


                <div className="flex items-center justify-between">

                  <span className="flex items-center gap-2 text-inkSoft">

                    <span className="w-2 h-2 rounded-full bg-orange-500" />

                    {t("inactiveStatus")}

                  </span>

                  <strong>
                    {stats.closed}
                  </strong>

                </div>

              </div>

            </div>

          </aside>

        </div>

      </div>
      )}


      {/* CREATE / EDIT MODAL */}

      {showForm && (form.id ? canEditJob : canCreateJob) && (

        <div
          dir={direction}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{
            background:
              "rgba(15, 23, 42, 0.60)",
          }}
          onMouseDown={(
            event
          ) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeForm();
            }
          }}
        >

          <div className="w-full max-w-[620px] card-soft shadow-softHover overflow-hidden">

            <div className="flex items-start justify-between px-6 py-5 border-b border-line">

              <div className="flex items-center gap-3">

                <div className="w-10 h-10 rounded-[12px] icon-gradient flex items-center justify-center">
                  <BriefcaseBusiness className="w-5 h-5 text-white" />
                </div>

                <div>

                  <h2 className="text-[16px] font-bold text-ink">

                    {form.id
                      ? t("editJobTitle")
                      : t("createNewJobTitle")}

                  </h2>

                  <p className="text-[12px] text-inkFaint mt-0.5">
                    {t("configureAiEvaluates")}
                  </p>

                </div>

              </div>


              <button
                onClick={closeForm}
                disabled={saving}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-inkFaint hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>

            </div>


            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">

              {/* TITLE */}

              <div>

                <label className="form-label">
                  {t("jobTitleLabel")}
                </label>

                <input
                  value={form.jobTitle}
                  onChange={(
                    event
                  ) =>
                    setForm({
                      ...form,
                      jobTitle:
                        event.target.value,
                    })
                  }
                  placeholder={t("jobTitlePlaceholder")}
                  className="input-field"
                  autoFocus
                />

              </div>


              {/* DESCRIPTION */}

              <div>

                <label className="form-label">
                  {t("jobDescriptionLabel")}
                </label>

                <textarea
                  value={
                    form.jobDescription
                  }
                  onChange={(
                    event
                  ) =>
                    setForm({
                      ...form,
                      jobDescription:
                        event.target.value,
                    })
                  }
                  placeholder={t("jobDescriptionPlaceholder")}
                  rows={5}
                  className="input-field resize-none"
                />

              </div>


              {/* THRESHOLD */}

              <div className="rounded-[14px] border border-line bg-paper p-5">

                <div className="flex items-center justify-between mb-4">

                  <div>

                    <p className="text-[13px] font-semibold text-ink">
                      {t("aiMatchThreshold")}
                    </p>

                    <p className="text-[11px] text-inkFaint">
                      {t("minScoreRequired")}
                    </p>

                  </div>


                  <div className="w-12 h-10 rounded-[10px] bg-brand/10 text-brand font-bold flex items-center justify-center">
                    {form.threshold}%
                  </div>

                </div>


                <input
                  type="range"
                  min={0}
                  max={100}
                  value={
                    form.threshold
                  }
                  onChange={(
                    event
                  ) =>
                    setForm({
                      ...form,
                      threshold:
                        Number(
                          event.target.value
                        ),
                    })
                  }
                  className="w-full accent-brand"
                />

              </div>


              {/* APPLICATION LINK */}

              <div className="rounded-[14px] border border-line bg-paper p-5">

                <div className="flex items-center justify-between gap-4">

                  <div>
                    <p className="text-[13px] font-semibold text-ink">
                      Public Application Link
                    </p>

                    <p className="text-[11px] text-inkFaint mt-1 leading-5">
                      Let candidates apply directly to this job through a public application page.
                    </p>

                    <p className="text-[10px] text-inkFaint mt-2">
                      The workspace must have Application Links enabled. Closed jobs will not accept new applications.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={
                      form.applicationEnabled
                    }
                    onClick={() =>
                      setForm({
                        ...form,
                        applicationEnabled:
                          !form.applicationEnabled,
                      })
                    }
                    disabled={saving}
                    className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${
                      form.applicationEnabled
                        ? "bg-brand"
                        : "bg-line"
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                        form.applicationEnabled
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>

                </div>

                {form.applicationEnabled && (
                  <div className="mt-4 rounded-[10px] border border-brand/20 bg-brand/5 px-3 py-2.5">
                    <p className="text-[10.5px] text-brand leading-5">
                      The public link will use this job&apos;s permanent slug and your company&apos;s public slug.
                    </p>
                  </div>
                )}

              </div>


              {/* STATUS */}

              <div>

                <label className="form-label">
                  {t("jobStatusLabel")}
                </label>

                <div className="grid grid-cols-2 gap-3">

                  {(
                    [
                      "Active",
                      "Closed",
                    ] as const
                  ).map(
                    (status) => (

                      <button
                        key={status}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            status,
                          })
                        }
                        className={`p-3 rounded-[10px] border text-start ${
                          form.status ===
                          status
                            ? "border-brand bg-brand/5"
                            : "border-line bg-paperCard"
                        }`}
                      >

                        <p className="text-[12px] font-semibold text-ink">
                          {status === "Active"
                            ? t("activeStatus")
                            : t("inactiveStatus")}
                        </p>

                        <p className="text-[10px] text-inkFaint mt-1">

                          {status ===
                          "Active"
                            ? t("aiCanEvaluate")
                            : t("stopNewEvaluations")}

                        </p>

                      </button>

                    )
                  )}

                </div>

              </div>

            </div>


            {/* MODAL FOOTER */}

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-line">

              <button
                onClick={closeForm}
                disabled={saving}
                className="btn-secondary"
              >
                {t("cancel")}
              </button>


              <button
                onClick={handleSave}
                disabled={
                  saving ||
                  !form.jobTitle.trim() ||
                  !form.jobDescription.trim()
                }
                className="btn-gradient min-w-[140px]"
              >

                {saving ? (

                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t("saving")}
                  </>

                ) : form.id ? (

                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    {t("saveChanges")}
                  </>

                ) : (

                  <>
                    <Plus className="w-4 h-4" />
                    {t("createJobBtn")}
                  </>

                )}

              </button>

            </div>

          </div>

        </div>

      )}

    </>
  );
}