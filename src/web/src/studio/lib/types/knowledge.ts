import type { ApiKey } from "./api-keys-2";

export interface KnowledgeBaseSummary {
  id: string;
  name: string;
  description: string;
}

export interface KnowledgeBaseInput {
  name: string;
  description: string;
  /** A model of the kind "embedding". It can't change while there are documents. */
  api_key_id: string;
}

export interface KnowledgeBase extends KnowledgeBaseSummary {
  api_key_id: string;
  api_key: ApiKey;
  /** How many documents it has, and how many of them are still being read or couldn't be. */
  documents: number;
  unfinished: number;
  failed: number;
}

export interface KnowledgeDocument {
  id: string;
  /** Of the file, or the title of the web page. */
  name: string;
  kind: "pdf" | "docx" | "md" | "txt" | "web";
  url: string | null;
  size: number;
  status: "waiting" | "reading" | "ready" | "failed";
  /** Percent, while it is read. */
  progress: number;
  /** Also on a document that is ready: why reading it again didn't work. */
  error: string | null;
  passages: number;
  read_at: string | null;
}

export interface FoundPassage {
  document_id: string;
  document: string;
  kind: KnowledgeDocument["kind"];
  url: string | null;
  read_at: string | null;
  page: number | null;
  text: string;
}
