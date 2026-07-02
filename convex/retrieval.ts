import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { internalQuery } from "./_generated/server";
import {
  buildChunkPayload,
  clampAdjacentOffsets,
  clampChunkRange,
  computeAdjacentIndexes,
} from "./retrieval_core";
import type { ChunkPayload } from "./retrieval_core";

async function requireScopedChunk(
  ctx: QueryCtx,
  args: {
    chunkId: Id<"source_chunks">;
    notebookId: Id<"notebooks">;
    userId: Id<"users">;
  }
): Promise<{
  chunk: Doc<"source_chunks">;
  source: Doc<"sources">;
}> {
  const chunk = await ctx.db.get(args.chunkId);

  if (
    chunk === null ||
    chunk.ownerId !== args.userId ||
    chunk.notebookId !== args.notebookId
  ) {
    throw new Error("Chunk not found");
  }

  const source = await ctx.db.get(chunk.sourceId);

  if (
    source === null ||
    source.ownerId !== args.userId ||
    source.notebookId !== args.notebookId ||
    source.status !== "ready"
  ) {
    throw new Error("Source not found");
  }

  return { chunk, source };
}

async function requireScopedSource(
  ctx: QueryCtx,
  args: {
    notebookId: Id<"notebooks">;
    sourceId: Id<"sources">;
    userId: Id<"users">;
  }
): Promise<Doc<"sources">> {
  const source = await ctx.db.get(args.sourceId);

  if (
    source === null ||
    source.ownerId !== args.userId ||
    source.notebookId !== args.notebookId ||
    source.status !== "ready"
  ) {
    throw new Error("Source not found");
  }

  return source;
}

export async function requireNotebookSourceScopeHandler(
  ctx: QueryCtx,
  args: {
    notebookId: Id<"notebooks">;
    userId: Id<"users">;
  }
): Promise<{ notebookId: Id<"notebooks"> }> {
  const notebook = await ctx.db.get(args.notebookId);

  if (
    notebook === null ||
    notebook.ownerId !== args.userId ||
    notebook.status === "deleted"
  ) {
    throw new Error("Notebook not found");
  }

  return {
    notebookId: notebook._id,
  };
}

export async function fetchChunkMatchesHandler(
  ctx: QueryCtx,
  args: {
    matches: { chunkId: Id<"source_chunks">; score: number }[];
    notebookId: Id<"notebooks">;
    userId: Id<"users">;
  }
): Promise<ChunkPayload[]> {
  const payloads = await Promise.all(
    args.matches.map(async (match) => {
      const chunk = await ctx.db.get(match.chunkId);

      if (
        chunk === null ||
        chunk.ownerId !== args.userId ||
        chunk.notebookId !== args.notebookId
      ) {
        return null;
      }

      const source = await ctx.db.get(chunk.sourceId);

      if (
        source === null ||
        source.ownerId !== args.userId ||
        source.notebookId !== args.notebookId ||
        source.status !== "ready"
      ) {
        return null;
      }

      return buildChunkPayload(chunk, source, { score: match.score });
    })
  );

  return payloads.filter(
    (payload): payload is ChunkPayload => payload !== null
  );
}

export async function fetchAdjacentChunksHandler(
  ctx: QueryCtx,
  args: {
    after?: number;
    before?: number;
    chunkId: Id<"source_chunks">;
    notebookId: Id<"notebooks">;
    userId: Id<"users">;
  }
): Promise<ChunkPayload[]> {
  const { chunk, source } = await requireScopedChunk(ctx, args);
  const offsets = clampAdjacentOffsets(args.before ?? 1, args.after ?? 1);
  const indexes = computeAdjacentIndexes(
    chunk.chunkIndex,
    offsets.before,
    offsets.after
  );

  const payloads = await Promise.all(
    indexes.map(async (chunkIndex) => {
      const neighbor = await ctx.db
        .query("source_chunks")
        .withIndex("by_source_chunkIndex", (q) =>
          q.eq("sourceId", chunk.sourceId).eq("chunkIndex", chunkIndex)
        )
        .unique();

      if (
        neighbor === null ||
        neighbor.ownerId !== args.userId ||
        neighbor.notebookId !== args.notebookId
      ) {
        return null;
      }

      return buildChunkPayload(neighbor, source);
    })
  );

  return payloads.filter(
    (payload): payload is ChunkPayload => payload !== null
  );
}

