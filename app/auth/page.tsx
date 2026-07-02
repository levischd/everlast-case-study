import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function AuthPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-6 text-foreground">
      <AuthForm />
    </main>
  );
}
