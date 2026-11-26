


import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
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
const TURNSTILE_SECRET_KEY =
  process.env.TURNSTILE_SECRET_KEY || "";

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

function sanitizeFilename(filename: string) {
  const value = String(filename || "resume.pdf")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return value || "resume.pdf";
}

function isValidEmail(email: string) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

async function sha256Hex(data: ArrayBuffer) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    data
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) =>
      byte.toString(16).padStart(2, "0")
    )
    .join("");
}

export async function POST(
  request: NextRequest,
  context: {
    params: {
      organizationSlug: string;
      jobSlug: string;
    };
  }
) {
  /*
   * =========================================================
   * 1. SERVER CONFIGURATION
   * =========================================================
   */

  if (
    !SUPABASE_URL ||
    !SUPABASE_SERVER_KEY
  ) {
    console.error(
      "Public application route: Supabase server configuration is missing."
    );

    return errorResponse(
      "Application service is temporarily unavailable.",
      500
    );
  }

  const {
    organizationSlug,
    jobSlug,
  } = context.params;

  if (
    !organizationSlug ||
    !jobSlug
  ) {
    return errorResponse(
      "Invalid application link."
    );
  }

  /*
   * =========================================================
   * 2. READ FORM DATA
   * =========================================================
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

  const cv =
    formData.get("cv");



  // Verify Cloudflare Turnstile only in Vercel Production
  const isProduction = process.env.VERCEL_ENV === "production";

  if (isProduction) {
    if (!TURNSTILE_SECRET_KEY) {
      console.error("Turnstile secret key is missing.");

      return errorResponse(
        "Application security is temporarily unavailable.",
        500
      );
    }

    const turnstileToken = String(
      formData.get("turnstileToken") ?? ""
    ).trim();

    if (!turnstileToken) {
      return errorResponse(
        "Please complete the security verification."
      );
    }

    const turnstileResponse = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          secret: TURNSTILE_SECRET_KEY,
          response: turnstileToken,
        }),
      }
    );

    const turnstileResult = await turnstileResponse.json();

    if (!turnstileResponse.ok || !turnstileResult.success) {
      console.error(
        "Turnstile verification failed:",
        turnstileResult
      );

      return errorResponse(
        "Security verification failed. Please try again."
      );
    }
  }


  /*
   * =========================================================
   * 3. VALIDATE FORM
   * =========================================================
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

  if (!(cv instanceof File)) {
    return errorResponse(
      "Please upload your CV."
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
   * =========================================================
   * 4. VALIDATE PDF SIGNATURE
   * =========================================================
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
   * =========================================================
   * 5. SUPABASE SERVER CLIENT
   * =========================================================
   */

  const supabaseAdmin =
    createClient(
      SUPABASE_URL,
      SUPABASE_SERVER_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );



  
  /*
   * =========================================================
   * 5.1 RATE LIMITING
   * =========================================================
   */

  const clientIp =
    request.headers.get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim() ||
    request.headers.get("x-real-ip")?.trim();

  if (!clientIp) {
    console.error("Unable to identify request IP.");

    return errorResponse(
      "Application service is temporarily unavailable.",
      503
    );
  }

  // Hash the IP instead of storing the raw address.
  const ipHash = await sha256Hex(
    new TextEncoder().encode(clientIp).buffer as ArrayBuffer
  );

  const {
    data: rateLimitData,
    error: rateLimitError,
  } = await supabaseAdmin.rpc("check_rate_limit", {
    p_key: `public_application:${ipHash}`,
    p_max_requests: 5,
    p_window_seconds: 600,
  });

  if (rateLimitError) {
    console.error("Rate limit check failed:", rateLimitError);

    return errorResponse(
      "Application service is temporarily unavailable.",
      503
    );
  }

  const rateLimit = Array.isArray(rateLimitData)
    ? rateLimitData[0]
    : rateLimitData;

  if (!rateLimit?.allowed) {
    const retryAfter = Math.max(
      1,
      Number(rateLimit?.retry_after_seconds) || 600
    );

    return NextResponse.json(
      {
        success: false,
        error: "Too many application attempts. Please try again later.",
        retryAfter,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
        },
      }
    );
  }


  /*
   * =========================================================
   * 6. TRACK CREATED RESOURCES
   * =========================================================
   */

  let applicationId:
    | string
    | null = null;

  let candidateId:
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

  /*
   * =========================================================
   * 7. MAIN FLOW
   * =========================================================
   */

  try {
    /*
     * -------------------------------------------------------
     * 7.1 Create Candidate + Application
     * -------------------------------------------------------
     */

    const {
      data: applicationData,
      error: applicationError,
    } =
      await supabaseAdmin.rpc(
        "create_public_application",
        {
          p_organization_slug:
            organizationSlug,

          p_job_slug:
            jobSlug,

          p_full_name:
            fullName,

          p_email:
            email,

          p_phone:
            phone,
        }
      );

    if (applicationError) {
      console.error(
        "create_public_application error:",
        applicationError
      );

      const message =
        String(
          applicationError.message || ""
        );

      if (
        message.includes(
          "already applied"
        ) ||
        message.includes(
          "application page is unavailable"
        ) ||
        message.includes(
          "valid email"
        ) ||
        message.includes(
          "required"
        )
      ) {
        return errorResponse(
          message
        );
      }

      return errorResponse(
        "We couldn't create your application. Please try again.",
        500
      );
    }

    if (
      !applicationData?.success
    ) {
      return errorResponse(
        "We couldn't create your application. Please try again.",
        500
      );
    }

    applicationId =
      String(
        applicationData.application_id
      );

    candidateId =
      String(
        applicationData.candidate_id
      );

    if (
      !applicationId ||
      !candidateId
    ) {
      throw new Error(
        "Application IDs were not returned."
      );
    }

    /*
     * -------------------------------------------------------
     * 7.2 Create Private Storage Path
     * -------------------------------------------------------
     */

    const safeFilename =
      sanitizeFilename(
        cv.name
      );

    storagePath = [
      String(
        applicationData.organization_id
      ),
      candidateId,
      `${randomUUID()}-${safeFilename}`,
    ].join("/");

    /*
     * -------------------------------------------------------
     * 7.3 Upload CV
     * -------------------------------------------------------
     */

    const {
      error: uploadError,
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
        "Public CV upload error:",
        uploadError
      );

      throw new Error(
        "CV upload failed."
      );
    }

    /*
     * -------------------------------------------------------
     * 7.4 Calculate SHA-256
     * -------------------------------------------------------
     */

    const sha256Hash =
      await sha256Hex(
        fileBuffer
      );

    /*
     * -------------------------------------------------------
     * 7.5 Create CV Metadata
     * -------------------------------------------------------
     */

    const {
      data: cvFile,
      error: cvFileError,
    } =
      await supabaseAdmin
        .from("cv_files")
        .insert({
          organization_id:
            String(
              applicationData.organization_id
            ),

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
        "Public cv_files insert error:",
        cvFileError
      );

      throw new Error(
        "CV metadata creation failed."
      );
    }

    cvFileId =
      String(cvFile.id);

    /*
     * -------------------------------------------------------
     * 7.6 Attach CV to Application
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
          "candidate_id",
          candidateId
        )
        .is(
          "deleted_at",
          null
        );

    if (
      applicationUpdateError
    ) {
      console.error(
        "Public application CV link error:",
        applicationUpdateError
      );

      throw new Error(
        "CV application link failed."
      );
    }

    /*
     * -------------------------------------------------------
     * 7.7 Create Processing Job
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

    if (processingError) {
      console.error(
        "queue_public_application_processing error:",
        processingError
      );

      throw new Error(
        "Application processing could not be queued."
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
     * 7.8 Start n8n Processing
     * -------------------------------------------------------
     */

    const n8nBaseUrl =
      N8N_BASE_URL
        .replace(/\/+$/, "");

    if (
      !n8nBaseUrl ||
      !N8N_API_KEY
    ) {
      console.error(
        "n8n configuration is missing."
      );

      throw new Error(
        "Application processing service is not configured."
      );
    }

    
