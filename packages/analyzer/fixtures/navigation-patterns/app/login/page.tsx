import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  if (params.next === "dash") {
    redirect("/dashboard");
  }
  return <main>Login</main>;
}
