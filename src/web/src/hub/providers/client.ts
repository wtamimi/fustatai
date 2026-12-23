import { Client } from "@langchain/langgraph-sdk";
import { chatApiUrl } from "@/shared/api/client";

/** A LangGraph SDK client for the orchestration service's chat API, through the web app's proxy. */
export function createClient() {
  return new Client({ apiUrl: chatApiUrl() });
}
