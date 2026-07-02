import type { Metadata } from "next";

import { ChatView } from "@/components/workspace/chat/chat-view";
import type { Id } from "@/convex/_generated/dataModel";
import { requireWorkspaceAuthToken } from "@/lib/auth/workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New chat",
};

export default async function NewChatPage({
  params,
}: {
  params: Promise<{ notebookId: string }>;
}) {
  await requireWorkspaceAuthToken();

  const { notebookId } = await params;
  const freshKey = `${Date.now()}-${Math.random()}`;

  return (
    <ChatView
      key={freshKey}
      initialMessages={[]}
      notebookId={notebookId as Id<"notebooks">}
    />
  );
}
