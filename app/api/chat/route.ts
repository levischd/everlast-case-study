import { openai } from "@ai-sdk/openai";
import type { OpenAILanguageModelChatOptions } from "@ai-sdk/openai";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import type { LanguageModelUsage } from "ai";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  smoothStream,
  streamText,
  toUIMessageStream,
} from "ai";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { z } from "zod";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { buildToolRagSystemPrompt } from "@/convex/ai/prompts";
import type { MessageMetadata, MyUIMessage } from "@/lib/ai/messages";
import { DEFAULT_CHAT_MODEL_ID } from "@/lib/ai/messages";
import { buildRetrievalTools, SourceLabeler } from "@/lib/ai/retrieval-tools";

export const maxDuration = 30;

const chatRequestBodySchema = z.object({
  id: z.string(),
  message: z.custom<MyUIMessage>(),
  notebookId: z.string(),
});

type ParsedBody = z.infer<typeof chatRequestBodySchema>;

export async function POST(request: Request): Promise<Response> {
  const token = await convexAuthNextjsToken();

  if (!token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parseResult = chatRequestBodySchema.safeParse(await request.json());

  if (!parseResult.success) {
    return Response.json({ error: "Invalid chat request." }, { status: 400 });
  }

  const body = parseResult.data as ParsedBody & {
    id: Id<"chat_threads">;
    notebookId: Id<"notebooks">;
    message: MyUIMessage;
  };

  const thread = await fetchQuery(
    api.conversations.get,
    { threadId: body.id },
    { token }
  );

  if (thread.notebookId !== body.notebookId) {
    return Response.json({ error: "Thread not found." }, { status: 404 });
  }

  const userMessage: MyUIMessage = {
    ...body.message,
    metadata: {
      ...body.message.metadata,
      notebookId: body.notebookId,
      status: "complete",
      threadId: body.id,
    },
  };

  const existingIndex = (thread.messages as MyUIMessage[]).findIndex(
    (item) => item.id === userMessage.id
  );
  const messages =
    existingIndex === -1
      ? [...(thread.messages as MyUIMessage[]), userMessage]
      : (thread.messages as MyUIMessage[]).map((item, index) =>
          index === existingIndex ? userMessage : item
        );

  const queryText = userMessage.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { text: string }).text)
    .join("\n")
    .trim();

  if (queryText.length === 0) {
    return Response.json(
      { error: "Message text is required." },
      { status: 400 }
    );
  }

  const modelId = process.env.AI_CHAT_MODEL ?? DEFAULT_CHAT_MODEL_ID;
  const modelMessages = await convertToModelMessages(messages);
  const labeler = new SourceLabeler();
  let latestUsage: LanguageModelUsage | undefined;

  const stream = createUIMessageStream<MyUIMessage>({
    execute: ({ writer }) => {
      writer.write({ type: "start" });

      const result = streamText({
        experimental_transform: smoothStream({
          chunking: "word",
          delayInMs: 15,
        }),
        maxOutputTokens: 8096,
        messages: modelMessages,
        model: openai(modelId),
        prepareStep: ({ stepNumber }) => {
          if (stepNumber >= 4) {
            return { toolChoice: "none" };
          }

          return {};
        },
        providerOptions: {
          openai: {
            reasoningEffort: "high",
          } satisfies OpenAILanguageModelChatOptions,
        },
        stopWhen: isStepCount(6),
        system: buildToolRagSystemPrompt(),
        temperature: 0.2,
        tools: buildRetrievalTools({
          labeler,
          notebookId: body.notebookId,
          token,
          writer,
        }),
      });

      writer.merge(
        toUIMessageStream({
          messageMetadata: ({ part }) => {
            const citations = labeler.getCitations();
            const retrieval = labeler.getRetrievalMetadata();

            const baseMetadata = {
              citations,
              model: modelId,
              notebookId: body.notebookId,
              retrieval,
              threadId: body.id,
            };

            if (part.type !== "finish") {
              return {
                ...baseMetadata,
                status: "streaming" as const,
              } satisfies MessageMetadata;
            }

            latestUsage = part.totalUsage;

            return {
              ...baseMetadata,
              status: "complete",
              ...(typeof latestUsage?.totalTokens === "number"
                ? { totalTokens: latestUsage.totalTokens }
                : {}),
            } satisfies MessageMetadata;
          },
          sendStart: false,
          stream: result.stream,
        })
      );
    },
    onEnd: async ({ messages: completedMessages, isAborted }) => {
      const finalMessages = isAborted
        ? completedMessages.map((message, index) =>
            index === completedMessages.length - 1 &&
            message.role === "assistant"
              ? ({
                  ...message,
                  metadata: {
                    ...message.metadata,
                    notebookId: body.notebookId,
                    status: "cancelled" as const,
                    threadId: body.id,
                  },
                } satisfies MyUIMessage)
              : message
          )
        : completedMessages;

      await fetchMutation(
        api.conversations.saveMessages,
        {
          messages: finalMessages,
          threadId: body.id,
        },
        { token }
      );
    },
    onError: (error) =>
      error instanceof Error ? error.message : "Chat failed.",
    originalMessages: messages,
  });

  return createUIMessageStreamResponse({ stream });
}
