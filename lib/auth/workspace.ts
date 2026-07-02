import "server-only";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { redirect } from "next/navigation";

export async function requireWorkspaceAuthToken(): Promise<string> {
  const token = await convexAuthNextjsToken();

  if (!token) {
    redirect("/auth");
  }

  return token;
}
