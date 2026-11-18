

import { createAdminClient } from "@/lib/supabase/admin";
import { decryptToken } from "@/lib/server/crypto";

const GOOGLE_TOKEN_URL =
  "https://oauth2.googleapis.com/token";

const GOOGLE_GMAIL_API =
  "https://gmail.googleapis.com/gmail/v1";

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  refresh_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleGmailProfile = {
  emailAddress?: string;
  messagesTotal?: number;
  threadsTotal?: number;
  historyId?: string;
};

async function getStoredRefreshToken(
  organizationId: string
): Promise<string> {
  const admin =
    createAdminClient();

  const {
    data,
    error,
  } = await admin
    .from(
      "organization_email_credentials"
    )
    .select(
      "provider, refresh_token_ciphertext, refresh_token_iv"
    )
    .eq(
      "organization_id",
      organizationId
    )
    .eq(
      "provider",
      "GMAIL"
    )
    .maybeSingle();

  if (error) {
    throw new Error(
      `Could not load Google credentials: ${error.message}`
    );
  }

  if (!data) {
    throw new Error(
      "No Google email credentials found."
    );
  }

  if (
    !data.refresh_token_ciphertext ||
    !data.refresh_token_iv
  ) {
    throw new Error(
      "Stored Google refresh token is incomplete."
    );
  }

  return decryptToken(
    data.refresh_token_ciphertext,
    data.refresh_token_iv
  );
}

export async function getGoogleAccessToken(
  organizationId: string
): Promise<{
  accessToken: string;
  expiresAt: number;
}> {
  const clientId =
    process.env.GOOGLE_CLIENT_ID;

  const clientSecret =
    process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId) {
    throw new Error(
      "GOOGLE_CLIENT_ID is not configured."
    );
  }

  if (!clientSecret) {
    throw new Error(
      "GOOGLE_CLIENT_SECRET is not configured."
    );
  }

  const refreshToken =
    await getStoredRefreshToken(
      organizationId
    );

  const body =
    new URLSearchParams({
      client_id:
        clientId,

      client_secret:
        clientSecret,

      refresh_token:
        refreshToken,

      grant_type:
        "refresh_token",
    });

  const response =
    await fetch(
      GOOGLE_TOKEN_URL,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },

        body:
          body.toString(),

        cache: "no-store",
      }
    );

  const data =
    (await response.json()) as GoogleTokenResponse;

  if (
    !response.ok ||
    !data.access_token
  ) {
    const admin =
      createAdminClient();

    await admin
      .from(
        "organization_email_connections"
      )
      .update({
        status: "ERROR",
        updated_at:
          new Date().toISOString(),
      })
      .eq(
        "organization_id",
        organizationId
      )
      .eq(
        "provider",
        "GMAIL"
      );

    throw new Error(
      `Google token refresh failed: ${
        data.error_description ||
        data.error ||
        "Unknown error"
      }`
    );
  }

  const expiresIn =
    Number(
      data.expires_in ?? 3600
    );

  return {
    accessToken:
      data.access_token,

    expiresAt:
      Date.now() +
      expiresIn * 1000,
  };
}

export async function getGoogleGmailProfile(
  organizationId: string
): Promise<GoogleGmailProfile> {
  const {
    accessToken,
  } =
    await getGoogleAccessToken(
      organizationId
    );

  const response =
    await fetch(
      `${GOOGLE_GMAIL_API}/users/me/profile`,
      {
        method: "GET",

        headers: {
          Authorization:
            `Bearer ${accessToken}`,
        },

        cache: "no-store",
      }
    );

  const data =
    (await response.json()) as GoogleGmailProfile & {
      error?: {
        message?: string;
      };
    };

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
        "Unable to read Gmail profile."
    );
  }

  return data;
}