"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const signUpFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

type SignUpFormValues = z.infer<typeof signUpFormSchema>;

export function SignUpForm() {
  const router = useRouter();
  const { signIn } = useAuthActions();
  const form = useForm<SignUpFormValues>({
    defaultValues: {
      email: "",
      password: "",
    },
    mode: "onTouched",
    resolver: zodResolver(signUpFormSchema),
  });

  async function onSubmit(values: SignUpFormValues) {
    try {
      const result = await signIn("password", {
        email: values.email,
        flow: "signUp",
        password: values.password,
      });

      if (result.signingIn) {
        router.replace("/workspace");
        router.refresh();
      }
    } catch (signInError) {
      form.setError("root", {
        message:
          signInError instanceof Error
            ? signInError.message
            : "Could not authenticate.",
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">
          Create account
        </h2>
        <p className="mt-2 text-muted-foreground text-sm">
          Use email and password to create an account.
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
                autoComplete="new-password"
                id={field.name}
                type="password"
              />
              <FieldDescription>Use at least 8 characters.</FieldDescription>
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
          {form.formState.isSubmitting ? "Working..." : "Create account"}
        </Button>
      </form>
    </div>
  );
}
