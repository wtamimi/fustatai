# Skills

A skill is a set of instructions, and optionally supporting files, that an agent reads only when a task needs it. Skills keep agent prompts short: put a long method, a template or a house style in a skill and give it to every agent that needs it.

FustatAI uses the [Agent Skills](https://agentskills.io) format: a folder with a `SKILL.md` file (a name and description at the top, then the instructions) and any other files the instructions refer to.

## How agents use skills

The agent sees each skill's **name** and **description**. When a request matches a description, the agent reads the skill, and any files it points to, then follows it. So the description decides when a skill is used: say what it does and when to use it.

Skills are reference material. Agents can't run scripts from a skill. If a skill includes a script, agents read it and apply what it describes.

## Write a skill

1. Go to **Skills** and choose **New skill**.
2. **Name**: lowercase words joined by hyphens, such as `market-sizing`.
3. **Description**: what it does and when to use it.
4. **Instructions**: the body of the skill, in Markdown. **Preview** shows how it reads, and **SKILL.md** shows the whole file.
5. **Supporting files**: choose **Add a file**, give it a path such as `reference/sizing-table.md`, and paste its content. Refer to it from the instructions by that path.
6. Choose **Save**.

You can also bring one in: **Import a file** on the Skills page takes a `SKILL.md` file or a zip of a skill folder. A file can be up to 5 MB. Unpacked, a skill can hold up to 10 MB of text, with up to 200 KB in each file.

## Try a skill

Beside the skill, write a request it should handle, pick a model and choose **Run it**. A test agent that has only this skill answers, and the result says whether it read the skill. If it answered without reading it, try a request that fits the description better, or make the description clearer. Nothing the test writes is kept. You can [resize or hide](03-agents.md#try-it) this side of the page.

![The market-sizing skill, and a test run beside it](images/20-skill.png)

## Give it to agents

Tick the skill under **What it can use** in an agent's settings, or drop it on the agent's card on a [team's canvas](06-teams.md). A team's lead can have skills too.

![The Skills page](images/21-skills.png)
