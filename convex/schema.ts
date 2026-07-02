import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const notebookStatus = v.union(
  v.literal("active"),
  v.literal("archived"),
  v.literal("deleted")
);

const sourceType = v.union(
  v.literal("pdf"),
  v.literal("txt"),
  v.literal("markdown"),
  v.literal("docx"),
  v.literal("pasted_text")
);

const sourceStatus = v.union(
  v.literal("queued"),
  v.literal("extracting"),
  v.literal("chunking"),
  v.literal("embedding"),
  v.literal("ready"),
  v.literal("failed")
);

const messageStatus = v.union(
  v.literal("submitted"),
  v.literal("streaming"),
  v.literal("complete"),
  v.literal("failed"),
  v.literal("cancelled")
);

const noteOriginType = v.union(
  v.literal("manual"),
  v.literal("chat_answer"),
  v.literal("artifact")
);

const artifactType = v.union(
  v.literal("summary"),
  v.literal("faq"),
  v.literal("briefing"),
  v.literal("study_guide")
);

const artifactStatus = v.union(
  v.literal("generating"),
  v.literal("complete"),
  v.literal("failed")
);

const citationMetadata = v.object({
  chunkId: v.id("source_chunks"),
  label: v.string(),
  quotePreview: v.string(),
  sourceId: v.id("sources"),
});

const messageMetadata = v.object({
  citations: v.optional(v.array(citationMetadata)),
  model: v.optional(v.string()),
  notebookId: v.id("notebooks"),
  retrieval: v.optional(
    v.object({
      chunkIds: v.array(v.id("source_chunks")),
      scores: v.optional(v.record(v.string(), v.number())),
    })
  ),
  selectedSourceIds: v.optional(v.array(v.id("sources"))),
  status: v.optional(messageStatus),
  threadId: v.optional(v.id("chat_threads")),
  totalTokens: v.optional(v.number()),
});

const chatMessage = v.object({
  id: v.string(),
  metadata: v.optional(messageMetadata),
  parts: v.array(v.any()),
  role: v.union(v.literal("assistant"), v.literal("system"), v.literal("user")),
});

export default defineSchema({
  ...authTables,

  artifacts: defineTable({
    artifactType,
    content: v.string(),
    createdAt: v.number(),
    errorMessage: v.optional(v.string()),
    notebookId: v.id("notebooks"),
    ownerId: v.id("users"),
    status: artifactStatus,
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_notebook", ["notebookId"])
    .index("by_owner", ["ownerId"]),

  chat_threads: defineTable({
    createdAt: v.number(),
    messages: v.array(chatMessage),
    notebookId: v.id("notebooks"),
    ownerId: v.id("users"),
    title: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_notebook_updatedAt", ["notebookId", "updatedAt"])
    .index("by_owner_updatedAt", ["ownerId", "updatedAt"]),

  citations: defineTable({
    chunkId: v.id("source_chunks"),
    createdAt: v.number(),
    label: v.string(),
    messageId: v.string(),
    quotePreview: v.string(),
    sourceId: v.id("sources"),
    threadId: v.id("chat_threads"),
  })
    .index("by_thread", ["threadId"])
    .index("by_message", ["messageId"])
    .index("by_source", ["sourceId"])
    .index("by_chunk", ["chunkId"]),

  notebooks: defineTable({
    createdAt: v.number(),
    description: v.optional(v.string()),
    ownerId: v.id("users"),
    status: notebookStatus,
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_owner_status_updatedAt", ["ownerId", "status", "updatedAt"])
    .index("by_owner_updatedAt", ["ownerId", "updatedAt"]),

  notes: defineTable({
    body: v.string(),
    createdAt: v.number(),
    notebookId: v.id("notebooks"),
    originId: v.optional(v.string()),
    originType: noteOriginType,
    ownerId: v.id("users"),
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_notebook_updatedAt", ["notebookId", "updatedAt"])
    .index("by_owner_updatedAt", ["ownerId", "updatedAt"]),

  source_chunks: defineTable({
    characterEnd: v.optional(v.number()),
    characterStart: v.optional(v.number()),
    chunkIndex: v.number(),
    createdAt: v.number(),
    embedding: v.array(v.float64()),
    heading: v.optional(v.string()),
    notebookId: v.id("notebooks"),
    ownerId: v.id("users"),
    pageNumber: v.optional(v.number()),
    sourceId: v.id("sources"),
    text: v.string(),
    tokenCount: v.optional(v.number()),
  })
    .index("by_source", ["sourceId"])
    .index("by_source_chunkIndex", ["sourceId", "chunkIndex"])
    .index("by_notebook", ["notebookId"])
    .index("by_notebook_source", ["notebookId", "sourceId"])
    .vectorIndex("by_embedding", {
      dimensions: 1536,
      filterFields: ["ownerId", "notebookId", "sourceId"],
      vectorField: "embedding",
    }),

  sources: defineTable({
    contentType: v.optional(v.string()),
    createdAt: v.number(),
    errorCode: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    extractedWordCount: v.optional(v.number()),
    fileName: v.optional(v.string()),
    fileSizeBytes: v.optional(v.number()),
    notebookId: v.id("notebooks"),
    ownerId: v.id("users"),
    rawText: v.optional(v.string()),
    sourceType,
    status: sourceStatus,
    storageId: v.optional(v.id("_storage")),
    textHash: v.optional(v.string()),
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_notebook", ["notebookId"])
    .index("by_owner", ["ownerId"])
    .index("by_notebook_status", ["notebookId", "status"])
    .index("by_owner_status", ["ownerId", "status"]),
});
