

import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptToken } from "@/lib/server/crypto";

const GOOGLE_TOKEN_URL =
  "https://oauth2.googleapis.com/token";

const GOOGLE_PROFILE_URL =
  "https://gmail.googleapis.com/gmail/v1/users/me/profile";

const GOOGLE_REDIRECT_URI =
  "http://localhost:3000/api/integrations/google/callback";

const GOOGLE_SCOPE =
  "https://www.googleapis.com/auth/gmail.readonly";

function errorRedirect(
  request: NextRequest,
  code: string
) {
  const url =
    new URL(
      "/company",
      request.url
    );

  url.searchParams.set(
    "email",
    "error"
  );

  url.searchParams.set(
    "code",
    code
  );

  return NextResponse.redirect(url);
}

export async function GET(
  request: NextRequest
) {
  try {
    // -----------------------------------------
    // 1. Read OAuth response
    // -----------------------------------------

    const searchParams =
      request.nextUrl.searchParams;

    const code =
      searchParams.get("code");

    const state =
      searchParams.get("state");

    const googleError =
      searchParams.get("error");

    // User denied access
    if (googleError) {
      console.error(
        "Google OAuth error:",
        googleError
      );

      return errorRedirect(
        request,
        "google_denied"
      );
    }

    if (!code || !state) {
      return errorRedirect(
        request,
        "missing_oauth_response"
      );
    }

    // -----------------------------------------
    // 2. Validate OAuth state
    // -----------------------------------------

    const storedState =
      request.cookies.get(
        "cvscan_google_oauth_state"
      )?.value;

    if (
      !storedState ||
      storedState !== state
    ) {
      console.error(
        "Google OAuth state mismatch."
      );

      return errorRedirect(
        request,
        "state_mismatch"
      );
    }

    // -----------------------------------------
    // 3. Get authenticated Supabase user
    // -----------------------------------------

    const supabase =
      await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return errorRedirect(
        request,
        "not_authenticated"
      );
    }

    // -----------------------------------------
    // 4. Get organization membership
    // -----------------------------------------

    const {
      data: membership,
      error: membershipError,
    } = await supabase
      .from("organization_members")
      .select(
        "organization_id, role"
      )
      .eq(
        "user_id",
        user.id
      )
      .is(
        "deleted_at",
        null
      )
      .maybeSingle();

    if (
      membershipError ||
      !membership
    ) {
      console.error(
        "OAuth membership error:",
        membershipError
      );

      return errorRedirect(
        request,
        "organization_not_found"
      );
    }

    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return errorRedirect(
        request,
        "forbidden"
      );
    }

    // -----------------------------------------
    // 5. Validate Google OAuth configuration
    // -----------------------------------------

    const clientId =
      process.env.GOOGLE_CLIENT_ID;

    const clientSecret =
      process.env.GOOGLE_CLIENT_SECRET;

    if (
      !clientId ||
      !clientSecret
    ) {
      console.error(
        "Google OAuth credentials are missing."
      );

      return errorRedirect(
        request,
        "google_config_missing"
      );
    }

    // -----------------------------------------
    // 6. Exchange authorization code
    // -----------------------------------------

    const tokenBody =
      new URLSearchParams({
        code,

        client_id:
          clientId,

        client_secret:
          clientSecret,

        redirect_uri:
          GOOGLE_REDIRECT_URI,

        grant_type:
          "authorization_code",
      });

    const tokenResponse =
      await fetch(
        GOOGLE_TOKEN_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/x-www-form-urlencoded",
          },

          body:
            tokenBody.toString(),

          cache: "no-store",
        }
      );

    const tokenData =
      await tokenResponse.json();

    if (
      !tokenResponse.ok
    ) {
      console.error(
        "Google token exchange failed:",
        tokenData
      );

      return errorRedirect(
        request,
        "token_exchange_failed"
      );
    }

    const accessToken =
      tokenData.access_token;

    const newRefreshToken =
      tokenData.refresh_token;

    if (!accessToken) {
      console.error(
        "Google did not return an access token."
      );

      return errorRedirect(
        request,
        "missing_access_token"
      );
    }

    // -----------------------------------------
    // 7. Get connected Gmail address
    // -----------------------------------------

    const profileResponse =
      await fetch(
        GOOGLE_PROFILE_URL,
        {
          method: "GET",

          headers: {
            Authorization:
              `Bearer ${accessToken}`,
          },

          cache: "no-store",
        }
      );

    const profileData =
      await profileResponse.json();

    if (
      !profileResponse.ok
    ) {
      console.error(
        "Failed to get Gmail profile:",
        profileData
      );

      return errorRedirect(
        request,
        "gmail_profile_failed"
      );
    }

    const emailAddress =
      String(
        profileData.emailAddress ||
          ""
      )
        .trim()
        .toLowerCase();

    if (!emailAddress) {
      return errorRedirect(
        request,
        "gmail_email_missing"
      );
    }

    // -----------------------------------------
    // 8. Create privileged server client
    // -----------------------------------------

    const admin =
      createAdminClient();

    // -----------------------------------------
    // 9. If Google does not return a new
    //    refresh token, preserve the old one
    // -----------------------------------------

    let refreshToken =
      newRefreshToken;

    if (!refreshToken) {
      const {
        data: existingCredentials,
        error:
          credentialsReadError,
      } = await admin
        .from(
          "organization_email_credentials"
        )
        .select(
          "refresh_token_ciphertext, refresh_token_iv"
        )
        .eq(
          "organization_id",
          membership.organization_id
        )
        .maybeSingle();

      if (
        credentialsReadError
      ) {
        console.error(
          "Existing credentials read error:",
          credentialsReadError
        );

        return errorRedirect(
          request,
          "credentials_read_failed"
        );
      }

      if (
        !existingCredentials
          ?.refresh_token_ciphertext ||
        !existingCredentials
          ?.refresh_token_iv
      ) {
        return errorRedirect(
          request,
          "refresh_token_missing"
        );
      }

      // Keep the already stored encrypted
      // refresh token untouched.
    }

    // -----------------------------------------
    // 10. Encrypt new refresh token
    // -----------------------------------------

    let encryptedRefreshToken:
      | {
          ciphertext: string;
          iv: string;
        }
      | null = null;

    if (refreshToken) {
      encryptedRefreshToken =
        encryptToken(
          refreshToken
        );
    }

    // -----------------------------------------
    // 11. Save OAuth credentials
    // -----------------------------------------

    if (
      encryptedRefreshToken
    ) {
      const {
        error:
          credentialsUpsertError,
      } = await admin
        .from(
          "organization_email_credentials"
        )
        .upsert(
          {
            organization_id:
              membership.organization_id,

            provider:
              "GMAIL",

            refresh_token_ciphertext:
              encryptedRefreshToken.ciphertext,

            refresh_token_iv:
              encryptedRefreshToken.iv,

            updated_at:
              new Date().toISOString(),
          },
          {
            onConflict:
              "organization_id",
          }
        );

      if (
        credentialsUpsertError
      ) {
        console.error(
          "Credentials save error:",
          credentialsUpsertError
        );

        return errorRedirect(
          request,
          "credentials_save_failed"
        );
      }
    }

    // -----------------------------------------
    // 12. Save connection metadata
    // -----------------------------------------

    const grantedScopes =
      typeof tokenData.scope ===
      "string"
        ? tokenData.scope
            .split(" ")
            .map(
              (scope: string) =>
                scope.trim()
            )
            .filter(Boolean)
        : [
            GOOGLE_SCOPE,
          ];

    const {
      error:
        connectionUpsertError,
    } = await admin
      .from(
        "organization_email_connections"
      )
      .upsert(
        {
          organization_id:
            membership.organization_id,

          provider:
            "GMAIL",

          email:
            emailAddress,

          status:
            "CONNECTED",

          provider_account_id:
            emailAddress,

          display_name:
            emailAddress,

          scopes:
            grantedScopes,

          connected_at:
            new Date().toISOString(),

          last_synced_at:
            null,
          provider_cursor:
            profileData.historyId ||
             
            null,

          updated_at:
            new Date().toISOString(),
        },
        {
          onConflict:
            "organization_id",
        }
      );

    if (
      connectionUpsertError
    ) {
      console.error(
        "Connection save error:",
        connectionUpsertError
      );

      return errorRedirect(
        request,
        "connection_save_failed"
      );
    }

    // -----------------------------------------
    // 13. Mark OAuth state cookie as consumed
    // -----------------------------------------

    const successUrl =
      new URL(
        "/company",
        request.url
      );

    successUrl.searchParams.set(
      "email",
      "connected"
    );

    const response =
      NextResponse.redirect(
        successUrl
      );

    response.cookies.set(
      "cvscan_google_oauth_state",
      "",
      {
        httpOnly: true,

        secure:
          process.env.NODE_ENV ===
          "production",

        sameSite: "lax",

        maxAge: 0,

        path: "/",
      }
    );

    return response;
  } catch (error) {
    console.error(
      "Google OAuth callback error:",
      error
    );

    return errorRedirect(
      request,
      "callback_failed"
    );
  }
}