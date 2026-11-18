

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  markGmailSynced,
  syncOrganizationGmail,
} from "@/lib/server/google-gmail-sync";

export const runtime = "nodejs";

function isAuthorized(request: NextRequest) {
  const expectedSecret = process.env.EMAIL_SYNC_SECRET;

  if (!expectedSecret) {
    return false;
  }

  const authHeader = request.headers.get("authorization");

  if (!authHeader) {
    return false;
  }

  const [scheme, token] = authHeader.split(" ");

  return scheme === "Bearer" && token === expectedSecret;
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const n8nWebhookUrl =
      process.env.N8N_CONNECTED_EMAIL_WEBHOOK_URL;

    const n8nApiKey = process.env.N8N_API_KEY;

    if (!n8nWebhookUrl) {
      return NextResponse.json(
        {
          error:
            "N8N_CONNECTED_EMAIL_WEBHOOK_URL is not configured.",
        },
        { status: 500 }
      );
    }

    if (!n8nApiKey) {
      return NextResponse.json(
        {
          error: "N8N_API_KEY is not configured.",
        },
        { status: 500 }
      );
    }

    const supabase = createAdminClient();

    const { data: connections, error: connectionsError } =
      await supabase
        .from("organization_email_connections")
        .select(
          "id, organization_id, provider, email, status"
        )
        .eq("provider", "GMAIL")
        .eq("status", "CONNECTED");

    if (connectionsError) {
      console.error(
        "Connected email connections query error:",
        connectionsError
      );

      return NextResponse.json(
        {
          error:
            "Unable to load connected Gmail accounts.",
        },
        { status: 500 }
      );
    }

    if (!connections || connections.length === 0) {
      return NextResponse.json({
        ok: true,
        message: "No connected Gmail accounts found.",
        organizations: 0,
        emailsForwarded: 0,
      });
    }

    let organizationsProcessed = 0;
    let emailsForwarded = 0;

    const results: Array<{
      organization_id: string;
      status: string;
      emails_found?: number;
      emails_forwarded?: number;
      error?: string;
    }> = [];

    for (const connection of connections) {
      const organizationId = connection.organization_id;

      try {
        const { data: organization, error: organizationError } =
          await supabase
            .from("organizations")
            .select("id, slug")
            .eq("id", organizationId)
            .maybeSingle();

        if (organizationError) {
          throw new Error(
            `Organization lookup failed: ${organizationError.message}`
          );
        }

        if (!organization) {
          throw new Error(
            "Organization not found."
          );
        }

        const syncResult =
          await syncOrganizationGmail(organizationId);

        let organizationForwarded = 0;

        for (const email of syncResult.emails) {
          try {
            const formData = new FormData();

            formData.append(
              "email_source",
              "CONNECTED"
            );

            formData.append(
              "provider",
              email.provider
            );

            formData.append(
              "organization_id",
              email.organizationId
            );

            formData.append(
              "organization_slug",
              organization.slug
            );

            formData.append(
              "provider_message_id",
              email.providerMessageId
            );

            formData.append(
              "thread_id",
              email.threadId ?? ""
            );

            formData.append(
              "from",
              email.from
            );

            formData.append(
              "to",
              email.to
            );

            formData.append(
              "original_to",
              email.to
            );

            formData.append(
              "candidate_email",
              email.from
            );

            formData.append(
              "subject",
              email.subject
            );

            formData.append(
              "body",
              email.body
            );

            formData.append(
              "received_at",
              email.receivedAt
            );

            formData.append(
              "attachment_count",
              String(email.attachments.length)
            );

            email.attachments.forEach(
              (attachment, index) => {
                const buffer = Buffer.from(
                  attachment.dataBase64,
                  "base64"
                );

                const blob = new Blob([buffer], {
                  type: attachment.mimeType,
                });

                formData.append(
                  `attachment_${index}`,
                  blob,
                  attachment.fileName
                );

                formData.append(
                  `attachment_${index}_name`,
                  attachment.fileName
                );

                formData.append(
                  `attachment_${index}_mime`,
                  attachment.mimeType
                );
              }
            );

            const response = await fetch(
              n8nWebhookUrl,
              {
                method: "POST",
                headers: {
                  "X-API-Key": n8nApiKey,
                },
                body: formData,
                cache: "no-store",
              }
            );

            if (!response.ok) {
              const responseText =
                await response.text();

              throw new Error(
                `n8n webhook returned ${response.status}: ${responseText}`
              );
            }

            organizationForwarded += 1;
            emailsForwarded += 1;
          } catch (forwardError) {
            console.error(
              `Failed forwarding Gmail message ${email.providerMessageId}:`,
              forwardError
            );

            throw forwardError;
          }
        }

        /*
         * IMPORTANT:
         * Advance the Gmail cursor only after every email
         * from this sync was successfully forwarded to n8n.
         */
        if (syncResult.newHistoryId) {
          await markGmailSynced(
            organizationId,
            syncResult.newHistoryId
          );
        }

        organizationsProcessed += 1;

        results.push({
          organization_id: organizationId,
          status: "SYNCED",
          emails_found: syncResult.emails.length,
          emails_forwarded: organizationForwarded,
        });
      } catch (organizationError) {
        console.error(
          `Gmail sync failed for organization ${organizationId}:`,
          organizationError
        );

        results.push({
          organization_id: organizationId,
          status: "ERROR",
          error:
            organizationError instanceof Error
              ? organizationError.message
              : "Unknown synchronization error.",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      organizations: connections.length,
      organizations_processed: organizationsProcessed,
      emails_forwarded: emailsForwarded,
      results,
    });
  } catch (error) {
    console.error(
      "Connected email sync route error:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to synchronize connected email.",
      },
      { status: 500 }
    );
  }
}