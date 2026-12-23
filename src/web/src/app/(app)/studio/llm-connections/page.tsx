'use client';

import { ApiKeysTable } from '@/studio/api-keys-2/data-table';
import { ApiKeyFormDialog } from '@/studio/api-keys-2/form-dialog';
import { Button } from '@/shared/ui/button';
import { Plus } from 'lucide-react';
import { useState } from 'react';

export default function LlmPage() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSuccess = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">LLM connections</h1>
          <p className="text-muted-foreground mt-1">
            Connect the models your agents run on. Each connection is one provider and model.
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          New LLM connection
        </Button>
      </div>

      <ApiKeysTable onSuccess={handleSuccess} refreshKey={refreshKey} />

      <ApiKeyFormDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={handleSuccess}
      />
    </div>
  );
}