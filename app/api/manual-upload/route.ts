


import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "";

const SUPABASE_SERVER_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";

const N8N_BASE_URL =
  process.env.N8N_BASE_URL || "";

const N8N_API_KEY =
  process.env.N8N_API_KEY || "";

const MAX_CV_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME = "application/pdf";

function errorResponse(
  message: string,
  status = 400
) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status }
  );
}

function sanitizeFilename(
  filename: string
) {
  const value = String(
    filename || "resume.pdf"
  )
    .trim()
    .replace(
      /[^a-zA-Z0-9._-]+/g,
      "-"
    )
    .replace(
      /-+/g,
      "-"
    )
    .replace(
      /^-+|-+$/g,
      ""
    );

  return value || "resume.pdf";
}

function isValidEmail(
  email: string
) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(
    email
  );
}

async function sha256Hex(
  data: ArrayBuffer
) {
  const digest =
    await crypto.subtle.digest(
      "SHA-256",
      data
    );

  return Array.from(
    new Uint8Array(digest)
  )
    .map((byte) =>
      byte
        .toString(16)
        .padStart(2, "0")
    )
    .join("");
}

export async function POST(
  request: NextRequest
) {
  /*
   * ---------------------------------------------------------
   * 1. CONFIG
   * ---------------------------------------------------------
   */

  if (
    !SUPABASE_URL ||
    !SUPABASE_SERVER_KEY
  ) {
    return errorResponse(
      "Application service is temporarily unavailable.",
      500
    );
  }

  if (
    !N8N_BASE_URL ||
    !N8N_API_KEY
  ) {
    return errorResponse(
      "Processing service is not configured.",
      500
    );
  }

  /*
   * ---------------------------------------------------------
   * 2. AUTHENTICATED USER
   * ---------------------------------------------------------
   */

  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data: {
      user,
    },
    error: userError,
  } =
    await supabaseServer.auth.getUser();

  if (
    userError ||
    !user
  ) {
    return errorResponse(
      "You must be signed in.",
      401
    );
  }

  /*
   * ---------------------------------------------------------
   * 3. READ FORM DATA
   * ---------------------------------------------------------
   */

  const formData =
    await request.formData();

  const fullName =
    String(
      formData.get("fullName") ?? ""
    ).trim();

  const email =
    String(
      formData.get("email") ?? ""
    )
      .trim()
      .toLowerCase();

  const phoneValue =
    String(
      formData.get("phone") ?? ""
    ).trim();

  const phone =
    phoneValue || null;

  const jobId =
    String(
      formData.get("jobId") ?? ""
    ).trim();

  const cv =
    formData.get("cv");

  /*
   * ---------------------------------------------------------
   * 4. VALIDATION
   * ---------------------------------------------------------
   */

  if (!fullName) {
    return errorResponse(
      "Full name is required."
    );
  }

  if (
    !email ||
    !isValidEmail(email)
  ) {
    return errorResponse(
      "Please provide a valid email address."
    );
  }

  if (!jobId) {
    return errorResponse(
      "Please select a job."
    );
  }

  if (!(cv instanceof File)) {
    return errorResponse(
      "Please upload a CV."
    );
  }

  if (cv.size <= 0) {
    return errorResponse(
      "The uploaded CV is empty."
    );
  }

  if (cv.size > MAX_CV_SIZE) {
    return errorResponse(
      "CV must be 10MB or smaller."
    );
  }

  if (cv.type !== ALLOWED_MIME) {
    return errorResponse(
      "Only PDF CV files are supported."
    );
  }

  /*
   * Validate actual PDF signature.
   */

  const fileBuffer =
    await cv.arrayBuffer();

  const firstBytes =
    new Uint8Array(
      fileBuffer.slice(0, 5)
    );

  const pdfSignature = Array.from(firstBytes)
  .map((byte) => String.fromCharCode(byte))
  .join("");

  if (
    pdfSignature !== "%PDF-"
  ) {
    return errorResponse(
      "The uploaded file is not a valid PDF."
    );
  }

  /*
   * ---------------------------------------------------------
   * 5. ADMIN CLIENT
   * ---------------------------------------------------------
   */

  const supabaseAdmin =
    createSupabaseAdminClient(
      SUPABASE_URL,
      SUPABASE_SERVER_KEY,
      {
        auth: {
          autoRefreshToken:
            false,
          persistSession:
            false,
        },
      }
    );

  let candidateId:
    | string
    | null = null;

  let applicationId:
    | string
    | null = null;

  let cvFileId:
    | string
    | null = null;

  let storagePath:
    | string
    | null = null;

  let processingJobId:
    | string
    | null = null;

  try {
    /*
     * -------------------------------------------------------
     * 6. RESOLVE ORGANIZATION MEMBERSHIP
     * -------------------------------------------------------
     */

    const {
      data: membership,
      error: membershipError,
    } =
      await supabaseAdmin
        .from("organization_members")
        .select(
          "organization_id,role"
        )
        .eq(
          "user_id",
          user.id
        )
        .is(
          "deleted_at",
          null
        )
        .order(
          "created_at",
          {
            ascending: true,
          }
        )
        .limit(1)
        .maybeSingle();

    if (
      membershipError
    ) {
      console.error(
        "Manual upload membership error:",
        membershipError
      );

      throw new Error(
        "Could not resolve your organization."
      );
    }

    if (!membership) {
      return errorResponse(
        "You are not a member of an organization.",
        403
      );
    }

    const organizationId =
      String(
        membership.organization_id
      );

    /*
     * -------------------------------------------------------
     * 7. VERIFY ROLE
     * -------------------------------------------------------
     */

    const allowedRoles = [
      "OWNER",
      "ADMIN",
      "RECRUITER",
    ];

    if (
      !allowedRoles.includes(
        String(
          membership.role
        ).toUpperCase()
      )
    ) {
      return errorResponse(
        "You do not have permission to upload CVs.",
        403
      );
    }

    /*
     * -------------------------------------------------------
     * 8. VERIFY JOB
     * -------------------------------------------------------
     */

    const {
      data: job,
      error: jobError,
    } =
      await supabaseAdmin
        .from("jobs")
        .select(
          "id,organization_id,job_title,status,deleted_at"
        )
        .eq(
          "id",
          jobId
        )
        .eq(
          "organization_id",
          organizationId
        )
        .is(
          "deleted_at",
          null
        )
        .maybeSingle();

    if (
      jobError
    ) {
      console.error(
        "Manual upload job lookup error:",
        jobError
      );

      throw new Error(
        "Could not verify the selected job."
      );
    }

    if (!job) {
      return errorResponse(
        "The selected job was not found.",
        404
      );
    }

    if (
      String(job.status)
        .toUpperCase() !==
      "OPEN"
    ) {
      return errorResponse(
        "The selected job is not open.",
        400
      );
    }

    /*
     * -------------------------------------------------------
     * 9. FIND OR CREATE CANDIDATE
     * -------------------------------------------------------
     */

    const {
      data: existingCandidate,
      error: candidateLookupError,
    } =
      await supabaseAdmin
        .from("candidates")
        .select(
          "id,full_name,email,phone"
        )
        .eq(
          "organization_id",
          organizationId
        )
        .eq(
          "email",
          email
        )
        .is(
          "deleted_at",
          null
        )
        .maybeSingle();

    if (
      candidateLookupError
    ) {
      console.error(
        "Manual upload candidate lookup error:",
        candidateLookupError
      );

      throw new Error(
        "Could not find the candidate."
      );
    }

    if (existingCandidate) {
      candidateId =
        String(
          existingCandidate.id
        );

      const {
        error:
          candidateUpdateError,
      } =
        await supabaseAdmin
          .from("candidates")
          .update({
            full_name:
              fullName,

            phone:
              phone,

            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            candidateId
          )
          .eq(
            "organization_id",
            organizationId
          );

      if (
        candidateUpdateError
      ) {
        console.error(
          "Manual upload candidate update error:",
          candidateUpdateError
        );

        throw new Error(
          "Could not update the candidate."
        );
      }
    } else {
      const {
        data: newCandidate,
        error:
          candidateCreateError,
      } =
        await supabaseAdmin
          .from("candidates")
          .insert({
            organization_id:
              organizationId,

            full_name:
              fullName,

            email:
              email,

            phone:
              phone,
          })
          .select("id")
          .single();

      if (
        candidateCreateError ||
        !newCandidate
      ) {
        console.error(
          "Manual upload candidate creation error:",
          candidateCreateError
        );

        throw new Error(
          "Could not create the candidate."
        );
      }

      candidateId =
        String(
          newCandidate.id
        );
    }

    /*
     * -------------------------------------------------------
     * 10. CREATE APPLICATION
     * -------------------------------------------------------
     */

    const {
      data: application,
      error:
        applicationError,
    } =
      await supabaseAdmin
        .from("applications")
        .insert({
          organization_id:
            organizationId,

          candidate_id:
            candidateId,

          job_id:
            job.id,

          status:
            "PENDING",
        })
        .select("id")
        .single();

    if (
      applicationError ||
      !application
    ) {
      console.error(
        "Manual upload application creation error:",
        applicationError
      );

      if (
        String(
          applicationError?.message || ""
        ).includes(
          "applications_candidate_job_unique"
        )
      ) {
        return errorResponse(
          "This candidate already has an application for this job.",
          409
        );
      }

      throw new Error(
        "Could not create the application."
      );
    }

    applicationId =
      String(
        application.id
      );

    /*
     * -------------------------------------------------------
     * 11. UPLOAD CV
     * -------------------------------------------------------
     */

    const safeFilename =
      sanitizeFilename(
        cv.name
      );

    storagePath = [
      organizationId,
      candidateId,
      `${randomUUID()}-${safeFilename}`,
    ].join("/");

    const {
      error:
        uploadError,
    } =
      await supabaseAdmin
        .storage
        .from("cvs")
        .upload(
          storagePath,
          fileBuffer,
          {
            contentType:
              ALLOWED_MIME,

            cacheControl:
              "3600",

            upsert:
              false,
          }
        );

    if (uploadError) {
      console.error(
        "Manual upload CV storage error:",
        uploadError
      );

      throw new Error(
        "CV upload failed."
      );
    }

    /*
     * -------------------------------------------------------
     * 12. CREATE CV FILE RECORD
     * -------------------------------------------------------
     */

    const sha256Hash =
      await sha256Hex(
        fileBuffer
      );

    const {
      data: cvFile,
      error:
        cvFileError,
    } =
      await supabaseAdmin
        .from("cv_files")
        .insert({
          organization_id:
            organizationId,

          candidate_id:
            candidateId,

          storage_path:
            storagePath,

          original_filename:
            cv.name,

          file_size_bytes:
            cv.size,

          mime_type:
            ALLOWED_MIME,

          sha256_hash:
            sha256Hash,
        })
        .select("id")
        .single();

    if (
      cvFileError ||
      !cvFile
    ) {
      console.error(
        "Manual upload cv_files error:",
        cvFileError
      );

      throw new Error(
        "CV metadata creation failed."
      );
    }

    cvFileId =
      String(
        cvFile.id
      );

    /*
     * -------------------------------------------------------
     * 13. ATTACH CV TO APPLICATION
     * -------------------------------------------------------
     */

    const {
      error:
        applicationUpdateError,
    } =
      await supabaseAdmin
        .from("applications")
        .update({
          cv_file_id:
            cvFileId,
        })
        .eq(
          "id",
          applicationId
        )
        .eq(
          "organization_id",
          organizationId
        )
        .is(
          "deleted_at",
          null
        );

    if (
      applicationUpdateError
    ) {
      console.error(
        "Manual upload application CV link error:",
        applicationUpdateError
      );

      throw new Error(
        "Could not attach the CV to the application."
      );
    }

    /*
     * -------------------------------------------------------
     * 14. CREATE PROCESSING JOB
     * -------------------------------------------------------
     */

    const {
      data:
        processingData,
      error:
        processingError,
    } =
      await supabaseAdmin.rpc(
        "queue_public_application_processing",
        {
          p_application_id:
            applicationId,
        }
      );

    if (
      processingError
    ) {
      console.error(
        "Manual upload processing queue error:",
        processingError
      );

      throw new Error(
        "Could not create the processing job."
      );
    }

    if (
      !processingData?.success ||
      !processingData?.processing_job_id
    ) {
      throw new Error(
        "Processing job was not created."
      );
    }

    processingJobId =
      String(
        processingData.processing_job_id
      );

    /*
     * -------------------------------------------------------
     * 15. SEND TO THE SAME N8N PIPELINE
     * -------------------------------------------------------
     */

    const n8nBaseUrl =
      N8N_BASE_URL.replace(
        /\/+$/,
        ""
      );

    const n8nResponse =
      await fetch(
        `${n8nBaseUrl}/public-application/process`,
        {
          method:
            "POST",

          headers: {
            "Content-Type":
              "application/json",

            "X-API-Key":
              N8N_API_KEY,
          },

          body:
            JSON.stringify({
              application_id:
                applicationId,

              processing_job_id:
                processingJobId,
            }),
        }
      );

    if (
      !n8nResponse.ok
    ) {
      const n8nText =
        await n8nResponse.text();

      console.error(
        "Manual upload n8n error:",
        n8nText
      );

      await supabaseAdmin
        .from("processing_jobs")
        .update({
          status:
            "FAILED",

          error_message:
            n8nText ||
            "n8n processing request failed.",

          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          processingJobId
        );

      return errorResponse(
        "The CV was uploaded, but processing could not be started.",
        503
      );
    }

    /*
     * -------------------------------------------------------
     * 16. SUCCESS
     * -------------------------------------------------------
     */

    return NextResponse.json({
      success:
        true,

      applicationId,

      candidateId,

      cvFileId,

      processingJobId,

      jobId:
        job.id,
    });

  } catch (error) {
    console.error(
      "Manual upload submission error:",
      error
    );

    /*
     * -------------------------------------------------------
     * 17. CLEANUP ONLY BEFORE PROCESSING JOB EXISTS
     * -------------------------------------------------------
     */

    if (
      !processingJobId &&
      storagePath
    ) {
      try {
        await supabaseAdmin
          .storage
          .from("cvs")
          .remove([
            storagePath,
          ]);
      } catch (
        cleanupError
      ) {
        console.error(
          "Manual upload storage cleanup error:",
          cleanupError
        );
      }
    }

    if (
      !processingJobId &&
      cvFileId
    ) {
      await supabaseAdmin
        .from("cv_files")
        .update({
          deleted_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          cvFileId
        );
    }

    if (
      !processingJobId &&
      applicationId
    ) {
      await supabaseAdmin
        .from("applications")
        .update({
          deleted_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          applicationId
        );
    }

    return errorResponse(
      error instanceof Error
        ? error.message
        : "Manual CV upload failed.",
      500
    );
  }
}

