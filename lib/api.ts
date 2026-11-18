
import { createClient } from "@/lib/supabase/client";
import {
  slugify,
  createFallbackSlug,
} from "@/lib/slug";

import {
  hasPermission,
  type Permission,
} from "@/lib/permissions";
/* =========================================================
   SUPABASE CLIENT
   ========================================================= */

const supabase = createClient();

/* =========================================================
   N8N API
   ========================================================= */

const N8N_BASE_URL = (
  process.env.NEXT_PUBLIC_N8N_WEBHOOK_BASE_URL ?? ""
)
  .trim()
  .replace(/\/+$/, "");

function getN8nBaseUrl(): string {
  if (!N8N_BASE_URL) {
    throw new Error(
      "N8N webhook base URL is not configured."
    );
  }

  return N8N_BASE_URL;
}
/* =========================================================
   TYPES
   ========================================================= */

export type Candidate = {
  id: string;
  name: string;
  email: string;
  skills: string;
  matchPercentage: number;
  decision: string;

  cvLink?: string;
  cv_url?: string;

  date?: string;
  createdDate?: string;

  accepted?: boolean;

  matched_skills?: string | string[];
  missing_skills?: string | string[];

  experience_match?: number | string;
  qualification_match?: number | string;

  score_explanation?: string;

  skills_breakdown?:
    | string
    | Record<string, number | string>
    | Array<{
        skill?: string;
        name?: string;
        score?: number | string;
        matched?: boolean;
      }>;

  job_id?: string;
  job_title?: string;

  cv_file_id?: string;
  cv_hash?: string;
};

export type Job = {
  id: string;
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string;
  threshold: number;
  status: "Active" | "Closed";
  createdDate?: string;
  slug?: string;
  applicationEnabled?: boolean;
};

export type JobCriteria = {
  jobTitle: string;
  requiredSkills: string;
  threshold: number;
};

export type IntakeEmailMode = "SYSTEM" | "CONNECTED";

export type OrganizationIntakeSettings = {
  id?: string;
  organization_id?: string;
  email_enabled: boolean;
  email_mode: IntakeEmailMode;
  application_link_enabled: boolean;
  manual_upload_enabled: boolean;
  created_at?: string;
  updated_at?: string;
};

export type OrganizationEmailConnection = {
  id: string;
  organization_id: string;
  provider: "GMAIL" | "MICROSOFT_365" | "OTHER";
  email: string;
  status: "PENDING" | "CONNECTED" | "DISCONNECTED" | "ERROR";
  provider_account_id?: string | null;
  display_name?: string | null;
  scopes?: string[] | null;
  connected_at?: string | null;
  last_synced_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type Notification = {
  id: string;
  type: string;
  message: string;
  date: string;
  read: boolean;
};

export type CompanyInfo = {
  id?: string;
  companyName: string;
  contactEmail: string;
  notificationEmail: string;
  industry?: string;
  employees?: number | string;
  subscriptionPlan?: string;
  logoUrl?: string;
  timezone?: string;
  language?: string;
  slug?: string;
  createdDate?: string;
};

export type ServiceStatus = {
  name: string;
  status: "online" | "offline" | "unmonitored";
  latencyMs?: number;
};

export type ProvisionResult = {
  success: boolean;
  apiKey?: string;
  spreadsheetId?: string;
};

/* =========================================================
   AUTH
   ========================================================= */

async function requireUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw new Error(error.message);
  }

  if (!user) {
    throw new Error("You must be signed in.");
  }

  return user;
}

async function getMembership() {
  const user = await requireUser();

  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("No active organization found.");
  }

  return {
    user,
    membership: data,
  };
}

function assertRole(role: unknown, allowedRoles: string[]) {
  const normalizedRole = String(role ?? "").trim().toUpperCase();

  if (!allowedRoles.includes(normalizedRole)) {
    throw new Error("You do not have permission to perform this action.");
  }
}
async function requirePermission(permission: Permission) {
  const { user, membership } = await getMembership();

  if (!hasPermission(String(membership.role), permission)) {
    throw new Error(
      "You do not have permission to perform this action."
    );
  }

  return { user, membership };
}

/* =========================================================
   N8N AUTH TOKEN
   ========================================================= */

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw new Error(error.message);
  }

  if (!session?.access_token) {
    throw new Error("You must be signed in.");
  }

  return session.access_token;
}

/* =========================================================
   N8N REQUEST HELPER
   ========================================================= */

