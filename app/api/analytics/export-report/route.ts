

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Please sign in again." },
        { status: 401 }
      );
    }

    const n8nBaseUrl = process.env.N8N_BASE_URL;
    const n8nApiKey = process.env.N8N_API_KEY;

    if (!n8nBaseUrl || !n8nApiKey) {
      return NextResponse.json(
        { success: false, message: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      return NextResponse.json(
        { success: false, message: "User session is unavailable." },
        { status: 401 }
      );
    }

    const response = await fetch(
      `${n8nBaseUrl.replace(/\/$/, "")}/generate-analytics-report`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": n8nApiKey,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.success === false) {
      return NextResponse.json(
        {
          success: false,
          message: result?.message || "Failed to generate the report.",
        },
        { status: response.ok ? 502 : response.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: result?.message || "Report request completed.",
    });
  } catch (error) {
    console.error("Analytics export error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to generate the report." },
      { status: 500 }
    );
  }
}