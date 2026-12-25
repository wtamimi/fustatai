# Contributing to FustatAI

Fixes, ideas, docs and questions are all welcome, and so is your first ever pull request.

FustatAI is a one-person project for learning and experimenting, made to run on your own computer. Small, clear changes fit it best.

## Ways to help

Without code:

- **Tell us how it went.** Try FustatAI with your model provider, on a Mac, or in Firefox or Safari, and write it in the [discussions](https://github.com/wtamimi/fustatai/discussions). What worked is as useful as what didn't.
- **Share an agent, a team or a skill** in [Show and tell](https://github.com/wtamimi/fustatai/discussions/categories/show-and-tell), so that others can learn from it.
- **Answer someone's question**, or ask one that others will have too.
- **Fix the docs.** If a sentence confused you, it confuses others. You can edit a page right on GitHub.

With code, small places to begin:

- Go through [Learn agents with FustatAI](docs/learn.md). Each part ends with something to change.
- [Add a model provider](docs/developer/recipes.md#add-a-model-provider) that you use.
- Pick an issue labeled [good first issue](https://github.com/wtamimi/fustatai/labels/good%20first%20issue), when there is one.

## How we treat each other

Be kind and patient. People come here to learn, so no question is too simple. Talk about the work, not the person, and give credit for ideas.

## Before you start

- **A small fix**: just send it.
- **Something bigger**: [open an issue](https://github.com/wtamimi/fustatai/issues/new/choose) first, so that you don't build something that won't fit.
- **A question or a loose idea**: use the [discussions](https://github.com/wtamimi/fustatai/discussions).
- **A security problem**: report it privately, see [SECURITY.md](SECURITY.md).

## Make a change

1. Fork the repo and make a branch from `main`.
2. Get it running with `./setup.sh` and `./start.sh`. You need no model key. The [developer guide](docs/developer/README.md) shows you around.
3. Make the change. The [recipes](docs/developer/recipes.md) cover the common ones.
4. Add or change a test, if the behavior changes. [How the tests work](docs/developer/testing.md).
5. Run the checks:

   ```bash
   cd src/orchestrator && uv run pytest
   cd ../web && npm run lint && npm run typecheck && npm run build
   npm run test:browser      # if you changed a page or the chat
   ```

6. Open a pull request that says what changes for people who use FustatAI. GitHub runs the same checks.

## How the code is written

- **Short and plain.** Prefer the code that is already there over a new helper, and a few lines over a new library.
- **Comments say why**, not what.
- **Words on screen are part of the change.** Use everyday words, and the names people see: Team, Tool, Model. Error messages say what to do next.
- **Python**: async for the database, Pydantic for everything that comes in, and every query filters by its owner.
- **Web app**: components from `src/web/src/shared/ui`, color tokens instead of fixed colors, and a name on every button.
- **Docs change with the code.** The [user guide](docs/user-guide/README.md) is for people who use the app, the [developer guide](docs/developer/README.md) for people who change it.

Written with an AI assistant? Fine, most of FustatAI is. Read what it wrote, run it, and be ready to explain it. [AGENTS.md](AGENTS.md) has the rules for assistants.

By contributing you agree that your work is under the project's [Apache 2.0 license](LICENSE).