const n8nResponse = await fetch(
  `${n8nBaseUrl}/public-application/process`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": N8N_API_KEY,
    },
    body: JSON.stringify({
      application_id: applicationId,
      processing_job_id: processingJobId,
    }),
  }
);


    /*
     * -------------------------------------------------------
     * 7.9 Handle n8n Failure
     * -------------------------------------------------------
     */

    if (!n8nResponse.ok) {
      const n8nText =
        await n8nResponse.text();

      console.error(
        "n8n public application processing failed:",
        n8nText
      );

      /*
       * Keep the application and CV.
       * Only mark the processing job as failed.
       * This allows retry later.
       */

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
        "Your application was received, but processing could not be started. Please try again later.",
        503
      );
    }

    /*
     * -------------------------------------------------------
     * 7.10 Success
     * -------------------------------------------------------
     */

    return NextResponse.json({
      success:
        true,

      applicationId,

      processingJobId,
    });

  } catch (error) {
    console.error(
      "Public application submission error:",
      error
    );

    /*
     * =======================================================
     * CLEANUP
     *
     * Only clean everything if the processing job was NOT
     * successfully created.
     *
     * Once a processing job exists, we keep the application
     * and CV so the job can be retried safely.
     * =======================================================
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
          "Public application storage cleanup error:",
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
      "We couldn't submit your application. Please try again.",
      500
    );
  }
}
