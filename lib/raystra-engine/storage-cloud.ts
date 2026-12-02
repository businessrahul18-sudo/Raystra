import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export type CloudStorageStatus = {
  primaryBackend: "cloudflare-r2" | "supabase-storage" | "browser-indexeddb";
  r2Configured: boolean;
  supabaseConfigured: boolean;
  freeStorageQuota: string;
  egressPolicy: string;
};

export function getCloudStorageStatus(): CloudStorageStatus {
  const r2Configured = Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

  if (r2Configured) {
    return {
      primaryBackend: "cloudflare-r2",
      r2Configured: true,
      supabaseConfigured,
      freeStorageQuota: "10 GB/month Free (S3-Compatible)",
      egressPolicy: "$0 Egress Bandwidth Fees"
    };
  }
  if (supabaseConfigured) {
    return {
      primaryBackend: "supabase-storage",
      r2Configured: false,
      supabaseConfigured: true,
      freeStorageQuota: "1 GB Free (Signed URLs)",
      egressPolicy: "2 GB/month Free Egress"
    };
  }
  return {
    primaryBackend: "browser-indexeddb",
    r2Configured: false,
    supabaseConfigured: false,
    freeStorageQuota: "Local Browser IndexedDB",
    egressPolicy: "Local Zero-Latency"
  };
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function uploadToCloudflareR2(
  objectKey: string,
  body: Buffer,
  contentType: string
): Promise<{ url: string; backend: "cloudflare-r2" } | null> {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const cleanKey = objectKey.replace(/^\/+/, "");
  const canonicalUri = `/${bucket}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;
  const endpoint = `https://${host}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";
  const payloadHash = sha256Hex(body);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(endpoint, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization
    },
    body: new Uint8Array(body)
  });

  if (!res.ok) {
    console.warn(`Cloudflare R2 upload failed (${res.status}), falling back to Supabase Storage.`);
    return null;
  }

  const publicBase = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  return {
    url: publicBase ? `${publicBase}/${cleanKey}` : endpoint,
    backend: "cloudflare-r2"
  };
}

export async function uploadGameArtifact(
  objectKey: string,
  body: Buffer,
  contentType: string
): Promise<{ url: string; backend: string } | null> {
  const r2Result = await uploadToCloudflareR2(objectKey, body, contentType);
  if (r2Result) return r2Result;

  const url = process.env.SUPABASE_URL?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secret) return null;

  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = "raystra-game-assets";
  const cleanKey = objectKey.replace(/^\/+/, "");

  const { error } = await supabase.storage.from(bucket).upload(cleanKey, body, {
    contentType,
    upsert: true
  });
  if (error) {
    console.warn("Supabase Storage upload warning:", error.message);
    return null;
  }

  const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(cleanKey, 60 * 60 * 24 * 7);
  if (!signed?.signedUrl) return null;

  return { url: signed.signedUrl, backend: "supabase-storage" };
}