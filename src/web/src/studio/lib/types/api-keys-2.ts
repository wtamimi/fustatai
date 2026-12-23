/** An LLM connection. The secret is never sent back by the service, only a masked hint. */
export interface ApiKey {
  id: string;
  name: string;
  provider_name: string;
  model_name: string;
  base_url: string | null;
  secret_key_hint: string;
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
