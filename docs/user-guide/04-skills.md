# Skills

A skill is a set of instructions, and optionally supporting files, that an agent reads only when a task needs it. Skills keep agent prompts short: put a long method, a template or a house style in a skill and attach it to every agent that needs it.

FustatAI uses the [Agent Skills](https://agentskills.io) format: a folder with a `SKILL.md` file (a name and description at the top, then the instructions) and any other files the instructions refer to.

## How agents use skills

The agent sees each attached skill's **name** and **description**. When a request matches a description, the agent reads the skill's `SKILL.md`, and any files it points to, then follows it. So the description decides when a skill is used: say what it does and when to use it.

Skills are reference material. Agents can't run scripts from a skill. If a skill includes a script, agents read it and apply what it describes.

## Create a skill

1. Go to **Studio → Skills** and choose **New skill**.
2. **Name**: lowercase words joined by hyphens, such as `market-sizing`.
3. **Description**: what it does and when to use it.
4. **Instructions**, on the **Write** tab: the body of `SKILL.md`, in Markdown.
5. **Supporting files**: choose **Add file**, give it a path such as `reference/sizing-table.md`, and paste its content. Refer to it from the instructions by that path.
6. Check the **Preview** and **SKILL.md file** tabs, then choose **Create skill**.

![Writing a skill and a supporting file](images/md-03-skill-write.png)

![The skill's preview](images/md-04-skill-preview.png)

You can also import a skill: on the Skills page, upload a `SKILL.md` file or a zip of a skill folder.

## Test a skill

Open the skill, choose **Test**, pick an LLM connection and write a request the skill should handle. A test agent that has only this skill answers, and the result says whether it read the skill. If it answered without reading it, try a request that matches the description more closely, or sharpen the description.

![Testing the market-sizing skill](images/md-05-skill-test.png)

## Attach a skill

Tick the skill in the **Skills** section of an agent's form, or connect it to an agent in an orchestrator's [designer](06-orchestrators.md#the-designer). Orchestrators can have skills too, on their **Skills** tab.

![The skills list](images/mo-01-skills-list.png)
