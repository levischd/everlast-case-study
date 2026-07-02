import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";

export type SourceListItem = FunctionReturnType<
  typeof api.sources.list
>[number];

export type SourceStatus = SourceListItem["status"];

export type SourceType = SourceListItem["sourceType"];

export type FileSourceType = Exclude<SourceType, "pasted_text">;
