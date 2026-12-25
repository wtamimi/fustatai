/** An LLM connection. The service never sends the key back, only whether there is one. */
export interface ApiKey {
  id: string;
  name: string;
  provider_name: string;
  model_name: string;
  base_url: string | null;
  /** lost: there is one, but the service can't read it any more. */
  key_state: "saved" | "none" | "lost";
}

export interface CreateApiKeyRequest {
  name: string;
  provider_name: string;
  model_name: string;
  base_url: string | null;
  /** Leave empty on update to keep the stored secret. */
  secret_key: string;
}

export interface UpdateApiKeyRequest extends CreateApiKeyRequest {
  id: string;
}
