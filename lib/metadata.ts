import type { Metadata } from "next";

export const SITE_NAME = "EverLM";

export const rootMetadata: Metadata = {
  description:
    "Ask questions grounded in your sources with AI-powered notebooks.",
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
};
