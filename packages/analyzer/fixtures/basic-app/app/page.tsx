import Link from "next/link";
import { Nav } from "../components/Nav";

export default function Home() {
  return (
    <main>
      <Nav />
      <h1>Home</h1>
      <Link href="/about">About</Link>
      <a href="/contact">Contact</a>
      <a href="https://example.com">External</a>
    </main>
  );
}
