"use server";
import { redirect } from "next/navigation";

export async function createItem() {
  redirect("/items");
}
