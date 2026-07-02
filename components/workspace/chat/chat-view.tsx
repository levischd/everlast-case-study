"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useMutation } from "convex/react";
import { useRef, useState } from "react";

import type {
  ChatComposerSubmitInput,
  PromptSuggestion,
} from "@/components/workspace/chat-ui";
import { ChatComposer, Conversation } from "@/components/workspace/chat-ui";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { MyUIMessage } from "@/lib/ai/messages";

interface ChatViewProps {
  initialMessages: MyUIMessage[];
  notebookId: Id<"notebooks">;
  threadId?: Id<"chat_threads">;
}

export function ChatView({
  initialMessages,
  notebookId,
  threadId,
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const createConversation = useMutation(api.conversations.create);
  const threadIdRef = useRef<Id<"chat_threads"> | null>(threadId ?? null);
  const transport = new DefaultChatTransport<MyUIMessage>({
    api: "/api/chat",
    prepareSendMessagesRequest: ({ messages }) => {
      const message = messages.at(-1);
      const activeThreadId = threadIdRef.current;

      if (!message) {
        throw new Error("A user message is required.");
      }

      if (!activeThreadId) {
        throw new Error("A chat thread is required.");
      }

      return {
        body: {
          id: activeThreadId,
          message,
          notebookId,
        },
      };
    },
  });
  const { messages, sendMessage, status, stop } = useChat<MyUIMessage>({
    id: threadId,
    messages: initialMessages,
    transport,
  });
  const isRunning = status === "submitted" || status === "streaming";
  const isSubmitting = status === "submitted";
  const isStreaming = status === "streaming";

  async function handleSubmit({ text }: ChatComposerSubmitInput) {
    const trimmedText = text.trim();

    if (trimmedText.length === 0 || isRunning) {
      return;
    }

    setError(null);
    setInput("");

    try {
      if (threadIdRef.current === null) {
        const result = await createConversation({ notebookId });
        threadIdRef.current = result.threadId;
        window.history.replaceState(
          null,
          "",
          `/workspace/${notebookId}/chat/${result.threadId}`
        );
      }

      await sendMessage({
        parts: [{ state: "done", text: trimmedText, type: "text" }],
        role: "user",
      });
    } catch (submitError) {
      setInput(trimmedText);
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Could not send message."
      );
    }
  }

  function handleSuggestionSelect(suggestion: PromptSuggestion) {
    setInput(suggestion.prompt);
  }

  return (
    <div className="flex h-[calc(100svh-3.5rem)] min-h-0 flex-col bg-background">
      <Conversation
        className="min-h-0 flex-1"
        messages={messages}
        onSuggestionSelect={handleSuggestionSelect}
        status={status}
      />

      <div className="px-4 pb-3">
        {error ? (
          <p className="mx-auto mb-2 max-w-3xl text-destructive-foreground text-xs">
            {error}
          </p>
        ) : null}
        <ChatComposer
          canStop={isRunning}
          className="mx-auto max-w-3xl"
          disabled={isRunning}
          isStreaming={isStreaming}
          isSubmitting={isSubmitting}
          onDraftChange={setInput}
          onStop={stop}
          onSubmit={handleSubmit}
          placeholder="Ask a question about this notebook..."
          value={input}
        />
      </div>
    </div>
  );
}
