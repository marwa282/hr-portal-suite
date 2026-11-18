
import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPermission } from "@/lib/permissions";


export const runtime = "nodejs";
export async function GET() {
  try {
    // 1. Authenticate the current user using the user's server-side session.
    const supabase = await createServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "You must be signed in." },
        { status: 401 }
      );
    }

    // 2. Resolve the current user's active organization membership.
    // The database constraint should guarantee at most one active membership.
    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (membershipError) {
      console.error("Team membership lookup failed:", membershipError.message);
      return NextResponse.json(
        {
          success: false,
          error: "Unable to verify your organization membership.",
        },
        { status: 500 }
      );
    }

    if (!membership) {
      return NextResponse.json(
        { success: false, error: "You do not belong to an organization." },
        { status: 403 }
      );
    }


    if (!hasPermission(membership.role, "team:view")) {
  return NextResponse.json(
    {
      success: false,
      error: "You do not have permission to view team members.",
    },
    { status: 403 }
  );
}

    // 3. The admin client is used only on the server and only after the
    // authenticated user's active organization has been resolved.
    const admin = createAdminClient();
    const organizationId = membership.organization_id;

    const { data: memberRows, error: membersError } = await admin
      .from("organization_members")
      .select("id, user_id, role, created_at")
      .eq("organization_id", organizationId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (membersError) {
      console.error("Team members query failed:", membersError.message);
      return NextResponse.json(
        { success: false, error: "Unable to load team memberships." },
        { status: 500 }
      );
    }

    const rows = memberRows ?? [];
    const userIds = Array.from(
  new Set(rows.map((row) => row.user_id))
);
    const userIdSet = new Set(userIds);

    // 4. Fetch profiles only for active members of this organization.
    let profiles: { id: string; full_name: string | null }[] = [];

    if (userIds.length > 0) {
      const { data: profileRows, error: profilesError } = await admin
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds)
        .is("deleted_at", null);

      if (profilesError) {
        console.error("Team profiles query failed:", profilesError.message);
        return NextResponse.json(
          { success: false, error: "Unable to load team profiles." },
          { status: 500 }
        );
      }

      profiles = profileRows ?? [];
    }

    const profileMap = new Map(
      profiles.map((profile) => [profile.id, profile])
    );

    // 5. Look up email addresses only for this organization's members instead
    // of paging through every user in the Supabase Auth project.
    const emailMap = new Map<string, string>();
    const chunkSize = 10;

    for (let i = 0; i < userIds.length; i += chunkSize) {
      const chunk = userIds.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map(async (userId) => {
          const { data, error } = await admin.auth.admin.getUserById(userId);
          return { userId, email: data.user?.email ?? null, error };
        })
      );

      const failedLookup = results.find((result) => result.error);
      if (failedLookup?.error) {
        console.error(
          "Team Auth user lookup failed:",
          failedLookup.error.message
        );
        return NextResponse.json(
          { success: false, error: "Unable to load team email addresses." },
          { status: 500 }
        );
      }

      for (const result of results) {
        // Defensive check: only store addresses for IDs in this team's result.
        if (userIdSet.has(result.userId) && result.email) {
          emailMap.set(result.userId, result.email);
        }
      }
    }

    // 6. Return only active memberships belonging to the resolved organization.
    const members = rows.map((row) => {
      const memberUserId = row.user_id;
      const isCurrentUser = memberUserId === user.id;
      const profile = profileMap.get(memberUserId);

      return {
        id: row.id,
        userId: memberUserId,
        name: profile?.full_name?.trim() || (isCurrentUser ? "You" : "Team member"),
        email: emailMap.get(memberUserId) ?? "—",
        role: row.role,
        status: "Active" as const,
        createdAt: row.created_at ?? "",
      };
    });

    return NextResponse.json(
      {
        success: true,
        currentUserId: user.id,
        currentUserRole: membership.role,
        members,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Load team API failed.");
    return NextResponse.json(
      { success: false, error: "Unable to load your team. Please try again." },
      { status: 500 }
    );
  }
}


