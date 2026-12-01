#!/usr/bin/env node
/**
 * Playwright screenshot loop for each screen in /work/out/job.json.
 * Blocks non-localhost routes. Writes results.json + PNGs under /work/out.
 */
import { createWriteStream, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "playwright";

const OUT = process.env.OUT_DIR || "/work/out";
const REPO = process.env.REPO_DIR || "/work/repo";
const jobPath = process.env.JOB_PATH || join(OUT, "job.json");

function isLoopback(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1"
  );
}

function defaultParam(name) {
  const named = {
    id: "1",
    slug: "example",
    uuid: "00000000-0000-4000-8000-000000000001",
    userId: "1",
    orgId: "1",
    teamId: "1",
    projectId: "1",
  };
  if (named[name]) return named[name];
  const lower = name.toLowerCase();
  if (lower === "id" || lower.endsWith("id")) return "1";
  return "example";
}

function resolveConcretePath(routePath) {
  if (!routePath || routePath === "/") return "/";
  if (routePath.startsWith("/__") || routePath === "__middleware__") return routePath;
  const raw = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const parts = raw.split("/").filter(Boolean);
  const out = [];
  for (const part of parts) {
    const optional = part.match(/^\[\[(\.\.\.)?([^\]]+)\]\]$/);
    if (optional) {
      out.push(defaultParam(optional[2]));
      continue;
    }
    const dyn = part.match(/^\[(\.\.\.)?([^\]]+)\]$/);
    if (dyn) {
      out.push(defaultParam(dyn[2]));
      continue;
    }
    out.push(part);
  }
  return "/" + out.join("/");
}

function isScreenshotable(routePath, kind) {
  if (routePath === "__middleware__") {
    return { ok: false, reason: "Middleware is not a navigable screen" };
  }
  if (kind === "state") {
    return {
      ok: false,
      reason: "State variants (loading/error/not-found) are skipped in v1 screenshots",
    };
  }
  if (kind === "overlay") {
    return {
      ok: false,
      reason: "Overlay/intercepting routes are skipped in v1 screenshots",
    };
  }
  return { ok: true };
}

function looksLikeAuthRedirect(requestedPath, finalUrl) {
  let finalPath;
  try {
    finalPath = new URL(finalUrl).pathname;
  } catch {
    finalPath = finalUrl;
  }
  const loginish = /^\/(login|signin|sign-in|auth|api\/auth)(\/|$)/i;
  if (!loginish.test(finalPath)) return false;
  const req = requestedPath.split("?")[0] || "/";
  return req !== finalPath && !loginish.test(req);
}

function isBlankPngBuffer(buf) {
  // Very cheap heuristic: tiny files are suspicious; real blank check is pixel-based below.
  return !buf || buf.length < 800;
}

async function nearlyBlankPage(page) {
  try {
    return await page.evaluate(() => {
      const body = document.body;
      if (!body) return true;
      const text = (body.innerText || "").trim();
      if (text.length > 20) return false;
      const bg = getComputedStyle(body).backgroundColor;
      return text.length === 0 || bg === "rgb(255, 255, 255)" || bg === "rgba(0, 0, 0, 0)";
    });
  } catch {
    return false;
  }
}

async function hasNextErrorOverlay(page) {
  try {
    return await page.evaluate(() => {
      const text = document.body?.innerText || "";
      if (/Application error:/i.test(text)) return true;
      if (/Unhandled Runtime Error/i.test(text)) return true;
      if (/next-error-overlay|__next-build-error/i.test(document.documentElement?.innerHTML || "")) {
        return true;
      }
      return false;
    });
  } catch {
    return false;
  }
}

mkdirSync(join(OUT, "screenshots"), { recursive: true });

if (!existsSync(jobPath)) {
  writeFileSync(
    join(OUT, "results.json"),
    JSON.stringify(
      { results: [], appStartError: null, installError: null, error: `Missing job file: ${jobPath}` },
      null,
      2,
    ),
  );
  process.exit(1);
}

const job = JSON.parse(readFileSync(jobPath, "utf8"));
const baseUrl = (job.baseUrl || "http://127.0.0.1:3000").replace(/\/$/, "");
const viewport = job.viewport || { width: 1280, height: 800 };
const settleMs = Number(job.settleMs ?? 500);
const screens = Array.isArray(job.screens) ? job.screens : [];

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const results = [];

