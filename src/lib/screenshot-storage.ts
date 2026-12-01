import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Persist a PNG. When object storage is not configured, write under
 * `.storyboard-screenshots/` and return a file:// URL (fine for local/dev).
 */
export async function storeScreenshotPng(opts: {
  projectId: string;
  screenId: string;
  bytes: Buffer;
}): Promise<{ url: string; storage: "local" | "configured" }> {
  // Future: if SUPABASE_URL / S3_* are set, upload there instead.
  const configured =
    Boolean(process.env.SCREENSHOT_STORAGE_BUCKET) ||
    Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (configured && process.env.SCREENSHOT_STORAGE_DIR) {
    // Placeholder for configured storage: still write locally under the configured dir.
    const root = process.env.SCREENSHOT_STORAGE_DIR;
    const dir = join(root, opts.projectId);
    await mkdir(dir, { recursive: true });
    const filePath = join(dir, `${opts.screenId}.png`);
    await writeFile(filePath, opts.bytes);
    return { url: pathToFileURL(filePath).href, storage: "configured" };
  }

  const root =
    process.env.STORYBOARD_SCREENSHOT_DIR ||
    join(process.cwd(), ".storyboard-screenshots");
  const dir = join(root, opts.projectId);
  await mkdir(dir, { recursive: true });
  const filePath = join(dir, `${opts.screenId}.png`);
  await writeFile(filePath, opts.bytes);
  return { url: pathToFileURL(filePath).href, storage: "local" };
}
