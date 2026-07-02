/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai_models from "../ai/models.js";
import type * as ai_prompts from "../ai/prompts.js";
import type * as ai_retrieval from "../ai/retrieval.js";
import type * as ai_tools from "../ai/tools.js";
import type * as auth from "../auth.js";
import type * as conversations from "../conversations.js";
import type * as files from "../files.js";
import type * as firecrawl from "../firecrawl.js";
import type * as firecrawl_parse from "../firecrawl_parse.js";
import type * as http from "../http.js";
import type * as ingestion from "../ingestion.js";
import type * as ingestion_core from "../ingestion_core.js";
import type * as notebooks from "../notebooks.js";
import type * as retrieval from "../retrieval.js";
import type * as retrieval_core from "../retrieval_core.js";
import type * as source_lifecycle from "../source_lifecycle.js";
import type * as source_policy from "../source_policy.js";
import type * as source_viewer from "../source_viewer.js";
import type * as source_viewer_core from "../source_viewer_core.js";
import type * as sources from "../sources.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "ai/models": typeof ai_models;
  "ai/prompts": typeof ai_prompts;
  "ai/retrieval": typeof ai_retrieval;
  "ai/tools": typeof ai_tools;
  auth: typeof auth;
  conversations: typeof conversations;
  files: typeof files;
  firecrawl: typeof firecrawl;
  firecrawl_parse: typeof firecrawl_parse;
  http: typeof http;
  ingestion: typeof ingestion;
  ingestion_core: typeof ingestion_core;
  notebooks: typeof notebooks;
  retrieval: typeof retrieval;
  retrieval_core: typeof retrieval_core;
  source_lifecycle: typeof source_lifecycle;
  source_policy: typeof source_policy;
  source_viewer: typeof source_viewer;
  source_viewer_core: typeof source_viewer_core;
  sources: typeof sources;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