async function n8nRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAccessToken();

  const response = await fetch(
    `${getN8nBaseUrl()}${path}`,
    {
      ...options,

      headers: {
        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

        ...(options.headers || {}),
      },
    }
  );

  const text = await response.text();

  let data: any = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data?.message
        ? data.message
        : typeof data === "object" &&
          data?.error
        ? data.error
        : `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return data as T;
}

/* =========================================================
   HELPERS
   ========================================================= */

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function parseNumber(value: unknown): number {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return 0;
  }

  const n = Number(
    String(value)
      .replace("%", "")
      .trim()
  );

  return Number.isFinite(n) ? n : 0;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String);
  }

  if (
    typeof value === "string" &&
    value.trim()
  ) {
    try {
      const parsed = JSON.parse(value);

      if (Array.isArray(parsed)) {
        return parsed.map(String);
      }
    } catch {
      // Not JSON.
    }

    return value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  }

  return [];
}

function skillsToString(value: unknown): string {
  return toStringArray(value).join(", ");
}

function normalizeDecision(
  value: unknown
): string {
  const valueString = String(
    value ?? ""
  ).trim();

  if (
    valueString === "Shortlisted" ||
    valueString === "Rejected" ||
    valueString === "Needs Requirement"
  ) {
    return valueString;
  }

  return (
    valueString ||
    "Needs Requirement"
  );
}

/* =========================================================
   NORMALIZE JOB
   ========================================================= */

function normalizeJob(row: any): Job {
  return {
    id: String(row.id ?? ""),

    jobTitle: String(
      row.job_title ??
        row.jobTitle ??
        row.title ??
        ""
    ),

    jobDescription: String(
      row.job_description ??
        row.jobDescription ??
        row.description ??
        ""
    ),

    requiredSkills: String(
      row.required_skills ??
        row.requiredSkills ??
        ""
    ),

    threshold: parseNumber(
      row.minimum_match_score ??
        row.minimum_match ??
        row.threshold
    ),

    status:
      String(
        row.status ??
          "OPEN"
      ).toUpperCase() === "CLOSED"
        ? "Closed"
        : "Active",

    createdDate: row.created_at
      ? String(row.created_at)
      : row.createdDate
      ? String(row.createdDate)
      : undefined,

    slug: row.slug
      ? String(row.slug)
      : undefined,

    applicationEnabled:
      row.application_enabled === true ||
      String(
        row.application_enabled ?? ""
      ).toUpperCase() === "TRUE",
  };
}

/* =========================================================
   NORMALIZE CANDIDATE
   ========================================================= */

function normalizeCandidate(
  row: any
): Candidate {
  const applications =
    Array.isArray(
      row.applications
    )
      ? row.applications
      : [];

  const application =
    applications[0] ?? {};

  const job =
    application.jobs ?? {};

  const cvFile =
    application.cv_files ?? {};

  const analyses =
    Array.isArray(
      application.ai_analyses
    )
      ? application.ai_analyses
      : [];

  const analysis =
    analyses[0] ?? {};

  const matchedSkills =
    analysis.matched_skills ??
    row.matched_skills ??
    [];

  return {
    id: String(
      row.id ??
        row.candidate_id ??
        ""
    ),

    name: String(
      row.full_name ??
        row.name ??
        ""
    ),

    email: String(
      row.email ?? ""
    ),

    skills: skillsToString(
      matchedSkills
    ),

    matchPercentage: parseNumber(
      analysis.matching_percentage ??
        application.match_score ??
        row.matching_percentage ??
        row.matchPercentage
    ),

    decision: normalizeDecision(
      analysis.decision ??
        row.decision
    ),

    cvLink:
      cvFile.id
        ? `/api/cv/${cvFile.id}`
        : row.cv_url
        ? String(row.cv_url)
        : undefined,

    cv_url:
      cvFile.id
        ? `/api/cv/${cvFile.id}`
        : row.cv_url
        ? String(row.cv_url)
        : undefined,

    cv_file_id:
      cvFile.id
        ? String(cvFile.id)
        : row.cv_file_id
        ? String(row.cv_file_id)
        : undefined,

    cv_hash:
      cvFile.sha256_hash
        ? String(cvFile.sha256_hash)
        : row.cv_hash
        ? String(row.cv_hash)
        : undefined,

    date:
      application.created_at
        ? String(
            application.created_at
          )
        : row.created_at
        ? String(row.created_at)
        : row.date
        ? String(row.date)
        : undefined,

    createdDate:
      application.created_at
        ? String(
            application.created_at
          )
        : row.created_at
        ? String(row.created_at)
        : row.createdDate
        ? String(row.createdDate)
        : undefined,

    accepted:
      row.accepted === true ||
      String(row.accepted ?? "").toUpperCase() === "TRUE" ||
      String(row.accepted ?? "").toUpperCase() === "ACCEPTED" ||
      String(application.status ?? "").toUpperCase() === "ACCEPTED",

    matched_skills:
      analysis.matched_skills ??
      row.matched_skills ??
      undefined,

    missing_skills:
      analysis.missing_skills ??
      row.missing_skills ??
      undefined,

    experience_match:
      analysis.experience_match ??
      row.experience_match ??
      undefined,

    qualification_match:
      analysis.qualification_match ??
      row.qualification_match ??
      undefined,

    score_explanation:
      analysis.score_explanation ??
      row.score_explanation ??
      undefined,

    skills_breakdown:
      analysis.skills_breakdown ??
      row.skills_breakdown ??
      undefined,

    job_id:
      job.id
        ? String(job.id)
        : row.job_id
        ? String(row.job_id)
        : undefined,

    job_title:
      job.job_title
        ? String(job.job_title)
        : row.job_title
        ? String(row.job_title)
        : undefined,
  };
}

/* =========================================================
   CANDIDATES
   ========================================================= */

export async function getCandidates(): Promise<
  Candidate[]
> {
  await requirePermission("candidates:view");
  const response =
    await n8nRequest<any>(
      "/candidates",
      {
        method: "GET",
      }
    );

  const rows =
    Array.isArray(response)
      ? response
      : response?.data ??
        response?.candidates ??
        response?.results ??
        [];

  const seen =
    new Set<string>();

  return rows
    .map(normalizeCandidate)
    .filter(
      (
        candidate: Candidate
      ) => {
        if (
          seen.has(candidate.id)
        ) {
          return false;
        }

        seen.add(candidate.id);

        return true;
      }
    );
}

/* =========================================================
   ACCEPT CANDIDATE
   ========================================================= */

/* =========================================================
   ACCEPT CANDIDATE
   ========================================================= */


export async function acceptCandidate(
  id: string,
  _email?: string
): Promise<{ success: boolean }> {
  await requirePermission("candidates:accept");

  if (!isUuid(id)) {
    throw new Error("Invalid candidate ID.");
  }

  const response = await n8nRequest<any>("/accept", {
    method: "POST",
    body: JSON.stringify({ id }),
  });

  if (response?.success !== true) {
    throw new Error(
      response?.error ||
        response?.message ||
        "Failed to accept candidate."
    );
  }

  try {
    await createAuditLog(
      "ACCEPT_CANDIDATE",
      "candidate",
      id,
      { accepted: true }
    );
  } catch (auditError) {
    console.error("Audit log error:", auditError);
  }

  return { success: true };
}

/* =========================================================
   REJECT CANDIDATE
   ========================================================= */

export async function rejectCandidate(
  id: string
): Promise<{ success: boolean }> {
  await requirePermission("candidates:reject");

  if (!isUuid(id)) {
    throw new Error("Invalid candidate ID.");
  }

  const response = await n8nRequest<any>("/reject", {
    method: "POST",
    body: JSON.stringify({ id }),
  });

  if (response?.success !== true) {
    throw new Error(
      response?.error ||
        response?.message ||
        "Failed to reject candidate."
    );
  }

  try {
    await createAuditLog(
      "REJECT_CANDIDATE",
      "candidate",
      id,
      { accepted: false, decision: "Rejected" }
    );
  } catch (auditError) {
    console.error("Audit log error:", auditError);
  }

  return { success: true };
}

export async function createAuditLog(
  action: string,
  entityType: string,
  entityId: string | null,
  metadata?: Record<string, unknown>
): Promise<{ success: boolean }> {
  const { user, membership } = await getMembership();

  const { error } = await supabase
    .from("audit_logs")
    .insert({
      organization_id: membership.organization_id,
      user_id: user.id,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata: metadata ?? {},
    });

  if (error) {
    console.error("createAuditLog error:", error);
    throw new Error(error.message);
  }

  return { success: true };
}
/* =========================================================
   USAGE TRACKING
   ========================================================= */

export async function recordUsageEvent(
  eventType: string,
  quantity: number = 1
): Promise<{ success: boolean }> {
  const { membership } = await getMembership();

  const normalizedEventType = String(eventType ?? "").trim();

  if (!normalizedEventType) {
    throw new Error("Usage event type is required.");
  }

  if (
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    throw new Error("Usage quantity must be a positive integer.");
  }

  const { error } = await supabase
    .from("usage_events")
    .insert({
      organization_id: membership.organization_id,
      event_type: normalizedEventType,
      quantity,
    });

  if (error) {
    console.error("recordUsageEvent error:", error);
    throw new Error(error.message);
  }

  return {
    success: true,
  };
}

/* =========================================================
   JOBS
   ========================================================= */

export async function getJobs(): Promise<Job[]> {
  await requirePermission("jobs:view");

  const response = await n8nRequest<any>("/jobs", {
    method: "GET",
  });

  const rows = Array.isArray(response)
    ? response
    : response?.data ?? response?.jobs ?? response?.results ?? [];

  return rows.map(normalizeJob);
}


export async function saveJob(
  payload: Omit<Job, "createdDate">
): Promise<{
  success: boolean;
  jobId?: string;
  slug?: string;
  applicationEnabled?: boolean;
}> {
  const isUpdate = isUuid(payload.id);

  const { membership } = await requirePermission(
    isUpdate ? "jobs:update" : "jobs:create"
  );

  const jobTitle = String(payload.jobTitle ?? "").trim();

  const jobDescription = String(
    payload.jobDescription ?? payload.requiredSkills ?? ""
  ).trim();

  const minimumMatchScore = Math.max(
    0,
    Math.min(100, Number(payload.threshold) || 0)
  );

  if (!jobTitle) {
    throw new Error("Job title is required.");
  }

  if (!jobDescription) {
    throw new Error("Job description is required.");
  }

  let existingJob: {
    id: string;
    slug: string | null;
    application_enabled: boolean;
  } | null = null;

  if (isUpdate) {
    const { data, error } = await supabase
      .from("jobs")
      .select("id, slug, application_enabled")
      .eq("id", payload.id)
      .eq("organization_id", membership.organization_id)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!data) {
      throw new Error("Job was not found in your organization.");
    }

    existingJob = data;
  }

  let jobSlug = String(
    payload.slug ?? existingJob?.slug ?? ""
  ).trim();

  if (!jobSlug) {
    jobSlug = slugify(jobTitle);

    if (!jobSlug) {
      jobSlug = createFallbackSlug("job");
    }

    const { data: slugOwner, error } = await supabase
      .from("jobs")
      .select("id")
      .eq("organization_id", membership.organization_id)
      .eq("slug", jobSlug)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (slugOwner && slugOwner.id !== payload.id) {
      jobSlug = createFallbackSlug(jobSlug);
    }
  }

  const applicationEnabled =
    typeof payload.applicationEnabled === "boolean"
      ? payload.applicationEnabled
      : existingJob?.application_enabled ?? false;

  if (applicationEnabled) {
    const { data: intakeSettings, error } = await supabase
      .from("organization_intake_settings")
      .select("application_link_enabled")
      .eq("organization_id", membership.organization_id)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!intakeSettings?.application_link_enabled) {
      throw new Error(
        "Enable Application Links in workspace settings before enabling this job's public application page."
      );
    }
  }

  const jobData = {
    organization_id: membership.organization_id,
    job_title: jobTitle,
    job_description: jobDescription,
    minimum_match_score: minimumMatchScore,
    status: payload.status === "Closed" ? "CLOSED" : "OPEN",
    slug: jobSlug,
    application_enabled: applicationEnabled,
  };

  let savedJobId: string;

  if (isUpdate) {
    const { data, error } = await supabase
      .from("jobs")
      .update(jobData)
      .eq("id", payload.id)
      .eq("organization_id", membership.organization_id)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!data) {
      throw new Error(
        "Job update failed. Check your organization membership and RLS policies."
      );
    }

    savedJobId = data.id;
  } else {
    const { data, error } = await supabase
      .from("jobs")
      .insert(jobData)
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    savedJobId = data.id;

    try {
      await createAuditLog(
        "CREATE_JOB",
        "job",
        savedJobId,
        {
          job_title: jobTitle,
          minimum_match_score: minimumMatchScore,
          status: jobData.status,
          slug: jobSlug,
          application_enabled: applicationEnabled,
        }
      );
    } catch (auditError) {
      console.error("Audit log error:", auditError);
    }
  }

  return {
    success: true,
    jobId: savedJobId,
    slug: jobSlug,
    applicationEnabled,
  };
}

/* =========================================================
   DELETE JOB
   ========================================================= */

export async function deleteJob(
  id: string
): Promise<{ success: boolean }> {
  await requirePermission("jobs:delete");

  if (!id) {
    throw new Error("Job ID is required.");
  }

  const response = await n8nRequest<any>("/delete-job", {
    method: "POST",
    body: JSON.stringify({ id }),
  });

  const success = response?.success !== false;

  if (success) {
    try {
      await createAuditLog(
        "DELETE_JOB",
        "job",
        isUuid(id) ? id : null,
        { job_id: id }
      );
    } catch (auditError) {
      console.error("Audit log error:", auditError);
    }
  }

  return { success };
}
  

/* =========================================================
   NOTIFICATIONS
   ========================================================= */

export async function getNotifications(): Promise<
  Notification[]
> {
  const response =
    await n8nRequest<any>(
      "/notifications",
      {
        method: "GET",
      }
    );

  const rows =
    Array.isArray(response)
      ? response
      : response?.data ??
        response?.notifications ??
        response?.results ??
        [];

  return rows.map(
    (row: any) => ({
      id: String(
        row.id ?? ""
      ),

      type: String(
        row.type ?? ""
      ),

      message: String(
        row.message ?? ""
      ),

      date: String(
        row.date ??
          row.created_at ??
          ""
      ),

      read: Boolean(
        row.read
      ),
    })
  );
}

/* =========================================================
   MARK NOTIFICATION READ
   ========================================================= */

export async function markNotificationRead(
  id: string
): Promise<{
  success: boolean;
}> {
  if (!id) {
    throw new Error(
      "Notification ID is required."
    );
  }

  const response =
    await n8nRequest<any>(
      "/notifications",
      {
        method: "PATCH",

        body: JSON.stringify({
          id,
        }),
      }
    );

  return {
    success:
      response?.success !==
      false,
  };
}

/* =========================================================
   COMPANY SETTINGS
   ========================================================= */

function unwrapN8nObject(value: any): any {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

async function getCompanyLogoDisplayUrl(value: unknown): Promise<string> {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;

  const { data, error } = await supabase.storage
    .from("company-logos")
    .createSignedUrl(raw, 60 * 60);

  if (error || !data?.signedUrl) {
    console.warn("Company logo signed URL could not be created:", error);
    return "";
  }

  return data.signedUrl;
}

export async function getCompanyInfo(): Promise<CompanyInfo> {
  const response = await n8nRequest<any>("/company", { method: "GET" });
  const company = unwrapN8nObject(response?.company ?? response?.data ?? response);
  const row = Array.isArray(company) ? company[0] : company;

  if (!row) {
    throw new Error("Company information was not found.");
  }

  return {
    id: row.id ? String(row.id) : undefined,
    companyName: String(row.name ?? row.company_name ?? ""),
    contactEmail: String(row.company_email ?? row.contact_email ?? ""),
    notificationEmail: String(row.hr_email ?? row.notification_email ?? ""),
    logoUrl: await getCompanyLogoDisplayUrl(row.logo_url),
    timezone: row.timezone ? String(row.timezone) : "UTC",
    language: row.language ? String(row.language) : "en",
    slug: row.slug ? String(row.slug) : undefined,
    createdDate: row.created_at ? String(row.created_at) : undefined,
  };
}

export async function saveCompanyInfo(
  payload: CompanyInfo
): Promise<{ success: boolean; company?: CompanyInfo }> {
  if (!payload.companyName.trim()) {
    throw new Error("Company name is required.");
  }

  const response = await n8nRequest<any>("/company", {
    method: "PATCH",
    body: JSON.stringify({
      name: payload.companyName.trim(),
      company_email: payload.contactEmail.trim(),
      hr_email: payload.notificationEmail.trim(),
      timezone: payload.timezone || "UTC",
      language: payload.language || "en",
    }),
  });

  return {
    success: response?.success !== false,
    company: unwrapN8nObject(response?.company),
  };
}

export async function uploadCompanyLogo(
  file: File
): Promise<{ success: boolean; logo_url?: string }> {
  if (!file) throw new Error("Please select a logo file.");

  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Invalid logo type. Please use JPEG, PNG, or WEBP.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Logo file is larger than 5 MB.");
  }

  const token = await getAccessToken();
  const formData = new FormData();
  formData.append("logo", file);

  const response = await fetch(`${getN8nBaseUrl()}/company/logo`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message =
      typeof data === "object" && data?.message
        ? data.message
        : typeof data === "object" && data?.error
        ? data.error
        : `Logo upload failed with status ${response.status}`;
    throw new Error(message);
  }

  const logoPath = String(data?.logo_url ?? data?.company?.logo_url ?? "").trim();
  return {
    success: data?.success !== false,
    logo_url: logoPath || undefined,
  };
}

export async function exportCompanyData(): Promise<void> {
  await requirePermission("backups:manage");
  const response = await n8nRequest<any>("/company/export", { method: "GET" });
  const exportData = response?.export ?? response?.data ?? response;
  
  if (exportData == null) {
    throw new Error("The company export returned no data.");
  }

  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: "application/json",
  });

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `company-data-export-${new Date().toISOString().split("T")[0]}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function deleteAccount(): Promise<{ success: boolean }> {
  const { membership } = await getMembership();

  assertRole(membership.role, ["OWNER"]);
  const response = await n8nRequest<any>("/company", { method: "DELETE" });

  if (response?.success === false) {
    throw new Error(response?.message || "Failed to delete company account.");
  }

  await supabase.auth.signOut();
  return { success: true };
}