try {
  for (const screen of screens) {
    const routePath = screen.routePath || "/";
    const kind = screen.kind || "page";
    const screenId = screen.id || routePath;
    const gate = isScreenshotable(routePath, kind);
    const concretePath = resolveConcretePath(routePath);
    const concreteUrl =
      concretePath.startsWith("/__") || concretePath === "__middleware__"
        ? `${baseUrl}/`
        : `${baseUrl}${concretePath === "/" ? "/" : concretePath}`;

    if (!gate.ok) {
      results.push({
        screenId,
        routePath,
        concreteUrl,
        renderStatus: "blocked",
        renderError: gate.reason,
        screenshotRelativePath: null,
      });
      continue;
    }

    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    // Block or stub anything that is not localhost.
    await page.route("**/*", async (route) => {
      const req = route.request();
      let url;
      try {
        url = new URL(req.url());
      } catch {
        await route.abort();
        return;
      }
      if (url.protocol === "data:" || url.protocol === "blob:") {
        await route.continue();
        return;
      }
      if (isLoopback(url.hostname)) {
        await route.continue();
        return;
      }
      // Stub XHR/fetch; abort document navigations / assets to third parties.
      const rt = req.resourceType();
      if (rt === "xhr" || rt === "fetch") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "{}",
        });
        return;
      }
      await route.abort("blockedbyclient");
    });

    let renderStatus = "ok";
    let renderError = null;
    let finalUrl = concreteUrl;
    let httpStatus = 0;
    let screenshotRelativePath = null;

    try {
      const response = await page.goto(concreteUrl, {
        waitUntil: "networkidle",
        timeout: 45_000,
      });
      httpStatus = response?.status() ?? 0;
      finalUrl = page.url();
      await page.waitForTimeout(settleMs);

      // Hide common cookie banners / Next.js dev indicators when present.
      await page.addStyleTag({
        content: `
          #__next-build-watcher, nextjs-portal, [data-nextjs-toast],
          #cookie-banner, .cookie-banner, #onetrust-banner-sdk { display: none !important; }
        `,
      }).catch(() => {});

      if (httpStatus >= 400) {
        renderStatus = "error";
        renderError = `HTTP ${httpStatus}`;
      } else if (await hasNextErrorOverlay(page)) {
        renderStatus = "error";
        renderError = "Next.js error overlay detected";
      } else if (looksLikeAuthRedirect(concretePath, finalUrl)) {
        renderStatus = "blocked";
        renderError = `Redirected to auth wall: ${finalUrl}`;
      } else {
        try {
          const finalPath = new URL(finalUrl).pathname;
          if (finalPath !== concretePath && concretePath !== "/") {
            // Soft redirect to a different app route
            if (!looksLikeAuthRedirect(concretePath, finalUrl)) {
              renderStatus = "redirected";
              renderError = `Redirected to ${finalPath}`;
            }
          }
        } catch {
          /* ignore */
        }
      }

      if (await nearlyBlankPage(page) && renderStatus === "ok") {
        renderStatus = "error";
        renderError = "Blank or empty page";
      }

      const rel = join("screenshots", `${screenId.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`);
      const abs = join(OUT, rel);
      mkdirSync(dirname(abs), { recursive: true });
      await page.screenshot({ path: abs, fullPage: true, type: "png" });
      screenshotRelativePath = rel.replace(/\\/g, "/");

      // Optional tiny-file check
      try {
        const { readFileSync: rf, statSync } = await import("node:fs");
        if (statSync(abs).size < 200 && renderStatus === "ok") {
          renderStatus = "error";
          renderError = "Screenshot file suspiciously small";
        }
        void rf;
      } catch {
        /* ignore */
      }
    } catch (err) {
      renderStatus = "error";
      renderError = err instanceof Error ? err.message : String(err);
    } finally {
      await context.close();
    }

    results.push({
      screenId,
      routePath,
      concreteUrl,
      renderStatus,
      renderError,
      screenshotRelativePath,
      finalUrl,
      httpStatus,
    });
  }
} finally {
  await browser.close();
}

const output = {
  results,
  appStartError: null,
  installError: null,
  repo: REPO,
};
writeFileSync(join(OUT, "results.json"), JSON.stringify(output, null, 2));
console.log(`Wrote ${results.length} screenshot results`);
