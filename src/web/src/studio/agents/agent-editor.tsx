"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { AgentForm } from "@/studio/agents/agent-form";
import { SelectionList } from "@/studio/shared/selection-list";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";
import { Agent, AgentDraft, AgentRequest } from "@/studio/lib/types/agents";
import { ApiKey } from "@/studio/lib/types/api-keys-2";
import { McpServer } from "@/studio/lib/types/mcp-servers";
import { Skill } from "@/studio/lib/types/skills";
import { agentsApi } from "@/studio/lib/api/agents";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { fetchMcpServers } from "@/studio/lib/api/mcp-servers";
import { skillsApi } from "@/studio/lib/api/skills";
import { AgentFormData } from "@/studio/lib/validations/agents";
import { apiErrorMessage } from "@/shared/api/client";

export const AGENT_DRAFT_KEY = "fustat:agent-draft";

interface AgentEditorProps {
  agent?: Agent;
  onSaved: (agent: Agent) => void;
}

/** Create or edit an agent: its fields, MCP servers, skills and (for deep agents) sub-agents. */
export function AgentEditor({ agent, onSaved }: AgentEditorProps) {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [servers, setServers] = useState<McpServer[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [draft, setDraft] = useState<AgentDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [serverIds, setServerIds] = useState<string[]>(agent?.mcp_servers.map((m) => m.mcp_server_id) ?? []);
  const [skillIds, setSkillIds] = useState<string[]>(agent?.skills.map((s) => s.skill_id) ?? []);
  const [subAgentIds, setSubAgentIds] = useState<string[]>(agent?.sub_agents.map((s) => s.sub_agent_id) ?? []);

  useEffect(() => {
    if (!agent) {
      const raw = sessionStorage.getItem(AGENT_DRAFT_KEY);
      if (raw) {
        sessionStorage.removeItem(AGENT_DRAFT_KEY);
        try {
          const parsed: AgentDraft = JSON.parse(raw);
          setDraft(parsed);
          setServerIds(parsed.mcp_server_ids ?? []);
          setSkillIds(parsed.skill_ids ?? []);
          setSubAgentIds(parsed.sub_agent_ids ?? []);
        } catch {
          // ignore a broken draft
        }
      }
    }
    Promise.all([apiKeysApi.getApiKeys(), fetchMcpServers(), skillsApi.getAll(), agentsApi.getAll()])
      .then(([keys, mcp, sk, ag]) => {
        setApiKeys(keys);
        setServers(mcp);
        setSkills(sk);
        setAgents(ag);
      })
      .catch((err) => setError(apiErrorMessage(err, "Failed to load data")))
      .finally(() => setLoading(false));
  }, [agent]);

  const handleSubmit = async (data: AgentFormData) => {
    setSaving(true);
    setError(null);
    const body: AgentRequest = {
      ...data,
      settings: agent?.settings ?? {},
      mcp_servers: serverIds.map((id) => ({ mcp_server_id: id })),
      skills: skillIds.map((id) => ({ skill_id: id })),
      sub_agents: data.agent_type === "deep" ? subAgentIds.map((id) => ({ sub_agent_id: id })) : [],
    };
    try {
      const saved = agent ? await agentsApi.update(agent.id, body) : await agentsApi.create(body);
      toast.success(agent ? "Agent saved" : "Agent created");
      onSaved(saved);
    } catch (err) {
      const message = apiErrorMessage(err, "Failed to save agent");
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  const subAgentOptions = agents
    .filter((a) => a.agent_type !== "deep" && a.id !== agent?.id)
    .map((a) => ({ id: a.id, name: a.name, description: a.description }));

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {draft && (
        <Alert>
          <AlertDescription>This is an AI-written draft. Review it, pick an LLM connection, then save.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Agent configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <AgentForm key={draft ? "draft" : "form"} agent={agent} draft={draft} apiKeys={apiKeys} onSubmit={handleSubmit} isSubmitting={saving}>
            {(agentType) => (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="shadow-none">
                  <CardHeader>
                    <CardTitle className="text-base">MCP servers</CardTitle>
                    <CardDescription>Tools this agent can call.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SelectionList
                      items={servers.map((s) => ({ id: s.id, name: s.name, description: s.description, tag: s.mode === "supervised" ? "needs approval" : undefined }))}
                      selectedIds={serverIds}
                      onChange={setServerIds}
                      emptyText="You have no MCP servers yet."
                      createHref="/studio/mcp-servers"
                      createLabel="Add an MCP server"
                    />
                  </CardContent>
                </Card>
                <Card className="shadow-none">
                  <CardHeader>
                    <CardTitle className="text-base">Skills</CardTitle>
                    <CardDescription>Instructions the agent loads when a task needs them.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SelectionList
                      items={skills.map((s) => ({ id: s.id, name: s.name, description: s.description }))}
                      selectedIds={skillIds}
                      onChange={setSkillIds}
                      emptyText="You have no skills yet."
                      createHref="/studio/skills/new"
                      createLabel="Create a skill"
                    />
                  </CardContent>
                </Card>
                {agentType === "deep" && (
                  <Card className="shadow-none lg:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-base">Sub-agents</CardTitle>
                      <CardDescription>
                        Standard agents this deep agent can hand focused tasks to. It also has a general-purpose helper.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <SelectionList
                        items={subAgentOptions}
                        selectedIds={subAgentIds}
                        onChange={setSubAgentIds}
                        emptyText="Create a standard agent first to use it as a sub-agent."
                        createHref="/studio/agents/new"
                        createLabel="Create an agent"
                      />
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </AgentForm>
        </CardContent>
      </Card>
    </div>
  );
}
