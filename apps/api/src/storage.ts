import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const bucket = process.env.S3_BUCKET ?? "documents";

const storage = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? "",
    secretAccessKey: process.env.S3_SECRET_KEY ?? "",
  },
});

/**
 * Creates the bucket on first start, so a fresh `docker compose up` needs no manual setup.
 */
export async function ensureBucket() {
  try {
    await storage.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await storage.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

/**
 * Stores a file under `key`.
 * @param key path inside the bucket, e.g. `<ownerId>/<uuid>.pdf`
 * @param body the file's bytes or text
 */
export async function putFile(key: string, body: Uint8Array | string, contentType: string) {
  await storage.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
}

/**
 * Reads a file, or returns null when nothing is stored under `key`.
 * @returns the file's bytes, or null if it does not exist
 */
export async function getFile(key: string): Promise<Uint8Array | null> {
  try {
    const result = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return await result.Body!.transformToByteArray();
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") return null;
    throw error;
  }
}

/**
 * Deletes every file whose key starts with `prefix` (a document's or a version's folder).
 * @param prefix e.g. `<ownerId>/<documentId>/`
 */
export async function deleteFolder(prefix: string) {
  while (true) {
    const listed = await storage.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
    const keys = (listed.Contents ?? []).map((item) => ({ Key: item.Key! }));
    if (keys.length === 0) return;
    await storage.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys } }));
  }
}

/**
 * Where a version's files live: the original PDF and one Markdown checkpoint per converted page.
 * Everything of a document sits under `<ownerId>/<documentId>/`, so deleting it is one folder delete.
 */
export const fileKeys = {
  documentFolder: (ownerId: string, documentId: string) => `${ownerId}/${documentId}/`,
  versionFolder: (ownerId: string, documentId: string, versionId: string) => `${ownerId}/${documentId}/${versionId}/`,
  original: (ownerId: string, documentId: string, versionId: string) =>
    `${ownerId}/${documentId}/${versionId}/original.pdf`,
  page: (fileKey: string, pageNumber: number) => fileKey.replace(/original\.pdf$/, `pages/${pageNumber}.md`),
};
