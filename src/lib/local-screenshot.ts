import { join } from "node:path";

/** Absolute path for a locally stored Phase 3 PNG. */
export function localScreenshotPath(opts: {
  projectId: string;
  screenId: string;
  rootDir?: string;
}): string {
  const root =
    opts.rootDir ||
    process.env.STORYBOARD_SCREENSHOT_DIR ||
    join(process.cwd(), ".storyboard-screenshots");
  return join(root, opts.projectId, `${opts.screenId}.png`);
}