/* =========================================================
   COMPANY BACKUPS
   ========================================================= */

export type CompanyBackup = {
  id: string;
  organization_id: string;
  created_by?: string | null;
  backup_type?: string | null;
  status?: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_size_bytes?: number | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  completed_at?: string | null;
  updated_at?: string | null;
};

export async function getCompanyBackups(): Promise<CompanyBackup[]> {
  const response = await n8nRequest<any>("/company/backups", { method: "GET" });
  const rows = Array.isArray(response)
    ? response
    : response?.backups ?? response?.data ?? response?.results ?? [];

  return rows.map((row: any) => ({
    id: String(row.id),
    organization_id: String(row.organization_id),
    created_by: row.created_by ?? null,
    backup_type: row.backup_type ?? null,
    status: row.status ?? null,
    file_path: row.file_path ?? null,
    file_name: row.file_name ?? null,
    file_size_bytes: row.file_size_bytes ?? null,
    metadata: row.metadata ?? null,
    created_at: row.created_at ?? null,
    completed_at: row.completed_at ?? null,
    updated_at: row.updated_at ?? null,
  }));
}

export async function createCompanyBackup(
  backupType: "manual" | "automatic" = "manual"
): Promise<{ success: boolean; backup?: CompanyBackup }> {
  const response = await n8nRequest<any>("/company/backups", {
    method: "POST",
    body: JSON.stringify({ backup_type: backupType }),
  });

  return {
    success: response?.success !== false,
    backup: response?.backup,
  };
}

