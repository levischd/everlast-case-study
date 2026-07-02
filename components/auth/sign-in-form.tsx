"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getSignInErrorMessage } from "@/lib/auth/error-messages";

const signInFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type SignInFormValues = z.infer<typeof signInFormSchema>;

export function SignInForm() {
  const router = useRouter();
  const { signIn } = useAuthActions();
  const form = useForm<SignInFormValues>({
    defaultValues: {
      email: "",
      password: "",
    },
    mode: "onTouched",
    resolver: zodResolver(signInFormSchema),
  });

  async function onSubmit(values: SignInFormValues) {
    try {
      const result = await signIn("password", {
        email: values.email,
        flow: "signIn",
        password: values.password,
      });

      if (result.signingIn) {
        router.replace("/workspace");
        router.refresh();
      }
    } catch (signInError) {
      form.setError("root", {
        message: getSignInErrorMessage(signInError),
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">Sign in</h2>
        <p className="mt-2 text-muted-foreground text-sm">
          Use email and password to sign in.
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <Field
              dirty={fieldState.isDirty}
              invalid={fieldState.invalid}
              name={field.name}
              touched={fieldState.isTouched}
            >
              <FieldLabel htmlFor={field.name}>Email</FieldLabel>
              <Input
                {...field}
                aria-invalid={fieldState.invalid}
                autoComplete="email"
                id={field.name}
                placeholder="you@example.com"
                type="email"
              />
              <FieldError match={!!fieldState.error}>
                {fieldState.error?.message}
              </FieldError>
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <Field
              dirty={fieldState.isDirty}
              invalid={fieldState.invalid}
              name={field.name}
              touched={fieldState.isTouched}
            >
              <FieldLabel htmlFor={field.name}>Password</FieldLabel>
              <Input
                {...field}
                aria-invalid={fieldState.invalid}
                autoComplete="current-password"
                id={field.name}
                type="password"
              />
              <FieldError match={!!fieldState.error}>
                {fieldState.error?.message}
              </FieldError>
            </Field>
          )}
        />
        {form.formState.errors.root?.message ? (
          <p
            className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-destructive-foreground text-xs"
            role="alert"
          >
            {form.formState.errors.root.message}
          </p>
        ) : null}
        <Button disabled={form.formState.isSubmitting} type="submit">
          {form.formState.isSubmitting ? "Working..." : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
