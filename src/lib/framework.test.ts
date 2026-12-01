import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { detectFramework } from "./framework";

async function makeRepo(
  files: Record<string, string>,
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "sb-fw-"));
  for (const [relative, contents] of Object.entries(files)) {
    const full = join(root, relative);
    await mkdir(join(full, ".."), { recursive: true });
    await writeFile(full, contents);
  }
  return root;
}

test("detects next app router with app/", async () => {
  const root = await makeRepo({
    "package.json": JSON.stringify({ dependencies: { next: "15.0.0" } }),
    "app/page.tsx": "export default function Page() { return null }",
  });
  const result = await detectFramework(root);
  assert.equal(result.framework, "next-app-router");
  assert.equal(result.hasNextDependency, true);
  assert.equal(result.hasAppDir, true);
});

test("detects next app router with src/app/", async () => {
  const root = await makeRepo({
    "package.json": JSON.stringify({
      devDependencies: { next: "15.0.0" },
    }),
    "src/app/page.tsx": "export default function Page() { return null }",
  });
  const result = await detectFramework(root);
  assert.equal(result.framework, "next-app-router");
});

test("rejects repo without next dependency", async () => {
  const root = await makeRepo({
    "package.json": JSON.stringify({ dependencies: { react: "19.0.0" } }),
    "app/page.tsx": "export default function Page() { return null }",
  });
  const result = await detectFramework(root);
  assert.equal(result.framework, "unsupported");
  assert.equal(result.hasAppDir, true);
  assert.equal(result.hasNextDependency, false);
});

test("rejects repo without app directory", async () => {
  const root = await makeRepo({
    "package.json": JSON.stringify({ dependencies: { next: "15.0.0" } }),
    "pages/index.tsx": "export default function Page() { return null }",
  });
  const result = await detectFramework(root);
  assert.equal(result.framework, "unsupported");
  assert.equal(result.hasNextDependency, true);
  assert.equal(result.hasAppDir, false);
});
