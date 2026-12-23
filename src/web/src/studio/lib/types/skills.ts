export interface Skill {
  id: string;
  name: string;
  description: string;
  content: string;
  files: Record<string, string>;
}

export interface SkillSummary {
  id: string;
  name: string;
  description: string;
}

export interface SkillInput {
  name: string;
  description: string;
  content: string;
  files: Record<string, string>;
}

export interface SkillTestResult {
  output: string;
  skill_loaded: boolean;
  messages: { type: string; content: string; name?: string; tool_calls?: { name: string; args: Record<string, unknown> }[] }[];
}
