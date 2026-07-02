import { redirect } from "next/navigation";

import { requireWorkspaceAuthToken } from "@/lib/auth/workspace";

export default async function NotebookPage({
  params,
}: {
  params: Promise<{ notebookId: string }>;
}) {
  await requireWorkspaceAuthToken();

  const { notebookId } = await params;

  redirect(`/workspace/${notebookId}/library`);
}
