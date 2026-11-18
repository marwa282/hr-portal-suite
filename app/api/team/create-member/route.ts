
import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPermission } from "@/lib/permissions";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function POST(request: NextRequest) {
  let createdUserId: string | null = null;
  let createdOrganizationId: string | null = null;
  let createdNewAuthUser = false;
  let createdProfile = false;
  let createdMembership = false;

  try {
    // Authenticate the caller using their server-side session.
    const supabase = await createServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return jsonError("You must be signed in.", 401);
    }

    // Validate user-controlled input.
    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";

    const email =
      typeof body.email === "string"
        ? normalizeEmail(body.email)
        : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    const role = body.role;

    if (!fullName || fullName.length > 120) {
      return jsonError("Enter a valid full name.", 400);
    }

    if (
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      email.length > 254
    ) {
      return jsonError("Enter a valid email address.", 400);
    }

    if (password.length < 8 || password.length > 128) {
      return jsonError(
        "The password must contain between 8 and 128 characters.",
        400
      );
    }

    if (
      role !== "ADMIN" &&
      role !== "RECRUITER" &&
      role !== "VIEWER"
    ) {
      return jsonError("Invalid member role.", 400);
    }

    // Only the OWNER of exactly one active organization may add members.
    // Verify that the caller belongs to exactly one active organization.
const { data: memberships, error: membershipError } = await supabase
  .from("organization_members")
  .select("organization_id, role")
  .eq("user_id", user.id)
  .is("deleted_at", null);

if (membershipError) {
  console.error(
    "Membership lookup failed:",
    membershipError.message
  );

  return jsonError(
    "Unable to verify your organization membership.",
    500
  );
}

if (!memberships || memberships.length !== 1) {
  return jsonError(
    "An active membership in exactly one organization is required.",
    403
  );
}

const callerRole = memberships[0].role;

// OWNER can create ADMIN, RECRUITER, and VIEWER accounts.
// ADMIN can create RECRUITER and VIEWER accounts only.


// Check whether the caller can create the requested member role.
if (
  role === "ADMIN" &&
  !hasPermission(callerRole, "team:manage")
) {
  return jsonError(
    "You do not have permission to create an admin.",
    403
  );
}

if (
  (role === "RECRUITER" || role === "VIEWER") &&
  !hasPermission(callerRole, "team:invite")
) {
  return jsonError(
    "You do not have permission to create this member.",
    403
  );
}

const organizationId = memberships[0].organization_id;
const admin = createAdminClient();

    // Find an existing Auth account without exposing internal errors.
    // Supabase Auth admin listUsers is paginated, so scan all pages.
    let existingAuthUser: { id: string; email?: string } | null = null;
    const perPage = 1000;

    for (let page = 1; ; page++) {
      const { data: usersPage, error: listUsersError } =
        await admin.auth.admin.listUsers({
          page,
          perPage,
        });

      if (listUsersError) {
        console.error(
          "Auth user lookup failed:",
          listUsersError.message
        );

        return jsonError(
          "Unable to verify whether this email is already registered.",
          500
        );
      }

      const match = usersPage.users.find(
        (candidate) =>
          candidate.email?.trim().toLowerCase() === email
      );

      if (match) {
        existingAuthUser = {
          id: match.id,
          email: match.email,
        };
        break;
      }

      if (usersPage.users.length < perPage) {
        break;
      }
    }

    let targetUserId: string;

    if (existingAuthUser) {
      // Never change the password of an existing account as part of
      // adding or reactivating a team membership.
      targetUserId = existingAuthUser.id;

      // A user with an active membership cannot be added again.
      const { data: activeMembership, error: activeMembershipError } =
        await admin
          .from("organization_members")
          .select("id, organization_id")
          .eq("user_id", targetUserId)
          .is("deleted_at", null)
          .maybeSingle();

      if (activeMembershipError) {
        console.error(
          "Active membership lookup failed:",
          activeMembershipError.message
        );

        return jsonError(
          "Unable to verify the existing user's organization membership.",
          500
        );
      }

      if (activeMembership) {
        if (activeMembership.organization_id !== organizationId) {
          return jsonError(
            "This email already belongs to another organization.",
            409
          );
        }

        return jsonError(
          "This user is already an active member of your organization.",
          409
        );
      }

      // The user has no active membership. Check for a previously
      // deleted membership in this organization.
      const { data: previousMembership, error: previousMembershipError } =
        await admin
          .from("organization_members")
          .select("id, organization_id, deleted_at, role")
          .eq("user_id", targetUserId)
          .eq("organization_id", organizationId)
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false })
          .limit(1)
          .maybeSingle();

      if (previousMembershipError) {
        console.error(
          "Previous membership lookup failed:",
          previousMembershipError.message
        );

        return jsonError(
          "Unable to verify the user's previous membership.",
          500
        );
      }

      if (!previousMembership) {
        return jsonError(
          "This email is already registered but has no previous membership in your organization. Use the existing account's approved invitation or onboarding flow.",
          409
        );
      }

      // Reactivate the existing membership and apply the selected role.
      // The unique partial indexes protect against conflicting active
      // memberships, including concurrent requests.
      const { data: reactivatedMembership, error: reactivateError } =
        await admin
          .from("organization_members")
          .update({
            deleted_at: null,
            updated_at: new Date().toISOString(),
            role,
          })
          .eq("id", previousMembership.id)
          .eq("organization_id", organizationId)
          .not("deleted_at", "is", null)
          .select("id, user_id, organization_id, role")
          .maybeSingle();

      if (reactivateError) {
        console.error(
          "Membership reactivation failed:",
          reactivateError.message
        );

        return jsonError(
          "Unable to reactivate this membership. Verify that the user does not already have an active membership.",
          409
        );
      }

      if (!reactivatedMembership) {
        return jsonError(
          "The membership could not be reactivated. It may already have changed.",
          409
        );
      }

      // Update the profile name without touching Auth credentials.
      const { error: profileError } = await admin
        .from("profiles")
        .upsert(
          {
            id: targetUserId,
            full_name: fullName,
          },
          { onConflict: "id" }
        );

      if (profileError) {
        console.error(
          "Profile update failed after reactivation:",
          profileError.message
        );

        // Restore the previous membership state so a failed profile update
        // does not leave a partially completed reactivation.
        const { error: rollbackError } = await admin
          .from("organization_members")
          .update({
            deleted_at: previousMembership.deleted_at,
            updated_at: new Date().toISOString(),
            role: previousMembership.role,
          })
          .eq("id", reactivatedMembership.id)
          .eq("organization_id", organizationId)
          .is("deleted_at", null);

        if (rollbackError) {
          console.error(
            "Membership reactivation rollback failed:",
            rollbackError.message
          );
        }

        return jsonError(
          rollbackError
            ? "The profile update failed and membership rollback needs attention. Please contact support."
            : "Unable to update the profile, so the membership reactivation was rolled back. Please try again.",
          500
        );
      }

      return NextResponse.json({
        success: true,
        member: {
          id: targetUserId,
          email,
          fullName,
          role: reactivatedMembership.role,
          organizationId: reactivatedMembership.organization_id,
        },
        reactivated: true,
      });
    }

    // No Auth account exists: create a new one as before.
    const { data: createdUser, error: createUserError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (createUserError || !createdUser.user) {
      console.error(
        "Auth user creation failed:",
        createUserError?.message
      );

      return jsonError(
        "Unable to create the account. Check whether this email is already registered.",
        400
      );
    }

    targetUserId = createdUser.user.id;
    createdUserId = targetUserId;
    createdNewAuthUser = true;

    // Supabase may already have created this profile through the
    // on_auth_user_created trigger. Upsert updates that row or creates it
    // if the trigger did not create one.
    const { error: profileError } = await admin
      .from("profiles")
      .upsert(
        {
          id: targetUserId,
          full_name: fullName,
        },
        { onConflict: "id" }
      );

    if (profileError) {
      console.error("Profile creation failed:", {
        message: profileError.message,
        code: profileError.code,
        details: profileError.details,
        hint: profileError.hint,
      });

      throw new Error("Unable to create the member profile.");
    }

    createdProfile = true;

    const { error: memberError } = await admin
      .from("organization_members")
      .insert({
        organization_id: organizationId,
        user_id: targetUserId,
        role,
      });

    if (memberError) {
      console.error(
        "Organization membership creation failed:",
        memberError.message
      );

      throw new Error("Unable to add the member to the organization.");
    }

    createdMembership = true;
    createdOrganizationId = organizationId;

    return NextResponse.json({
      success: true,
      member: {
        id: targetUserId,
        email,
        fullName,
        role,
        organizationId,
      },
      reactivated: false,
    });
  } catch (error) {
    // Roll back only resources created by this request. Never delete an
    // existing Auth account or unrelated memberships.
    if (createdUserId && createdNewAuthUser) {
      try {
        const admin = createAdminClient();
        let safeToDeleteAuthUser = true;

        if (createdMembership && createdOrganizationId) {
          const { error: membershipCleanupError } = await admin
            .from("organization_members")
            .delete()
            .eq("user_id", createdUserId)
            .eq("organization_id", createdOrganizationId);

          if (membershipCleanupError) {
            safeToDeleteAuthUser = false;
            console.error(
              "Created membership cleanup failed; preserving Auth user to avoid an orphaned membership:",
              membershipCleanupError.message
            );
          }
        }

        if (safeToDeleteAuthUser) {
          const { error: deleteUserError } =
            await admin.auth.admin.deleteUser(createdUserId);

          if (deleteUserError) {
            console.error(
              "Created Auth user cleanup failed:",
              deleteUserError.message
            );
          } else if (createdProfile) {
            const { error: profileCleanupError } = await admin
              .from("profiles")
              .delete()
              .eq("id", createdUserId);

            if (profileCleanupError) {
              console.error(
                "Created profile cleanup failed:",
                profileCleanupError.message
              );
            }
          }
        }
      } catch (cleanupError) {
        console.error("Account cleanup failed.");
      }
    }

    console.error("Create team member failed.");

    return jsonError(
      "Unable to create the team account. Please try again.",
      500
    );
  }
}