export async function fetchChunkRangeHandler(
  ctx: QueryCtx,
  args: {
    endIndex: number;
    notebookId: Id<"notebooks">;
    sourceId: Id<"sources">;
    startIndex: number;
    userId: Id<"users">;
  }
): Promise<ChunkPayload[]> {
  const source = await requireScopedSource(ctx, args);
  const range = clampChunkRange(args.startIndex, args.endIndex);
  const chunkIndexes = Array.from(
    { length: range.endIndex - range.startIndex + 1 },
    (_, index) => range.startIndex + index
  );

  const payloads = await Promise.all(
    chunkIndexes.map(async (chunkIndex) => {
      const chunk = await ctx.db
        .query("source_chunks")
        .withIndex("by_source_chunkIndex", (q) =>
          q.eq("sourceId", source._id).eq("chunkIndex", chunkIndex)
        )
        .unique();

      if (
        chunk === null ||
        chunk.ownerId !== args.userId ||
        chunk.notebookId !== args.notebookId
      ) {
        return null;
      }

      return buildChunkPayload(chunk, source);
    })
  );

  return payloads.filter(
    (payload): payload is ChunkPayload => payload !== null
  );
}

export async function listReadySourcesHandler(
  ctx: QueryCtx,
  args: {
    notebookId: Id<"notebooks">;
    userId: Id<"users">;
  }
): Promise<
  {
    chunkCount: number;
    sourceId: Id<"sources">;
    sourceTitle: string;
    sourceType: Doc<"sources">["sourceType"];
  }[]
> {
  await requireNotebookSourceScopeHandler(ctx, args);

  const sources = await ctx.db
    .query("sources")
    .withIndex("by_notebook_status", (q) =>
      q.eq("notebookId", args.notebookId).eq("status", "ready")
    )
    .collect();

  const scopedSources = sources.filter(
    (source) => source.ownerId === args.userId
  );

  return Promise.all(
    scopedSources.map(async (source) => {
      const chunks = await ctx.db
        .query("source_chunks")
        .withIndex("by_source", (q) => q.eq("sourceId", source._id))
        .collect();

      return {
        chunkCount: chunks.length,
        sourceId: source._id,
        sourceTitle: source.title,
        sourceType: source.sourceType,
      };
    })
  );
}

export const requireNotebookSourceScope = internalQuery({
  args: {
    notebookId: v.id("notebooks"),
    userId: v.id("users"),
  },
  handler: requireNotebookSourceScopeHandler,
});

export const fetchChunkMatches = internalQuery({
  args: {
    matches: v.array(
      v.object({
        chunkId: v.id("source_chunks"),
        score: v.number(),
      })
    ),
    notebookId: v.id("notebooks"),
    userId: v.id("users"),
  },
  handler: fetchChunkMatchesHandler,
});

export const fetchAdjacentChunks = internalQuery({
  args: {
    after: v.optional(v.number()),
    before: v.optional(v.number()),
    chunkId: v.id("source_chunks"),
    notebookId: v.id("notebooks"),
    userId: v.id("users"),
  },
  handler: fetchAdjacentChunksHandler,
});

export const fetchChunkRange = internalQuery({
  args: {
    endIndex: v.number(),
    notebookId: v.id("notebooks"),
    sourceId: v.id("sources"),
    startIndex: v.number(),
    userId: v.id("users"),
  },
  handler: fetchChunkRangeHandler,
});

export const listReadySources = internalQuery({
  args: {
    notebookId: v.id("notebooks"),
    userId: v.id("users"),
  },
  handler: listReadySourcesHandler,
});
