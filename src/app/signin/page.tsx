import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

type SearchParams = Promise<{ callbackUrl?: string }>;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth();
  const params = await searchParams;
  if (session?.user) {
    redirect(params.callbackUrl || "/repos");
  }

  const redirectTo = params.callbackUrl || "/repos";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-sm tracking-[0.2em] text-muted uppercase">Storyboard</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        Sign in with GitHub
      </h1>
      <p className="mt-3 text-muted">
        Auth.js + GitHub OAuth. Set{" "}
        <code className="font-mono text-accent">AUTH_GITHUB_ID</code> and{" "}
        <code className="font-mono text-accent">AUTH_GITHUB_SECRET</code> (see{" "}
        <code className="font-mono">.env.example</code>).
      </p>

      <form
        className="mt-8"
        action={async () => {
          "use server";
          await signIn("github", { redirectTo });
        }}
      >
        <button
          type="submit"
          className="w-full rounded-md bg-accent px-5 py-3 text-sm font-medium text-background"
        >
          Continue with GitHub
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        After sign-in, use Connect GitHub to install the Storyboard App and
        capture <code className="font-mono">installation_id</code>.
      </p>

      <Link href="/" className="mt-10 text-sm text-muted underline">
        Back to home
      </Link>
    </main>
  );
}
