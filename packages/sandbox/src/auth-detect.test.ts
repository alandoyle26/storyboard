import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { detectAuthWalls, looksLikeAuthRedirect } from "./auth-detect";

describe("detectAuthWalls", () => {
  const dirs: string[] = [];
  after(async () => {
    await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
  });

  it("finds NextAuth and middleware login signals", async () => {
    const root = await mkdtemp(join(tmpdir(), "sb-auth-"));
    dirs.push(root);
    await mkdir(join(root, "app"), { recursive: true });
    await writeFile(
      join(root, "app", "page.tsx"),
      'import { getServerSession } from "next-auth";\nexport default async function Page() { await getServerSession(); return null; }\n',
    );
    await writeFile(
      join(root, "middleware.ts"),
      'import { NextResponse } from "next/server";\nexport function middleware() { return NextResponse.redirect(new URL("/login", "http://x")); }\n',
    );

    const signals = detectAuthWalls(root);
    assert.ok(signals.some((s) => s.kind === "nextauth"));
    assert.ok(signals.some((s) => s.kind === "middleware-login"));
  });
});

describe("looksLikeAuthRedirect", () => {
  it("detects login bounce", () => {
    assert.equal(
      looksLikeAuthRedirect("/dashboard", "http://127.0.0.1:3000/login"),
      true,
    );
    assert.equal(
      looksLikeAuthRedirect("/login", "http://127.0.0.1:3000/login"),
      false,
    );
    assert.equal(
      looksLikeAuthRedirect("/about", "http://127.0.0.1:3000/about"),
      false,
    );
  });
});
