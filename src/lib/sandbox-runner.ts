import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";

export type SandboxRunRequest = {
  repoDir: string;
  outDir: string;
  jobJsonPath: string;
  /** Override image tag */
  image?: string;
  cpus?: string;
  memory?: string;
  timeoutSec?: number;
};

export type SandboxRunResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

function repoRoot(): string {
  return process.cwd();
}

export function sandboxDockerRunPath(): string {
  return join(repoRoot(), "sandbox", "docker-run.sh");
}

/** True when docker CLI + docker-run.sh are available. */
export async function isSandboxAvailable(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  try {
    await access(sandboxDockerRunPath(), constants.X_OK);
  } catch {
    return {
      ok: false,
      reason: `Missing executable ${sandboxDockerRunPath()}`,
    };
  }

  return await new Promise((resolve) => {
    const child = spawn("docker", ["info"], {
      stdio: ["ignore", "ignore", "pipe"],
      env: process.env,
    });
    let stderr = "";
    child.stderr?.on("data", (c: Buffer) => {
      stderr += c.toString("utf8");
    });
    child.on("error", (err) => {
      resolve({ ok: false, reason: `docker not runnable: ${err.message}` });
    });
    child.on("close", (code) => {
      if (code === 0) resolve({ ok: true });
      else {
        resolve({
          ok: false,
          reason: `docker info failed (exit ${code}): ${stderr.trim() || "is the daemon running?"}`,
        });
      }
    });
  });
}

/**
 * Invoke sandbox/docker-run.sh. Never forwards GitHub tokens — the script
 * explicitly scrubs credential env vars.
 */
export async function runSandboxJob(
  req: SandboxRunRequest,
): Promise<SandboxRunResult> {
  const script = sandboxDockerRunPath();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    // Ensure tokens are blank even if present on the worker.
    GITHUB_TOKEN: "",
    GH_TOKEN: "",
    GITHUB_APP_PRIVATE_KEY: "",
    GITHUB_APP_CLIENT_SECRET: "",
    AUTH_GITHUB_SECRET: "",
    AUTH_SECRET: "",
    DATABASE_URL: "",
    NPM_TOKEN: "",
    NODE_AUTH_TOKEN: "",
  };
  if (req.image) env.STORYBOARD_SANDBOX_IMAGE = req.image;
  if (req.cpus) env.STORYBOARD_SANDBOX_CPUS = req.cpus;
  if (req.memory) env.STORYBOARD_SANDBOX_MEMORY = req.memory;
  if (req.timeoutSec) {
    env.STORYBOARD_SANDBOX_TIMEOUT = String(req.timeoutSec);
  }

  return await new Promise((resolve, reject) => {
    const child = spawn(
      script,
      [req.repoDir, req.outDir, req.jobJsonPath],
      {
        env,
        cwd: repoRoot(),
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (c: Buffer) => {
      stdout += c.toString("utf8");
    });
    child.stderr.on("data", (c: Buffer) => {
      stderr += c.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}
