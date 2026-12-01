import Link from "next/link";
import { auth } from "@/auth";

export default async function HomePage() {
  const session = await auth();
  const signedIn = Boolean(session?.user);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <p className="text-sm tracking-[0.2em] text-muted uppercase">
          Storyboard
        </p>
        <Link
          href={signedIn ? "/repos" : "/signin"}
          className="rounded-md border border-line bg-panel px-4 py-2 text-sm text-foreground transition hover:border-accent"
        >
          {signedIn ? "Repos" : "Sign in"}
        </Link>
      </header>

      <section className="mt-24 flex flex-1 flex-col justify-center gap-8 pb-24">
        <h1 className="max-w-3xl text-5xl leading-tight font-semibold tracking-tight md:text-6xl">
          See your app as a storyboard.
        </h1>
        <p className="max-w-2xl text-lg text-muted">
          Connect a GitHub Next.js repo. We map real navigation from the code
          and fill each frame with a real screenshot of the running app.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={signedIn ? "/api/github/connect" : "/signin"}
            className="rounded-md bg-accent px-5 py-3 text-sm font-medium text-background"
          >
            Connect GitHub
          </Link>
          <Link
            href={signedIn ? "/repos" : "/signin"}
            className="rounded-md border border-line px-5 py-3 text-sm text-foreground"
          >
            Browse repos
          </Link>
        </div>
      </section>
    </main>
  );
}
