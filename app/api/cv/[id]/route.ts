

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  createClient as createSupabaseServerClient,
} from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(
  request: Request,
  context: {
    params: {
      id: string;
    };
  }
) {
  try {
    const supabaseServer =
  await createSupabaseServerClient();

const {
  data: { user },
  error: authError,
} = await supabaseServer.auth.getUser();

if (authError || !user) {
  return NextResponse.json(
    { error: "Unauthorized" },
    { status: 401 }
  );
}
    const cvFileId = context.params.id;

    if (!cvFileId) {
      return NextResponse.json(
        { error: "Missing CV file ID" },
        {
          status: 400,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    const { data: cvFile, error: cvError } =
      await supabase
        .from("cv_files")
        .select(
          "storage_path, original_filename, mime_type, organization_id"
        )
        .eq("id", cvFileId)
        .is("deleted_at", null)
        .single();

    if (cvError || !cvFile) {
      console.error(
        "CV file lookup failed:",
        cvError
      );

      return NextResponse.json(
        { error: "CV file not found" },
        {
          status: 404,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }
    const { data: membership, error: membershipError } =
  await supabase
    .from("organization_members")
    .select("user_id")
    .eq("user_id", user.id)
    .eq("organization_id", cvFile.organization_id)
    .is("deleted_at", null)
    .maybeSingle();

if (membershipError) {
  console.error(
    "CV membership verification failed:",
    membershipError.message
  );

  return NextResponse.json(
    { error: "Unable to verify access" },
    { status: 500 }
  );
}

if (!membership) {
  return NextResponse.json(
    { error: "You do not have permission to view this CV" },
    { status: 403 }
  );
}
    if (!cvFile.storage_path) {
      return NextResponse.json(
        { error: "CV storage path is missing" },
        {
          status: 404,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    const { data: signedUrl, error: signedError } =
      await supabase.storage
        .from("cvs")
        .createSignedUrl(
          cvFile.storage_path,
          60 * 10
        );

    if (
      signedError ||
      !signedUrl?.signedUrl
    ) {
      console.error(
        "Signed URL creation failed:",
        signedError
      );

      return NextResponse.json(
        { error: "Could not create CV URL" },
        {
          status: 500,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    return NextResponse.redirect(
      signedUrl.signedUrl,
      {
        status: 307,
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  } catch (error) {
    console.error(
      "CV route error:",
      error
    );

    return NextResponse.json(
      {
        error: "Internal server error",
      },
      {
        status: 500,
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}