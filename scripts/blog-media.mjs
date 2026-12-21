import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { del, put } from "@vercel/blob";
import { fileTypeFromFile } from "file-type";
import postgres from "postgres";

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const formats = {
  "image/jpeg": { kind: "image", ext: "jpg", max: 10 * 1024 ** 2 },
  "image/png": { kind: "image", ext: "png", max: 10 * 1024 ** 2 },
  "image/webp": { kind: "image", ext: "webp", max: 10 * 1024 ** 2 },
  "video/mp4": { kind: "video", ext: "mp4", max: 80 * 1024 ** 2 },
  "video/webm": { kind: "video", ext: "webm", max: 80 * 1024 ** 2 },
};

class InputError extends Error {}
const [slug, filename, label, transcriptFile] = process.argv.slice(2);
const url = process.env.BLOG_DATABASE_ADMIN_URL;
if (!url || !process.env.BLOB_READ_WRITE_TOKEN || !slug || slug.length > 100 || !slugPattern.test(slug)
    || !filename || !label?.trim() || label.length > 500) {
  console.error('Use private authoring credentials and run: npm run blog:media -- <draft-slug> <file> "<alt text or video label>" [transcript.txt]');
  process.exit(2);
}

const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 5 });
let uploadedPath;
try {
  const file = await stat(filename);
  if (!file.isFile() || file.size < 1 || file.size > 80 * 1024 ** 2) throw new InputError("Choose a regular media file up to 80 MiB.");
  const detected = await fileTypeFromFile(filename);
  const format = formats[detected?.mime];
  if (!format || file.size > format.max) throw new InputError("Use JPEG, PNG, or WebP up to 10 MiB, or MP4/WebM up to 80 MiB.");
  let transcript;
  if (format.kind === "video") {
    if (!transcriptFile) throw new InputError("Provide a transcript file for the video. For silent demos, describe the visible actions.");
    const details = await stat(transcriptFile);
    if (!details.isFile() || details.size > 32000) throw new InputError("Use a plain-text transcript file up to 32 KB.");
    transcript = (await readFile(transcriptFile, "utf8")).trim();
    if (!transcript || transcript.length > 8000) throw new InputError("The transcript must be between 1 and 8,000 characters.");
  }

  const [draft] = await sql`SELECT slug FROM portfolio_blog_posts
    WHERE slug = ${slug} AND published_at IS NULL
      AND jsonb_array_length(COALESCE(content->'media', '[]'::jsonb)) < 8`;
  if (!draft) throw new InputError("Use an unpublished draft with fewer than eight attachments.");

  const id = randomUUID();
  const pathname = `blog/${slug}/${id}.${format.ext}`;
  const blob = await put(pathname, createReadStream(filename), {
    access: "private", contentType: detected.mime, multipart: file.size > 5 * 1024 ** 2,
    addRandomSuffix: false, allowOverwrite: false,
  });
  uploadedPath = blob.pathname;
  const media = { id, pathname: uploadedPath, kind: format.kind, label: label.trim(), ...(transcript ? { transcript } : {}) };
  const result = await sql`UPDATE portfolio_blog_posts
    SET content = jsonb_set(content, '{media}', COALESCE(content->'media','[]'::jsonb) || ${sql.json([media])})
    WHERE slug = ${slug} AND published_at IS NULL
      AND jsonb_array_length(COALESCE(content->'media', '[]'::jsonb)) < 8 RETURNING slug`;
  if (!result.length) {
    await del(uploadedPath);
    uploadedPath = undefined;
    throw new InputError("The draft became unavailable or reached the attachment limit; no attachment was saved.");
  }
  uploadedPath = undefined;
  console.log(`Private ${format.kind} attached to ${slug}. It is not visible until the post is published.`);
} catch (error) {
  console.error(error instanceof InputError ? error.message : "Could not finish attaching the media.");
  if (uploadedPath) console.error(`Check database and Blob storage for ${uploadedPath} before retrying.`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 3 });
}
