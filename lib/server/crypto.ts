

import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

function getEncryptionKey(): Buffer {
  const rawKey = process.env.OAUTH_TOKEN_ENCRYPTION_KEY;

  if (!rawKey) {
    throw new Error(
      "OAUTH_TOKEN_ENCRYPTION_KEY is not configured."
    );
  }

  const key = Buffer.from(rawKey, "hex");

  if (key.length !== KEY_LENGTH) {
    throw new Error(
      "OAUTH_TOKEN_ENCRYPTION_KEY must be exactly 32 bytes (64 hex characters)."
    );
  }

  return key;
}

export function encryptToken(
  plaintext: string
): {
  ciphertext: string;
  iv: string;
} {
  if (!plaintext) {
    throw new Error("Cannot encrypt an empty token.");
  }

  const key = getEncryptionKey();

  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(
    ALGORITHM,
    key,
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  // Store auth tag together with ciphertext.
  const ciphertextWithTag = Buffer.concat([
    encrypted,
    authTag,
  ]);

  return {
    ciphertext: ciphertextWithTag.toString("base64"),
    iv: iv.toString("base64"),
  };
}

export function decryptToken(
  ciphertext: string,
  iv: string
): string {
  if (!ciphertext || !iv) {
    throw new Error(
      "Ciphertext and IV are required."
    );
  }

  const key = getEncryptionKey();

  const encryptedWithTag = Buffer.from(
    ciphertext,
    "base64"
  );

  const ivBuffer = Buffer.from(
    iv,
    "base64"
  );

  const authTagLength = 16;

  if (
    ivBuffer.length !== IV_LENGTH ||
    encryptedWithTag.length <= authTagLength
  ) {
    throw new Error(
      "Invalid encrypted token format."
    );
  }

  const encrypted = encryptedWithTag.subarray(
    0,
    encryptedWithTag.length - authTagLength
  );

  const authTag = encryptedWithTag.subarray(
    encryptedWithTag.length - authTagLength
  );

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    ivBuffer
  );

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}