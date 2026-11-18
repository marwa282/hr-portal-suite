

import { createAdminClient } from "@/lib/supabase/admin";
import { getGoogleAccessToken } from "@/lib/server/google-gmail";

const GMAIL_API =
  "https://gmail.googleapis.com/gmail/v1";

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
];

type GmailHeader = {
  name?: string;
  value?: string;
};

type GmailBody = {
  attachmentId?: string;
  data?: string;
  size?: number;
};

type GmailPart = {
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: GmailBody;
  parts?: GmailPart[];
};

type GmailMessage = {
  id?: string;
  threadId?: string;
  historyId?: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart;
};

type GmailHistory = {
  id?: string;
  messagesAdded?: Array<{
    message?: {
      id?: string;
      threadId?: string;
    };
  }>;
};

type GmailHistoryResponse = {
  history?: GmailHistory[];
  nextPageToken?: string;
  historyId?: string;
};

type GmailMessageListResponse = {
  messages?: Array<{
    id?: string;
    threadId?: string;
  }>;
  nextPageToken?: string;
};

type GmailAttachmentResponse = {
  data?: string;
  size?: number;
};

export type ConnectedGmailAttachment = {
  fileName: string;
  mimeType: string;
  dataBase64: string;
};

export type ConnectedGmailEmail = {
  provider: "GMAIL";
  providerMessageId: string;
  threadId: string | null;

  from: string;
  to: string;
  subject: string;
  body: string;
  receivedAt: string;

  organizationId: string;

  attachments: ConnectedGmailAttachment[];
};

function decodeBase64Url(
  value: string
): Buffer {
  const normalized =
    value
      .replace(/-/g, "+")
      .replace(/_/g, "/");

  const padding =
    normalized.length % 4;

  const padded =
    padding === 0
      ? normalized
      : normalized +
        "=".repeat(4 - padding);

  return Buffer.from(
    padded,
    "base64"
  );
}

function encodeBase64(
  buffer: Buffer
): string {
  return buffer.toString("base64");
}

function getHeader(
  message: GmailMessage,
  name: string
): string {
  const headers =
    message.payload?.headers ||
    [];

  const header =
    headers.find(
      (item) =>
        String(item.name || "")
          .toLowerCase() ===
        name.toLowerCase()
    );

  return String(
    header?.value || ""
  ).trim();
}

function getBodyText(
  part?: GmailPart
): string {
  if (!part) {
    return "";
  }

  const mimeType =
    String(
      part.mimeType || ""
    ).toLowerCase();

  if (
    mimeType ===
      "text/plain" &&
    part.body?.data
  ) {
    return decodeBase64Url(
      part.body.data
    ).toString("utf8");
  }

  if (
    Array.isArray(part.parts)
  ) {
    for (
      const child of part.parts
    ) {
      const text =
        getBodyText(child);

      if (text) {
        return text;
      }
    }
  }

  return "";
}

function isAllowedAttachment(
  part: GmailPart
): boolean {
  const fileName =
    String(
      part.filename || ""
    ).toLowerCase();

  const mimeType =
    String(
      part.mimeType || ""
    ).toLowerCase();

  const extensionMatch =
    ALLOWED_EXTENSIONS.some(
      (extension) =>
        fileName.endsWith(extension)
    );

  const mimeMatch =
    ALLOWED_MIME_TYPES.includes(
      mimeType
    );

  return (
    Boolean(fileName) &&
    Boolean(
      part.body?.attachmentId ||
        part.body?.data
    ) &&
    (extensionMatch ||
      mimeMatch)
  );
}

function collectAttachmentParts(
  part: GmailPart | undefined,
  result: GmailPart[]
) {
  if (!part) {
    return;
  }

  if (
    isAllowedAttachment(part)
  ) {
    result.push(part);
  }

  if (
    Array.isArray(part.parts)
  ) {
    for (
      const child of part.parts
    ) {
      collectAttachmentParts(
        child,
        result
      );
    }
  }
}

