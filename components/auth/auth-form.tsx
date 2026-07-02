"use client";

import { SignInForm } from "@/components/auth/sign-in-form";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AuthForm() {
  return (
    <Tabs
      className="mx-auto flex w-full max-w-sm flex-col gap-6"
      defaultValue="signIn"
    >
      <TabsList className="w-full">
        <TabsTrigger value="signIn">Sign in</TabsTrigger>
        <TabsTrigger value="signUp">Sign up</TabsTrigger>
      </TabsList>
      <TabsContent className="flex flex-col gap-6" value="signIn">
        <SignInForm />
      </TabsContent>
      <TabsContent className="flex flex-col gap-6" value="signUp">
        <SignUpForm />
      </TabsContent>
    </Tabs>
  );
}
