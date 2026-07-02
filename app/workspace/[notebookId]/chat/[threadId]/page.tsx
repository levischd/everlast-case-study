import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChatView } from "@/components/workspace/chat/chat-view";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { MyUIMessage } from "@/lib/ai/messages";
import { requireWorkspaceAuthToken } from "@/lib/auth/workspace";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ notebookId: string; threadId: string }>;
}): Promise<Metadata> {
  const { notebookId, threadId } = await params;
  const token = await convexAuthNextjsToken();

  if (!token) {
    return { title: "Chat" };
  }

  try {
    const thread = await fetchQuery(
      api.conversations.get,
      { threadId: threadId as Id<"chat_threads"> },
      { token }
    );

    if (thread.notebookId !== notebookId) {
      return { title: "Chat" };
    }

    return { title: thread.title?.trim() || "New chat" };
  } catch {
    return { title: "Chat" };
  }
}

export default async function ChatPage({
  params,
}: {
  params: Promise<{ notebookId: string; threadId: string }>;
}) {
  const { notebookId, threadId } = await params;
  const token = await requireWorkspaceAuthToken();

  const thread = await fetchQuery(
    api.conversations.get,
    { threadId: threadId as Id<"chat_threads"> },
    { token }
  );

  if (thread.notebookId !== notebookId) {
    notFound();
  }

  return (
    <ChatView
      initialMessages={thread.messages as MyUIMessage[]}
      notebookId={thread.notebookId}
      threadId={thread._id}
    />
  );
}