async function gmailFetch<T>(
  accessToken: string,
  path: string,
  options?: RequestInit
): Promise<T> {
  const response =
    await fetch(
      `${GMAIL_API}${path}`,
      {
        ...options,

        headers: {
          Authorization:
            `Bearer ${accessToken}`,

          ...(options?.headers ||
            {}),
        },

        cache: "no-store",
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    const errorMessage =
      data?.error?.message ||
      "Gmail API request failed.";

    const error =
      new Error(
        errorMessage
      ) as Error & {
        status?: number;
      };

    error.status =
      response.status;

    throw error;
  }

  return data as T;
}

async function getMessage(
  accessToken: string,
  messageId: string
): Promise<GmailMessage> {
  return gmailFetch<GmailMessage>(
    accessToken,
    `/users/me/messages/${encodeURIComponent(
      messageId
    )}?format=full`
  );
}

async function getAttachment(
  accessToken: string,
  messageId: string,
  attachmentId: string
): Promise<Buffer> {
  const data =
    await gmailFetch<GmailAttachmentResponse>(
      accessToken,
      `/users/me/messages/${encodeURIComponent(
        messageId
      )}/attachments/${encodeURIComponent(
        attachmentId
      )}`
    );

  if (!data.data) {
    throw new Error(
      "Gmail attachment contained no data."
    );
  }

  return decodeBase64Url(
    data.data
  );
}

async function getAttachmentBuffer(
  accessToken: string,
  messageId: string,
  part: GmailPart
): Promise<Buffer> {
  if (
    part.body?.attachmentId
  ) {
    return getAttachment(
      accessToken,
      messageId,
      part.body.attachmentId
    );
  }

  if (
    part.body?.data
  ) {
    return decodeBase64Url(
      part.body.data
    );
  }

  throw new Error(
    "Attachment has no data."
  );
}

async function listNewMessageIds(
  accessToken: string,
  startHistoryId: string
): Promise<{
  messageIds: string[];
  historyId: string | null;
}> {
  const messageIds =
    new Set<string>();

  let pageToken:
    | string
    | undefined;

  let latestHistoryId:
    | string
    | null = null;

  do {
    const params =
      new URLSearchParams({
        startHistoryId,
        historyTypes:
          "messageAdded",
        maxResults: "100",
      });

    if (pageToken) {
      params.set(
        "pageToken",
        pageToken
      );
    }

    const data =
      await gmailFetch<GmailHistoryResponse>(
        accessToken,
        `/users/me/history?${params.toString()}`
      );

    if (
      Array.isArray(data.history)
    ) {
      for (
        const historyItem of
        data.history
      ) {
        if (
          historyItem.id
        ) {
          latestHistoryId =
            historyItem.id;
        }

        for (
          const added of
          historyItem.messagesAdded ||
          []
        ) {
          const id =
            added.message?.id;

          if (id) {
            messageIds.add(id);
          }
        }
      }
    }

    if (data.historyId) {
      latestHistoryId =
        data.historyId;
    }

    pageToken =
      data.nextPageToken;
  } while (pageToken);

  return {
    messageIds: Array.from(messageIds),
    historyId:
      latestHistoryId,
  };
}

async function fullSyncRecentMessages(
  accessToken: string
): Promise<{
  messageIds: string[];
  historyId: string | null;
}> {
  const messageIds =
    new Set<string>();

  let pageToken:
    | string
    | undefined;

  let latestHistoryId:
    | string
    | null = null;

  do {
    const params =
      new URLSearchParams({
        q: "has:attachment newer_than:7d",
        maxResults: "100",
      });

    if (pageToken) {
      params.set(
        "pageToken",
        pageToken
      );
    }

    const data =
      await gmailFetch<GmailMessageListResponse>(
        accessToken,
        `/users/me/messages?${params.toString()}`
      );

    for (
      const message of
      data.messages ||
      []
    ) {
      if (message.id) {
        messageIds.add(
          message.id
        );
      }
    }

    pageToken =
      data.nextPageToken;

  } while (pageToken);

  /*
   * Full sync does not reliably give us a
   * mailbox cursor suitable for the next
   * partial sync from this list alone.
   *
   * Fetching the mailbox profile gives us
   * the current historyId.
   */
  const profile =
    await gmailFetch<{
      historyId?: string;
    }>(
      accessToken,
      "/users/me/profile"
    );

  latestHistoryId =
    profile.historyId ||
    null;

  return {
    messageIds: Array.from(messageIds),
    historyId:
      latestHistoryId,
  };
}

export async function syncOrganizationGmail(
  organizationId: string
): Promise<{
  emails: ConnectedGmailEmail[];
  newHistoryId: string | null;
}> {
  const admin =
    createAdminClient();

  const {
    data: connection,
    error:
      connectionError,
  } = await admin
    .from(
      "organization_email_connections"
    )
    .select(
      "provider, email, status, provider_cursor"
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

  if (connectionError) {
    throw new Error(
      `Could not load Gmail connection: ${connectionError.message}`
    );
  }

  if (!connection) {
    throw new Error(
      "No Gmail connection found."
    );
  }

  if (
    connection.status !==
    "CONNECTED"
  ) {
    throw new Error(
      "Gmail connection is not active."
    );
  }

  const {
    accessToken,
  } =
    await getGoogleAccessToken(
      organizationId
    );

  let messageIds: string[] =
    [];

  let newHistoryId:
    | string
    | null = null;

  const cursor =
    String(
      connection.provider_cursor ||
        ""
    ).trim();

  try {
    if (cursor) {
      const partial =
        await listNewMessageIds(
          accessToken,
          cursor
        );

      messageIds =
        partial.messageIds;

      newHistoryId =
        partial.historyId;
    } else {
      const full =
        await fullSyncRecentMessages(
          accessToken
        );

      messageIds =
        full.messageIds;

      newHistoryId =
        full.historyId;
    }
  } catch (error) {
    const status =
      (
        error as Error & {
          status?: number;
        }
      ).status;

    /*
     * Gmail can return 404 when the stored
     * history cursor is no longer available.
     * Google requires a full synchronization
     * in that case.
     */
    if (status === 404) {
      const full =
        await fullSyncRecentMessages(
          accessToken
        );

      messageIds =
        full.messageIds;

      newHistoryId =
        full.historyId;
    } else {
      throw error;
    }
  }

  const emails:
    ConnectedGmailEmail[] =
    [];

  for (
    const messageId of
    messageIds
  ) {
    const message =
      await getMessage(
        accessToken,
        messageId
      );

    const from =
      getHeader(
        message,
        "From"
      );

    const to =
      getHeader(
        message,
        "To"
      );

    const subject =
      getHeader(
        message,
        "Subject"
      );

    const body =
      getBodyText(
        message.payload
      );

    const receivedAt =
      message.internalDate
        ? new Date(
            Number(
              message.internalDate
            )
          ).toISOString()
        : new Date().toISOString();

    const attachmentParts:
      GmailPart[] = [];

    collectAttachmentParts(
      message.payload,
      attachmentParts
    );

    if (
      attachmentParts.length ===
      0
    ) {
      continue;
    }

    for (
      const part of
      attachmentParts
    ) {
      const buffer =
        await getAttachmentBuffer(
          accessToken,
          messageId,
          part
        );

      if (
        buffer.length ===
        0
      ) {
        continue;
      }

      emails.push({
        provider: "GMAIL",

        providerMessageId:
          messageId,

        threadId:
          message.threadId ||
          null,

        from,

        to,

        subject,

        body,

        receivedAt,

        organizationId,

        attachments: [
          {
            fileName:
              String(
                part.filename ||
                  "attachment"
              ),

            mimeType:
              String(
                part.mimeType ||
                  "application/octet-stream"
              ),

            dataBase64:
              encodeBase64(
                buffer
              ),
          },
        ],
      });
    }
  }

  return {
    emails,

    newHistoryId:
      newHistoryId,
  };
}

export async function markGmailSynced(
  organizationId: string,
  historyId: string | null
) {
  const admin =
    createAdminClient();

  const update: Record<
    string,
    unknown
  > = {
    last_synced_at:
      new Date().toISOString(),

    updated_at:
      new Date().toISOString(),
  };

  if (historyId) {
    update.provider_cursor =
      historyId;
  }

  const {
    error,
  } = await admin
    .from(
      "organization_email_connections"
    )
    .update(update)
    .eq(
      "organization_id",
      organizationId
    )
    .eq(
      "provider",
      "GMAIL"
    );

  if (error) {
    throw new Error(
      `Could not update Gmail sync state: ${error.message}`
    );
  }
}