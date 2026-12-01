"use client";
import { useRouter } from "next/navigation";
import { createItem } from "./actions/create-item";

export default function Home() {
  const router = useRouter();
  return (
    <main>
      <button type="button" onClick={() => router.push("/dashboard")}>
        Go dashboard
      </button>
      <button type="button" onClick={() => router.replace("/login")}>
        Replace login
      </button>
      <form action={createItem}>
        <button type="submit">Create</button>
      </form>
      <form action="/items">
        <button type="submit">List items</button>
      </form>
    </main>
  );
}
