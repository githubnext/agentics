---
deck: cracktro
slides: cracktro/slides.md
serve: cracktro
url: https://github.com/githubnext/agentics/tree/main/cracktro/
audience: GitHub maintainers choosing their first agentic workflow. Assume familiarity with issues and pull requests, not gh-aw.
release: v0.16.3
imageGeneration: off
social-title: The Agentics
social-description: Choose a workflow for your repository and see what it can change.
---

# The Agentics deck

## Audience

The catalog in `README.md:3-14` and the installation and review steps in
`docs/issue-triage.md:9-48` suggest maintainers who want to try one workflow.
Explain the difference between a sample and an enabled workflow, then show
how a maintainer can limit what the agent writes. Keep CLI details in notes.

## Preview and deployment

The documentation is plain Markdown. There is no Pages deployment.
Follow the [preview instructions](../cracktro/README.md) to serve the deck.
The preview server generates the caption module from `captions.json`.
For another static HTTP server, first build into a new directory with
`node .agents/skills/cracktro/scaffold.mjs --stage .cracktro-work/site`
and serve that directory instead of the sources.

## Updating the deck

The runtime ships with the deck. Install the pinned skill as described in
the preview instructions. After updating slides, run:

```sh
node .agents/skills/cracktro/scaffold.mjs --sync-scripts
node .agents/skills/cracktro/scaffold.mjs --reading
node .agents/skills/cracktro/verify/ci.mjs --serve
node .agents/skills/cracktro/story/check.mjs
node .agents/skills/cracktro/refresh/evidence.mjs check
```

Keep source links pinned to the public repository. Refresh counts using
[the inventory recipe](../cracktro/refresh/inventory.md) before updating the
slides. Captions come from the slide records; there is no recorded voice track.
