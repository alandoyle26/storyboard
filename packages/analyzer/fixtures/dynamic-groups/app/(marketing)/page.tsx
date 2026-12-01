import Link from "next/link";
export default function MarketingHome() {
  return (
    <main>
      <Link href="/pricing">Pricing</Link>
      <Link href="/dashboard">Dashboard</Link>
      <Link href="/users/42">User 42</Link>
    </main>
  );
}
