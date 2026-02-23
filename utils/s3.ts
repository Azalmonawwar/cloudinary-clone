// utils/s3.ts
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "crypto";
import s3Client from "../config/s3";

const BUCKET = process.env.S3_BUCKET_NAME!;
const CDN = process.env.CLOUDFRONT_DOMAIN!;
const EXPIRES = parseInt(process.env.S3_PRESIGNED_URL_EXPIRES || "900");

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

// ── Generate presigned upload URL ─────────────────────────────────────────────
export const generatePresignedUrl = async (
  userId: string,
  mimeType: string,
  sizeBytes: number,
) => {
  const ext = ALLOWED_TYPES[mimeType];
  if (!ext) throw new Error(`Unsupported file type: ${mimeType}`);

  const MAX_SIZE = 50 * 1024 * 1024; // 50MB
  if (sizeBytes > MAX_SIZE)
    throw new Error("File too large. Max size is 50MB.");

  // Unique S3 key scoped to user
  const s3Key = `uploads/${userId}/${crypto.randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    ContentType: mimeType,
    StorageClass: "INTELLIGENT_TIERING",
    ServerSideEncryption: "AES256",
    Metadata: {
      "uploaded-by": userId,
      "original-size": sizeBytes.toString(),
    },
  });

  const uploadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: EXPIRES,
  });
  const cdnUrl = `${CDN}/${s3Key}`;

  return { uploadUrl, s3Key, cdnUrl, expiresIn: EXPIRES };
};

// ── Delete from S3 ────────────────────────────────────────────────────────────
export const deleteFromS3 = async (s3Key: string) => {
  await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: s3Key }));
};
