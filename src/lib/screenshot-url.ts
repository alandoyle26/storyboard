/**
 * Resolve a browser-usable screenshot URL.
 * Local Phase 3 storage writes `file://` paths; the viewer serves those
 * through `/api/projects/[id]/screenshots/[screenId]`.
 */

export function browserScreenshotUrl(opts: {
  projectId: string;
  screenId: string;
  screenshotUrl: string | null | undefined;
}): string | null {
  const raw = opts.screenshotUrl?.trim();
  if (!raw) return null;

  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    // Root-relative public assets (e.g. `/demo-analytics/home.png`)
    (raw.startsWith("/") && !raw.startsWith("//"))
  ) {
    return raw;
  }

  // file:// or other local markers → authenticated/public screenshot API
  return `/api/projects/${opts.projectId}/screenshots/${opts.screenId}`;
}