/* =========================================================
   COMPANY PREFERENCES
   ========================================================= */

export type CompanyPreferences = {
  id?: string;
  organization_id?: string;
  email_notifications: boolean;
  candidate_notifications: boolean;
  job_notifications: boolean;
  processing_notifications: boolean;
  marketing_emails: boolean;
  created_at?: string;
  updated_at?: string;
};

const defaultCompanyPreferences: CompanyPreferences = {
  email_notifications: true,
  candidate_notifications: true,
  job_notifications: true,
  processing_notifications: true,
  marketing_emails: false,
};

export async function getCompanyPreferences(): Promise<CompanyPreferences> {
  const response = await n8nRequest<any>("/company/preferences", { method: "GET" });
  const row = response?.preferences ?? response?.data ?? null;

  if (!row) return { ...defaultCompanyPreferences };

  return {
    id: row.id,
    organization_id: row.organization_id,
    email_notifications: Boolean(row.email_notifications),
    candidate_notifications: Boolean(row.candidate_notifications),
    job_notifications: Boolean(row.job_notifications),
    processing_notifications: Boolean(row.processing_notifications),
    marketing_emails: Boolean(row.marketing_emails),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function updateCompanyPreferences(
  preferences: Partial<CompanyPreferences>
): Promise<{ success: boolean; preferences?: CompanyPreferences }> {
  const response = await n8nRequest<any>("/company/preferences", {
    method: "PATCH",
    body: JSON.stringify({
      email_notifications: preferences.email_notifications,
      candidate_notifications: preferences.candidate_notifications,
      job_notifications: preferences.job_notifications,
      processing_notifications: preferences.processing_notifications,
      marketing_emails: preferences.marketing_emails,
    }),
  });

  return {
    success: response?.success !== false,
    preferences: unwrapN8nObject(response?.preferences),
  };
}

/* =========================================================
   ONBOARDING
   ========================================================= */

export async function submitOnboarding(
  payload: Record<string, unknown>
): Promise<{
  success: boolean;
  organizationId?: string;
  organizationSlug?: string;
}> {
  const user = await requireUser();

  const companyName = String(
    payload.companyName ??
      payload.company_name ??
      ""
  ).trim();

  const companyEmail = String(
    payload.companyEmail ??
      payload.company_email ??
      ""
  ).trim();

  const hrEmail = String(
    payload.hrEmail ??
      payload.hr_email ??
      ""
  ).trim();

  const logoUrl = String(
    payload.logoUrl ??
      payload.logo_url ??
      ""
  ).trim();

  const timezone = String(
    payload.timezone ??
      "UTC"
  ).trim();

  const language = String(
    payload.language ??
      "en"
  ).trim();

  if (!companyName) {
    throw new Error("Company name is required.");
  }

  /*
   * Intake settings are optional in the current onboarding UI.
   * When omitted, new organizations receive safe defaults:
   * Email OFF, Application Link OFF, Manual Upload ON.
   */
  const hasIntakePayload = [
    "emailEnabled",
    "email_enabled",
    "emailMode",
    "email_mode",
    "applicationLinkEnabled",
    "application_link_enabled",
    "manualUploadEnabled",
    "manual_upload_enabled",
  ].some((key) =>
    Object.prototype.hasOwnProperty.call(
      payload,
      key
    )
  );

  const emailEnabled =
    payload.emailEnabled === true ||
    payload.email_enabled === true;

  const rawEmailMode = String(
    payload.emailMode ??
      payload.email_mode ??
      "SYSTEM"
  ).trim().toUpperCase();

  if (
    rawEmailMode !== "SYSTEM" &&
    rawEmailMode !== "CONNECTED"
  ) {
    throw new Error(
      "Invalid email intake mode."
    );
  }

  const applicationLinkEnabled =
    payload.applicationLinkEnabled === true ||
    payload.application_link_enabled === true;

  const manualUploadEnabled =
    payload.manualUploadEnabled !== false &&
    payload.manual_upload_enabled !== false;

  /*
   * Check whether the user already belongs
   * to an active organization.
   */
  const {
    data: existingMembership,
    error: membershipError,
  } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (membershipError) {
    throw new Error(membershipError.message);
  }

  /*
   * Existing organization.
   */
  if (existingMembership) {
    if (existingMembership.role !== "OWNER") {
      throw new Error(
        "You do not have permission to update this organization."
      );
    }

    const {
      data: existingOrganization,
      error: organizationFetchError,
    } = await supabase
      .from("organizations")
      .select("id, slug")
      .eq("id", existingMembership.organization_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (organizationFetchError) {
      throw new Error(
        organizationFetchError.message
      );
    }

    if (!existingOrganization) {
      throw new Error(
        "Organization not found."
      );
    }

    let organizationSlug =
      existingOrganization.slug
        ? String(existingOrganization.slug)
        : slugify(companyName);

    if (!organizationSlug) {
      organizationSlug =
        createFallbackSlug("company");
    }

    if (!existingOrganization.slug) {
      const {
        data: slugOwner,
        error: slugCheckError,
      } = await supabase
        .from("organizations")
        .select("id")
        .eq("slug", organizationSlug)
        .neq(
          "id",
          existingMembership.organization_id
        )
        .maybeSingle();

      if (slugCheckError) {
        throw new Error(
          slugCheckError.message
        );
      }

      if (slugOwner) {
        organizationSlug =
          createFallbackSlug("company");
      }
    }

    const updateData: Record<
      string,
      unknown
    > = {
      name: companyName,
      company_email:
        companyEmail || null,
      hr_email:
        hrEmail ||
        user.email ||
        null,
      logo_url:
        logoUrl || null,
      timezone,
      language,
    };

    if (!existingOrganization.slug) {
      updateData.slug = organizationSlug;
    }

    const { error } = await supabase
      .from("organizations")
      .update(updateData)
      .eq(
        "id",
        existingMembership.organization_id
      )
      .is("deleted_at", null);

    if (error) {
      console.error(
        "submitOnboarding update error:",
        error
      );

      throw new Error(error.message);
    }

    /*
     * Ensure intake settings exist for legacy organizations.
     * Only overwrite them when onboarding explicitly supplied
     * intake values.
     */
    const {
      data: existingIntake,
      error: intakeFetchError,
    } = await supabase
      .from("organization_intake_settings")
      .select(
        "id, email_enabled, email_mode, application_link_enabled, manual_upload_enabled"
      )
      .eq(
        "organization_id",
        existingMembership.organization_id
      )
      .maybeSingle();

    if (intakeFetchError) {
      throw new Error(
        intakeFetchError.message
      );
    }

    const intakeData =
      hasIntakePayload
        ? {
            organization_id:
              existingMembership.organization_id,
            email_enabled:
              emailEnabled,
            email_mode:
              rawEmailMode,
            application_link_enabled:
              applicationLinkEnabled,
            manual_upload_enabled:
              true,
          }
        : existingIntake
        ? null
        : {
            organization_id:
              existingMembership.organization_id,
            email_enabled:
              false,
            email_mode:
              "SYSTEM",
            application_link_enabled:
              false,
            manual_upload_enabled:
              true,
          };

    if (intakeData) {
      const {
        error: intakeUpsertError,
      } = await supabase
        .from("organization_intake_settings")
        .upsert(intakeData, {
          onConflict:
            "organization_id",
        });

      if (intakeUpsertError) {
        throw new Error(
          intakeUpsertError.message
        );
      }
    }

    return {
      success: true,
      organizationId:
        String(
          existingMembership.organization_id
        ),
      organizationSlug,
    };
  }

  /*
   * New organization.
   */
  let organizationSlug =
    slugify(companyName);

  if (!organizationSlug) {
    organizationSlug =
      createFallbackSlug("company");
  }

  const {
    data: slugOwner,
    error: slugCheckError,
  } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", organizationSlug)
    .maybeSingle();

  if (slugCheckError) {
    throw new Error(
      slugCheckError.message
    );
  }

  if (slugOwner) {
    organizationSlug =
      createFallbackSlug("company");
  }

  const {
    data: organization,
    error: organizationError,
  } = await supabase
    .from("organizations")
    .insert({
      name: companyName,
      slug: organizationSlug,
      created_by: user.id,
      company_email:
        companyEmail || null,
      hr_email:
        hrEmail ||
        user.email ||
        null,
      logo_url:
        logoUrl || null,
      timezone,
      language,
    })
    .select("id, slug")
    .single();

  if (organizationError) {
    console.error(
      "submitOnboarding organization error:",
      organizationError
    );

    throw new Error(
      organizationError.message
    );
  }

  const {
    error: memberError,
  } = await supabase
    .from("organization_members")
    .insert({
      organization_id:
        organization.id,
      user_id: user.id,
      role: "OWNER",
    });

  if (memberError) {
    await supabase
      .from("organizations")
      .update({
        deleted_at:
          new Date().toISOString(),
      })
      .eq(
        "id",
        organization.id
      );

    console.error(
      "submitOnboarding membership error:",
      memberError
    );

    throw new Error(
      memberError.message
    );
  }

  /*
   * Create default intake settings for every new organization.
   */
  const {
    error: intakeError,
  } = await supabase
    .from("organization_intake_settings")
    .upsert(
      {
        organization_id:
          organization.id,
        email_enabled:
          hasIntakePayload
            ? emailEnabled
            : false,
        email_mode:
          hasIntakePayload
            ? rawEmailMode
            : "SYSTEM",
        application_link_enabled:
          hasIntakePayload
            ? applicationLinkEnabled
            : false,
        manual_upload_enabled:
          true,
      },
      {
        onConflict:
          "organization_id",
      }
    );

  if (intakeError) {
    await supabase
      .from("organization_members")
      .update({
        deleted_at:
          new Date().toISOString(),
      })
      .eq(
        "organization_id",
        organization.id
      )
      .eq(
        "user_id",
        user.id
      )
      .is("deleted_at", null);

    await supabase
      .from("organizations")
      .update({
        deleted_at:
          new Date().toISOString(),
      })
      .eq(
        "id",
        organization.id
      );

    throw new Error(
      intakeError.message
    );
  }

  return {
    success: true,
    organizationId:
      String(organization.id),
    organizationSlug:
      String(organization.slug),
  };
}

/* =========================================================
   ORGANIZATION INTAKE SETTINGS
   ========================================================= */

export async function getOrganizationIntakeSettings(): Promise<OrganizationIntakeSettings> {
  const { membership } = await getMembership();

  const {
    data,
    error,
  } = await supabase
    .from("organization_intake_settings")
    .select(
      "id, organization_id, email_enabled, email_mode, application_link_enabled, manual_upload_enabled, created_at, updated_at"
    )
    .eq(
      "organization_id",
      membership.organization_id
    )
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return {
      organization_id:
        membership.organization_id,
      email_enabled: false,
      email_mode: "SYSTEM",
      application_link_enabled: false,
      manual_upload_enabled: true,
    };
  }

  return {
    id: data.id,
    organization_id:
      data.organization_id,
    email_enabled:
      Boolean(data.email_enabled),
    email_mode:
      data.email_mode === "CONNECTED"
        ? "CONNECTED"
        : "SYSTEM",
    application_link_enabled:
      Boolean(
        data.application_link_enabled
      ),
    manual_upload_enabled:
      true,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export async function updateOrganizationIntakeSettings(
  settings: Partial<
    Pick<
      OrganizationIntakeSettings,
      | "email_enabled"
      | "email_mode"
      | "application_link_enabled"
    >
  >
): Promise<{
  success: boolean;
  settings: OrganizationIntakeSettings;
}> {
  const { membership } = await getMembership();

  assertRole(
    membership.role,
    ["OWNER", "ADMIN"]
  );

  const currentSettings =
    await getOrganizationIntakeSettings();

  const emailEnabled =
    settings.email_enabled ??
    currentSettings.email_enabled;

  const emailMode =
    String(
      settings.email_mode ??
        currentSettings.email_mode ??
        "SYSTEM"
    ).toUpperCase();

  if (
    emailMode !== "SYSTEM" &&
    emailMode !== "CONNECTED"
  ) {
    throw new Error(
      "Invalid email intake mode."
    );
  }

  const applicationLinkEnabled =
    settings.application_link_enabled ??
    currentSettings.application_link_enabled;

  const {
    data,
    error,
  } = await supabase
    .from("organization_intake_settings")
    .upsert(
      {
        organization_id:
          membership.organization_id,
        email_enabled:
          Boolean(emailEnabled),
        email_mode:
          emailMode,
        application_link_enabled:
          Boolean(applicationLinkEnabled),
        manual_upload_enabled:
          true,
        updated_at:
          new Date().toISOString(),
      },
      {
        onConflict:
          "organization_id",
      }
    )
    .select(
      "id, organization_id, email_enabled, email_mode, application_link_enabled, manual_upload_enabled, created_at, updated_at"
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  try {
    await createAuditLog(
      "UPDATE_INTAKE_SETTINGS",
      "organization_intake_settings",
      data.id,
      {
        email_enabled:
          Boolean(data.email_enabled),
        email_mode:
          data.email_mode,
        application_link_enabled:
          Boolean(
            data.application_link_enabled
          ),
      }
    );
  } catch (auditError) {
    console.error(
      "Audit log error:",
      auditError
    );
  }

  return {
    success: true,
    settings: {
      id: data.id,
      organization_id:
        data.organization_id,
      email_enabled:
        Boolean(data.email_enabled),
      email_mode:
        data.email_mode === "CONNECTED"
          ? "CONNECTED"
          : "SYSTEM",
      application_link_enabled:
        Boolean(
          data.application_link_enabled
        ),
      manual_upload_enabled:
        true,
      created_at: data.created_at,
      updated_at: data.updated_at,
    },
  };
}

/* =========================================================
   ORGANIZATION EMAIL CONNECTION
   ========================================================= */

export async function getOrganizationEmailConnection(): Promise<OrganizationEmailConnection | null> {
  const { membership } = await getMembership();

  const {
    data,
    error,
  } = await supabase
    .from("organization_email_connections")
    .select(
      "id, organization_id, provider, email, status, provider_account_id, display_name, scopes, connected_at, last_synced_at, created_at, updated_at"
    )
    .eq(
      "organization_id",
      membership.organization_id
    )
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  return {
    id: String(data.id),
    organization_id:
      String(data.organization_id),
    provider:
      data.provider === "MICROSOFT_365"
        ? "MICROSOFT_365"
        : data.provider === "OTHER"
        ? "OTHER"
        : "GMAIL",
    email: String(data.email ?? ""),
    status:
      data.status === "CONNECTED"
        ? "CONNECTED"
        : data.status === "DISCONNECTED"
        ? "DISCONNECTED"
        : data.status === "ERROR"
        ? "ERROR"
        : "PENDING",
    provider_account_id:
      data.provider_account_id ??
      null,
    display_name:
      data.display_name ?? null,
    scopes:
      Array.isArray(data.scopes)
        ? data.scopes.map(String)
        : null,
    connected_at:
      data.connected_at ?? null,
    last_synced_at:
      data.last_synced_at ?? null,
    created_at:
      data.created_at,
    updated_at:
      data.updated_at,
  };
}

export async function disconnectOrganizationEmail(): Promise<{
  success: boolean;
}> {
  const { membership } = await getMembership();

  assertRole(
    membership.role,
    ["OWNER", "ADMIN"]
  );

  const {
    data,
    error,
  } = await supabase
    .from("organization_email_connections")
    .update({
      status: "DISCONNECTED",
      updated_at:
        new Date().toISOString(),
    })
    .eq(
      "organization_id",
      membership.organization_id
    )
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "No company email connection was found."
    );
  }

  try {
    await createAuditLog(
      "DISCONNECT_COMPANY_EMAIL",
      "organization_email_connection",
      data.id
    );
  } catch (auditError) {
    console.error(
      "Audit log error:",
      auditError
    );
  }

  return {
    success: true,
  };
}

/* =========================================================
   PUBLIC APPLICATION LINK HELPERS
   ========================================================= */

export function buildApplicationLink(
  organizationSlug: string,
  jobSlug: string
): string {
  const normalizedOrganizationSlug =
    String(organizationSlug ?? "").trim();
  const normalizedJobSlug =
    String(jobSlug ?? "").trim();

  if (
    !normalizedOrganizationSlug ||
    !normalizedJobSlug
  ) {
    throw new Error(
      "Organization slug and job slug are required."
    );
  }

  const configuredBaseUrl =
    String(
      process.env.NEXT_PUBLIC_APP_URL ??
        ""
    )
      .trim()
      .replace(/\/$/, "");

  const baseUrl =
    configuredBaseUrl ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "");

  if (!baseUrl) {
    throw new Error(
      "Application URL is not configured."
    );
  }

  return `${baseUrl}/apply/${encodeURIComponent(
    normalizedOrganizationSlug
  )}/${encodeURIComponent(
    normalizedJobSlug
  )}`;
}

export async function getApplicationLinkForJob(
  
  jobId: string
): Promise<string | null> {
  if (!isUuid(jobId)) {
    throw new Error("Invalid job ID.");
  }
  await requirePermission("jobs:view");
  const { membership } = await getMembership();

  const [
    organizationResult,
    jobResult,
    settingsResult,
  ] = await Promise.all([
    supabase
      .from("organizations")
      .select("slug")
      .eq(
        "id",
        membership.organization_id
      )
      .is("deleted_at", null)
      .maybeSingle(),

    supabase
      .from("jobs")
      .select(
        "id, slug, organization_id, status, application_enabled"
      )
      .eq("id", jobId)
      .eq(
        "organization_id",
        membership.organization_id
      )
      .maybeSingle(),

    supabase
      .from("organization_intake_settings")
      .select("application_link_enabled")
      .eq(
        "organization_id",
        membership.organization_id
      )
      .maybeSingle(),
  ]);

  if (organizationResult.error) {
    throw new Error(
      organizationResult.error.message
    );
  }

  if (jobResult.error) {
    throw new Error(
      jobResult.error.message
    );
  }

  if (settingsResult.error) {
    throw new Error(
      settingsResult.error.message
    );
  }

  const organizationSlug =
    organizationResult.data?.slug
      ? String(
          organizationResult.data.slug
        )
      : "";

  const job = jobResult.data;

  if (
    !organizationSlug ||
    !job?.slug ||
    String(job.status).toUpperCase() !==
      "OPEN" ||
    job.application_enabled !== true ||
    settingsResult.data
      ?.application_link_enabled !== true
  ) {
    return null;
  }

  return buildApplicationLink(
    organizationSlug,
    String(job.slug)
  );
}

/* =========================================================
   TEAM — CREATE INVITATION
   ========================================================= */

export async function createTeamInvitation(
  email: string,
  role: "ADMIN"
): Promise<{
  success: boolean;
  invitationId: string;
  token: string;
}> {
  const { user, membership } = await getMembership();

  // Only OWNER and ADMIN can invite
  if (
    membership.role !== "OWNER" &&
    membership.role !== "ADMIN"
  ) {
    throw new Error(
      "You do not have permission to invite team members."
    );
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error("Email is required.");
  }

  if (!normalizedEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }

  // Prevent duplicate pending invitations
  const { data: existingInvitation, error: invitationCheckError } =
    await supabase
      .from("organization_invitations")
      .select("id")
      .eq(
        "organization_id",
        membership.organization_id
      )
      .eq("email", normalizedEmail)
      .eq("status", "PENDING")
      .maybeSingle();

  if (invitationCheckError) {
    throw new Error(invitationCheckError.message);
  }

  if (existingInvitation) {
    throw new Error(
      "A pending invitation already exists for this email."
    );
  }

  // Create secure invitation token
  const token = crypto.randomUUID();

  // Invitation expires after 7 days
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from("organization_invitations")
    .insert({
      organization_id: membership.organization_id,
      email: normalizedEmail,
      role,
      status: "PENDING",
      token,
      invited_by: user.id,
      expires_at: expiresAt,
    })
    .select("id, token")
    .single();

  if (error) {
    throw new Error(error.message);
  }
  
  return {
    success: true,
    invitationId: data.id,
    token: data.token,
  };
}
/* =========================================================
   TEAM — ACCEPT INVITATION
   ========================================================= */

export async function acceptOrganizationInvitation(
  token: string
): Promise<{
  success: boolean;
  organizationId: string;
  organizationName: string | null;
  role: string;
}> {
  const normalizedToken = String(token ?? "").trim();

  if (!normalizedToken) {
    throw new Error("Invitation token is required.");
  }

  /*
   * The actual security checks happen inside the
   * PostgreSQL function:
   *
   * - authenticated user
   * - invitation exists
   * - invitation is PENDING
   * - invitation has not expired
   * - invitation email matches user email
   * - user is not already an organization member
   *
   * The database then creates the membership and
   * marks the invitation as ACCEPTED atomically.
   */
  const { data, error } = await supabase.rpc(
    "accept_organization_invitation",
    {
      p_token: normalizedToken,
    }
  );

  if (error) {
    console.error(
      "acceptOrganizationInvitation error:",
      error
    );

    throw new Error(error.message);
  }

  if (!data?.success) {
    throw new Error(
      "The invitation could not be accepted."
    );
  }

  return {
    success: true,
    organizationId: String(
      data.organization_id
    ),
    organizationName:
      data.organization_name
        ? String(data.organization_name)
        : null,
    role: String(data.role),
  };
}

/* =========================================================
   TEAM — REVOKE INVITATION
   ========================================================= */

export async function revokeTeamInvitation(
  invitationId: string
): Promise<{ success: boolean }> {
  const { membership } = await getMembership();

  // Only OWNER and ADMIN can revoke invitations
  if (
    membership.role !== "OWNER" &&
    membership.role !== "ADMIN"
  ) {
    throw new Error(
      "You do not have permission to revoke invitations."
    );
  }

  const normalizedId = String(invitationId ?? "").trim();

  if (!isUuid(normalizedId)) {
    throw new Error("Invalid invitation ID.");
  }

  const { data: invitation, error: invitationError } =
    await supabase
      .from("organization_invitations")
      .select("id, organization_id, status")
      .eq("id", normalizedId)
      .eq("organization_id", membership.organization_id)
      .maybeSingle();

  if (invitationError) {
    throw new Error(invitationError.message);
  }

  if (!invitation) {
    throw new Error("Invitation not found.");
  }

  if (invitation.status !== "PENDING") {
    throw new Error(
      "Only pending invitations can be revoked."
    );
  }

  const { error: updateError } = await supabase
    .from("organization_invitations")
    .update({
      status: "REVOKED",
    })
    .eq("id", normalizedId)
    .eq("organization_id", membership.organization_id)
    .eq("status", "PENDING");

  if (updateError) {
    throw new Error(updateError.message);
  }

  await createAuditLog(
    "REVOKE_INVITATION",
    "organization_invitation",
    normalizedId
  );

  return {
    success: true,
  };
}

export async function removeTeamMember(
  membershipId: string
): Promise<{
  success: boolean;
  organizationId: string;
  removedUserId: string;
  membershipId: string;
}> {
  const normalizedId = String(membershipId ?? "").trim();

  if (!isUuid(normalizedId)) {
    throw new Error("Invalid membership ID.");
  }

  const { data, error } = await supabase.rpc(
    "remove_organization_member",
    {
      p_membership_id: normalizedId,
    }
  );

  if (error) {
    console.error("removeTeamMember error:", error);
    throw new Error(error.message);
  }

  if (!data?.success) {
    throw new Error("The team member could not be removed.");
  }

  return {
    success: true,
    organizationId: String(data.organization_id),
    removedUserId: String(data.removed_user_id),
    membershipId: String(data.membership_id),
  };
}

/* =========================================================
   LEGACY
   ========================================================= */

export async function generateReport(): Promise<{
  success: boolean;
}> {
  throw new Error(
    "Report generation is not migrated to Supabase yet."
  );
}

export async function provisionAccount(
  _payload: {
    companyName: string;
    email: string;
  }
): Promise<ProvisionResult> {
  throw new Error(
    "Account provisioning is now handled by Supabase Auth and onboarding."
  );
}

/* =========================================================
   SYSTEM STATUS
   ========================================================= */

export async function checkSystemStatus(): Promise<
  ServiceStatus[]
> {
  const start =
    Date.now();

  try {
    await requireUser();

    const { error } =
      await supabase
        .from(
          "organizations"
        )
        .select("id")
        .limit(1);

    return [
      {
        name:
          "Supabase Database",

        status:
          error
            ? "offline"
            : "online",

        latencyMs:
          Date.now() -
          start,
      },

      {
        name:
          "Authentication",

        status:
          "online",

        latencyMs:
          Date.now() -
          start,
      },

      {
        name:
          "CV Storage",

        status:
          "online",
      },

      {
        name:
          "AI Screening Engine",

        status:
          "unmonitored",
      },

      {
        name:
          "n8n Workflow Engine",

        status:
          "unmonitored",
      },
    ];
  } catch {
    return [
      {
        name:
          "Supabase Database",

        status:
          "offline",

        latencyMs:
          Date.now() -
          start,
      },

      {
        name:
          "Authentication",

        status:
          "offline",
      },

      {
        name:
          "CV Storage",

        status:
          "unmonitored",
      },

      {
        name:
          "AI Screening Engine",

        status:
          "unmonitored",
      },

      {
        name:
          "n8n Workflow Engine",

        status:
          "unmonitored",
      },
    ];
  }
}
/* =========================================================
   CV SIGNED URL
   ========================================================= */

export async function getCvSignedUrl(
  cvFileId: string
): Promise<string> {
  if (!isUuid(cvFileId)) {
    throw new Error("Invalid CV file reference.");
  }

  return `/api/cv/${cvFileId}`;
}