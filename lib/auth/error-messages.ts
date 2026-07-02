const SIGN_IN_ERROR_MESSAGES: readonly {
  match: (message: string) => boolean;
  message: string;
}[] = [
  {
    match: (message) =>
      message.includes("InvalidSecret") ||
      message.includes("InvalidAccountId") ||
      message.includes("Invalid credentials"),
    message: "Incorrect email or password.",
  },
  {
    match: (message) => message.includes("TooManyFailedAttempts"),
    message: "Too many failed attempts. Try again in a few minutes.",
  },
];

export function getSignInErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  for (const { match, message: friendlyMessage } of SIGN_IN_ERROR_MESSAGES) {
    if (match(message)) {
      return friendlyMessage;
    }
  }

  return "Could not sign in. Please try again.";
}
