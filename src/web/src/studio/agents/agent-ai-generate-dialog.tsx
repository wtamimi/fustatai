"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Textarea } from "@/shared/ui/textarea";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { agentsApi } from "@/studio/lib/api/agents";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { ApiKey } from "@/studio/lib/types/api-keys-2";
import { AGENT_DRAFT_KEY } from "@/studio/agents/agent-editor";
import { apiErrorMessage } from "@/shared/api/client";

interface AgentAiGenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Start a new agent by hand or from an AI-written draft that opens in the form for review. */
export function AgentAiGenerateDialog({ open, onOpenChange }: AgentAiGenerateDialogProps) {
  const router = useRouter();
  const [userPrompt, setUserPrompt] = useState("");
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [apiKeyId, setApiKeyId] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiKeysApi
      .getApiKeys()
      .then((keys) => {
        setApiKeys(keys);
        if (keys.length > 0) setApiKeyId((current) => current || keys[0].id);
      })
      .catch(() => setApiKeys([]));
  }, [open]);

  const handleManualEntry = () => {
    onOpenChange(false);
    router.push("/studio/agents/new");
  };

  const handleAiGenerate = async () => {
    if (!userPrompt.trim() || !apiKeyId) return;
    setIsGenerating(true);
    try {
      const draft = await agentsApi.aiGenerate(userPrompt.trim(), apiKeyId);
      sessionStorage.setItem(AGENT_DRAFT_KEY, JSON.stringify(draft));
      onOpenChange(false);
      router.push("/studio/agents/new");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to generate the agent"));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isGenerating && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New agent</DialogTitle>
          <DialogDescription>
            Describe the agent and let AI draft it, or fill in the form yourself. Nothing is saved until you review the form.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="ai-description">What should the agent do?</Label>
            <Textarea
              id="ai-description"
              placeholder="e.g. An IT assistant that helps staff troubleshoot laptop and VPN issues"
              className="min-h-24 resize-none"
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              disabled={isGenerating}
            />
          </div>
          <div className="space-y-2">
            <Label>LLM connection used to write the draft</Label>
            {apiKeys.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add an LLM connection first to use AI generate.</p>
            ) : (
              <Select value={apiKeyId} onValueChange={setApiKeyId} disabled={isGenerating}>
                <SelectTrigger>
                  <SelectValue placeholder="Select an LLM connection" />
                </SelectTrigger>
                <SelectContent>
                  {apiKeys.map((key) => (
                    <SelectItem key={key.id} value={key.id}>
                      {key.name} ({key.provider_name} · {key.model_name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleManualEntry} disabled={isGenerating}>
            Fill in the form myself
          </Button>
          <Button onClick={handleAiGenerate} disabled={isGenerating || !userPrompt.trim() || !apiKeyId}>
            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {isGenerating ? "Writing the draft…" : "AI generate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
