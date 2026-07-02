import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";

import { SourcesView } from "@/components/workspace/sources/sources-view";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { requireWorkspaceAuthToken } from "@/lib/auth/workspace";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ notebookId: string }>;
}): Promise<Metadata> {
  const { notebookId } = await params;
  const token = await convexAuthNextjsToken();

  if (!token) {
    return { title: "Library" };
  }

  try {
    const notebook = await fetchQuery(
      api.notebooks.get,
      { notebookId: notebookId as Id<"notebooks"> },
      { token }
    );

    return { title: `${notebook.title} - Library` };
  } catch {
    return { title: "Library" };
  }
}

export default async function LibraryPage({
  params,
}: {
  params: Promise<{ notebookId: string }>;
}) {
  await requireWorkspaceAuthToken();

  const { notebookId } = await params;

  return <SourcesView notebookId={notebookId} />;
}
