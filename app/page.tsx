import { isAuthenticatedNextjs } from "@convex-dev/auth/nextjs/server";
import { redirect } from "next/navigation";

export default async function Page() {
  const isAuthenticated = await isAuthenticatedNextjs();

  redirect(isAuthenticated ? "/workspace" : "/auth");
}
