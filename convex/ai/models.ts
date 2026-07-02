import { openai } from "@ai-sdk/openai";

export const DEFAULT_CHAT_MODEL_ID = "gpt-5.4-mini";
export const EMBEDDING_DIMENSIONS = 1536;
export const EMBEDDING_MODEL_ID = "text-embedding-3-small";

export const embeddingModel = openai.embedding(EMBEDDING_MODEL_ID);
