import type { Doc, Id } from "@/convex/_generated/dataModel";

export type NotebookSummary = Doc<"notebooks"> & {
  noteCount: number;
  sourceCount: number;
  threadCount: number;
};

export interface ConversationSummary {
  _creationTime: number;
  _id: Id<"chat_threads">;
  createdAt: number;
  notebookId: Id<"notebooks">;
  title?: string;
  updatedAt: number;
}
