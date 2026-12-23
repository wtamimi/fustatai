'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { useOrchestrator, useOrchestrators } from '@/studio/hooks/use-orchestrators';
import { toast  } from 'sonner';
import { OrchestratorForm } from '@/studio/orchestrator/orchestrator-form';
import { AgentsTab } from '@/studio/orchestrator/agents-tab';
import Link from 'next/link';
import { Workflow } from 'lucide-react';
import { HubChat } from '@/hub/chat/hub-chat';
import { SkillsTab } from '@/studio/orchestrator/skills-tab';
import type { CreateOrchestratorFormData } from '@/studio/lib/validations/orchestrator';
import type { Orchestrator } from '@/studio/lib/types/orchestrator';
import { apiErrorMessage } from '@/shared/api/client';

export default function OrchestratorDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const { updateOrchestrator: updateOrchestratorMutation, createOrchestrator: createOrchestratorMutation } = useOrchestrators();
  const [activeTab, setActiveTab] = useState('orchestrator');
  const [isLoading, setIsLoading] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [currentOrchestrator, setCurrentOrchestrator] = useState<Orchestrator | null>(null);

  const isNew = params.id === 'new';
  const orchestratorId = params.id as string;
  const { orchestrator, loading, error, refetch } = useOrchestrator(orchestratorId);

  useEffect(() => {
    if (orchestrator) {
      setCurrentOrchestrator(orchestrator);
    } else if (isNew) {
      setCurrentOrchestrator({
        id: '', // Temporary ID for new orchestrator
        name: '',
        description: '',
        instructions: '',
        publish_as_app: true,
        app_type: 'Productivity',
        api_key_id: '',
        agents: [],
        skills: [],
        layout: {},
        api_key: undefined as unknown as Orchestrator['api_key'],
      });
    }
  }, [orchestrator, isNew]);

  const handleOrchestratorUpdate = (updatedFields: Partial<Orchestrator>) => {
    setCurrentOrchestrator(prev => {
      if (!prev) return null;
      return { ...prev, ...updatedFields };
    });
    setIsDirty(true);
  };

  const handleSubmit = async () => {
    if (!currentOrchestrator) return;

    try {
      setIsLoading(true);
      let resultOrchestrator: Orchestrator;

      const payload = {
        name: currentOrchestrator.name,
        description: currentOrchestrator.description,
        instructions: currentOrchestrator.instructions,
        publish_as_app: currentOrchestrator.publish_as_app,
        app_type: currentOrchestrator.app_type,
        api_key_id: currentOrchestrator.api_key_id,
        agents: currentOrchestrator.agents.map(a => ({ agent_id: a.agent_id })),
        skills: (currentOrchestrator.skills ?? []).map(s => ({ skill_id: s.skill_id })),
        layout: currentOrchestrator.layout ?? {},
      };

      if (isNew) {
        resultOrchestrator = await createOrchestratorMutation(payload);
        toast.success('Orchestrator created successfully');
        router.push(`/studio/orchestrators/${resultOrchestrator.id}`);
      } else {
        resultOrchestrator = await updateOrchestratorMutation(orchestratorId, payload);
        toast.success('Orchestrator updated successfully');
        refetch(); // Re-fetch to ensure latest data is in sync
      }
      setIsDirty(false);
      setCurrentOrchestrator(resultOrchestrator);
    } catch (error) {
      toast.error(
        apiErrorMessage(error, 'An error occurred'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    router.push('/studio/orchestrators');
  };

  if (loading && !isNew) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error && !isNew) {
    return (
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button onClick={handleBack} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Orchestrators
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!currentOrchestrator && !isNew) {
    return null; // Or a loading spinner if preferred, but should be caught by initial loading state
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <Button onClick={handleBack} variant="outline" size="sm">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div>
          <h1 className="text-3xl font-bold">
            {isNew ? 'Create Orchestrator' : `Edit ${currentOrchestrator?.name}`}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isNew 
              ? 'Create a new orchestrator to coordinate AI agents' 
              : 'Manage your orchestrator settings and agents'
            }
          </p>
        </div>
        {!isNew && (
          <Button asChild variant="outline" className="ml-auto">
            <Link href={`/studio/orchestrators/${orchestratorId}/designer`}>
              <Workflow className="h-4 w-4 mr-2" />
              Open designer
            </Link>
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="orchestrator">Orchestrator</TabsTrigger>
          <TabsTrigger value="agents" disabled={isNew}>
            Agents
          </TabsTrigger>
          <TabsTrigger value="skills" disabled={isNew}>
            Skills
          </TabsTrigger>
          <TabsTrigger value="test" disabled={isNew}>
            Test
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orchestrator" className="space-y-6">
          {currentOrchestrator && (
            <OrchestratorForm
              initialData={currentOrchestrator}
              onSubmit={(data) => handleOrchestratorUpdate(data as unknown as Partial<Orchestrator>)}
              isLoading={isLoading}
              onDirtyChange={setIsDirty}
            />
          )}
        </TabsContent>

        <TabsContent value="agents" className="space-y-6">
          {currentOrchestrator && (
            <AgentsTab
              orchestrator={currentOrchestrator}
              onUpdate={handleOrchestratorUpdate}
              onDirtyChange={setIsDirty}
            />
          )}
        </TabsContent>

        <TabsContent value="skills" className="space-y-6">
          {currentOrchestrator && (
            <SkillsTab orchestrator={currentOrchestrator} onUpdate={handleOrchestratorUpdate} />
          )}
        </TabsContent>

        <TabsContent value="test" className="space-y-6">
          {currentOrchestrator && activeTab === 'test' && (
            <>
              {isDirty && <p className="text-sm text-muted-foreground">Save your changes first: the test chat uses the saved orchestrator.</p>}
              <div className="h-[70vh] overflow-hidden rounded-lg border">
                <HubChat assistantId={currentOrchestrator.id} title={`Test ${currentOrchestrator.name}`} backHref={`/studio/orchestrators/${currentOrchestrator.id}`} />
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {!isNew && isDirty && (
        <div className="fixed bottom-4 right-4 z-20 p-4 bg-background border rounded-lg shadow-lg flex items-center gap-4">
          <p className="text-sm text-muted-foreground">
            You have unsaved changes
          </p>
          <Button onClick={handleSubmit} disabled={isLoading} className="gap-2">
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      )}
    </div>
  );
}