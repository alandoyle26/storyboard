import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, after } from "node:test";
import {
  parseEnvExample,
  collectProcessEnvKeys,
  generateEnvLocal,
  placeholderForEnvKey,
} from "./env";

describe("parseEnvExample", () => {
  it("parses keys and quoted values", () => {
    const parsed = parseEnvExample(
      ['# comment', 'FOO=bar', 'BAZ="qux"', "export QUX=1", ""].join("\n"),
    );
    assert.deepEqual(parsed, { FOO: "bar", BAZ: "qux", QUX: "1" });
  });
});

describe("generateEnvLocal", () => {
  const dirs: string[] = [];
  after(async () => {
    await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
  });

  it("merges .env.example and process.env references with placeholders", async () => {
    const root = await mkdtemp(join(tmpdir(), "sb-env-"));
    dirs.push(root);
    await mkdir(join(root, "app"), { recursive: true });
    await writeFile(
      join(root, ".env.example"),
      "DATABASE_URL=postgresql://x\nMY_API_KEY=secret-token-here\n",
    );
    await writeFile(
      join(root, "app", "page.tsx"),
      'export default function Page() { return process.env.CUSTOM_FLAG; }\n',
    );

    const keys = collectProcessEnvKeys(root);
    assert.ok(keys.includes("CUSTOM_FLAG"));

    const generated = generateEnvLocal(root);
    assert.ok(generated.keys.includes("CUSTOM_FLAG"));
    assert.ok(generated.keys.includes("DATABASE_URL"));
    assert.ok(generated.keys.includes("MY_API_KEY"));
    assert.match(generated.content, /CUSTOM_FLAG=storyboard-placeholder-custom_flag/);
    assert.match(generated.content, /MY_API_KEY=storyboard-placeholder-my_api_key/);
    assert.doesNotMatch(generated.content, /secret-token-here/);
    assert.ok(!generated.content.includes("ghp_"));
  });

  it("uses known placeholders for auth/db keys", () => {
    assert.equal(placeholderForEnvKey("AUTH_SECRET"), "storyboard-sandbox-placeholder-secret-not-real");
    assert.match(placeholderForEnvKey("DATABASE_URL"), /^postgresql:/);
  });
});
