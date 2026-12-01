import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/rest";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { extract as tarExtract } from "tar";
import type { Project } from "@prisma/client";

export type InstallationRepo = {
  id: number;
  fullName: string;
  name: string;
  private: boolean;
  defaultBranch: string;
  description: string | null;
  htmlUrl: string;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing ${name}. Set it in .env.local (see .env.example and README).`,
    );
  }
  return value;
}

/** GitHub App private keys in env often use literal \n instead of newlines. */
export function normalizePrivateKey(raw: string): string {
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

export function getGitHubAppSlug(): string {
  return requireEnv("GITHUB_APP_SLUG");
}

export function getConnectGitHubUrl(state?: string): string {
  const slug = getGitHubAppSlug();
  const url = new URL(`https://github.com/apps/${slug}/installations/new`);
  if (state) {
    url.searchParams.set("state", state);
  }
  return url.toString();
}

function createAppOctokit(): Octokit {
  const appId = requireEnv("GITHUB_APP_ID");
  const privateKey = normalizePrivateKey(requireEnv("GITHUB_APP_PRIVATE_KEY"));

  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId,
      privateKey,
    },
  });
}

export async function getInstallationOctokit(
  installationId: string | number,
): Promise<Octokit> {
  const appId = requireEnv("GITHUB_APP_ID");
  const privateKey = normalizePrivateKey(requireEnv("GITHUB_APP_PRIVATE_KEY"));

  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId,
      privateKey,
      installationId: Number(installationId),
    },
  });
}

/** Short-lived installation access token (for archive download headers, etc.). */
export async function createInstallationToken(
  installationId: string | number,
): Promise<string> {
  const appId = requireEnv("GITHUB_APP_ID");
  const privateKey = normalizePrivateKey(requireEnv("GITHUB_APP_PRIVATE_KEY"));
  const auth = createAppAuth({
    appId,
    privateKey,
  });
  const result = await auth({
    type: "installation",
    installationId: Number(installationId),
  });
  return result.token;
}

export async function listInstallationRepos(
  installationId: string | number,
): Promise<InstallationRepo[]> {
  const octokit = await getInstallationOctokit(installationId);

  // Nested under `repositories`; Octokit paginate flattens via OpenAPI metadata.
  const repositories = await octokit.paginate(
    octokit.rest.apps.listReposAccessibleToInstallation,
    { per_page: 100 },
  );

  return repositories.map((repo) => ({
    id: repo.id,
    fullName: repo.full_name,
    name: repo.name,
    private: repo.private,
    defaultBranch: repo.default_branch,
    description: repo.description,
    htmlUrl: repo.html_url,
  }));
}

export async function resolveDefaultBranchSha(
  installationId: string | number,
  repoFullName: string,
  defaultBranch: string,
): Promise<string> {
  const octokit = await getInstallationOctokit(installationId);
  const [owner, repo] = repoFullName.split("/");
  if (!owner || !repo) {
    throw new Error(`Invalid repoFullName: ${repoFullName}`);
  }

  const { data } = await octokit.rest.repos.getCommit({
    owner,
    repo,
    ref: defaultBranch,
  });

  return data.sha;
}

export type RepoArchiveResult = {
  commitSha: string;
  extractDir: string;
  /** Absolute path to the single top-level directory inside the tarball. */
  repoRoot: string;
};

/**
 * Generate an installation token, pin the default branch to a commit SHA,
 * download the GitHub tarball, and extract it to a temp directory.
 *
 * Caller should delete `extractDir` when finished (see `cleanupRepoArchive`).
 */
export async function getRepoArchive(
  project: Pick<Project, "installationId" | "repoFullName" | "defaultBranch">,
): Promise<RepoArchiveResult> {
  const commitSha = await resolveDefaultBranchSha(
    project.installationId,
    project.repoFullName,
    project.defaultBranch,
  );

  const token = await createInstallationToken(project.installationId);
  const [owner, repo] = project.repoFullName.split("/");
  if (!owner || !repo) {
    throw new Error(`Invalid repoFullName: ${project.repoFullName}`);
  }

  const archiveUrl = `https://api.github.com/repos/${owner}/${repo}/tarball/${commitSha}`;
  const response = await fetch(archiveUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "storyboard-app",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "follow",
  });

  if (!response.ok || !response.body) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `Failed to download tarball for ${project.repoFullName}@${commitSha}: ${response.status} ${body}`,
    );
  }

  const extractDir = await mkdtemp(join(tmpdir(), "storyboard-"));
  const tarballPath = join(extractDir, "repo.tar.gz");

  const nodeStream = Readable.fromWeb(
    response.body as import("node:stream/web").ReadableStream,
  );
  await pipeline(nodeStream, createWriteStream(tarballPath));

  await tarExtract({
    file: tarballPath,
    cwd: extractDir,
  });

  // GitHub tarballs unpack to a single top-level folder: owner-repo-shaPrefix
  const { readdir } = await import("node:fs/promises");
  const entries = await readdir(extractDir, { withFileTypes: true });
  const top = entries.find(
    (entry) => entry.isDirectory() && entry.name !== "." && entry.name !== "..",
  );
  if (!top) {
    throw new Error("Tarball did not contain a repository directory");
  }

  return {
    commitSha,
    extractDir,
    repoRoot: join(extractDir, top.name),
  };
}

export async function cleanupRepoArchive(extractDir: string): Promise<void> {
  await rm(extractDir, { recursive: true, force: true });
}

/** Verify the App credentials are present (no network). */
export function assertGitHubAppConfigured(): void {
  requireEnv("GITHUB_APP_ID");
  requireEnv("GITHUB_APP_SLUG");
  normalizePrivateKey(requireEnv("GITHUB_APP_PRIVATE_KEY"));
  createAppOctokit();
}
