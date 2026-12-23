import { useState, useEffect } from 'react';
import { apiKeysApi } from '@/studio/lib/api/api-keys-2';
import { 
  ApiKey, 
  CreateApiKeyRequest, 
} from '@/studio/lib/types/api-keys-2';
import { toast } from 'sonner';

export const useApiKeys = () => {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchApiKeys = async () => {
    try {
      setLoading(true);
      const data = await apiKeysApi.getApiKeys();
      setApiKeys(data);
      setError(null);
    } catch {
      setError('Could not load LLM connections');
      toast.error('Could not load LLM connections');
    } finally {
      setLoading(false);
    }
  };

  const createApiKey = async (data: CreateApiKeyRequest) => {
    try {
      const newApiKey = await apiKeysApi.createApiKey(data);
      toast.success('LLM connection added');
      fetchApiKeys(); // Refetch ApiKeys after creation
      return newApiKey;
    } catch (err) {
      toast.error('Could not add the LLM connection');
      throw err;
    }
  };

  const updateApiKey = async (id: string, data: CreateApiKeyRequest) => {
    try {
      const updatedApiKey = await apiKeysApi.updateApiKey(id, data);
      toast.success('LLM connection saved');
      fetchApiKeys(); // Refetch ApiKeys after update
      return updatedApiKey;
    } catch (err) {
      toast.error('Could not save the LLM connection');
      throw err;
    }
  };

  const deleteApiKey = async (id: string) => {
    try {
      await apiKeysApi.deleteApiKey(id);
      toast.success('LLM connection deleted');
      fetchApiKeys(); // Refetch ApiKeys after deletion
    } catch (err) {
      toast.error('Could not delete the LLM connection');
      throw err;
    }
  };

  useEffect(() => {
    fetchApiKeys();
  }, []);

  return {
    ApiKeys: apiKeys,
    loading,
    error,
    fetchApiKeys,
    createApiKey,
    updateApiKey,
    deleteApiKey,
  };
};