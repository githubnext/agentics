# The Agentics · Interactive tour

What should an agent do with a bug report that says only “Export crashes”?
Explore the difference between a catalog sample and an enabled workflow,
then inspect the rules that guide [Issue Triage](../docs/issue-triage.md).

## Preview

From the repository root, install the pinned skill once with GitHub CLI,
then start the preview server with Node.js:

```sh
gh skill install githubnext/cracktro skills/cracktro@v0.16.3 --agent universal --force </dev/null
node .agents/skills/cracktro/serve.mjs --port 4329
```

Open <http://127.0.0.1:4329/>. The deck uses JavaScript modules and JSON
metadata, so opening `index.html` directly from disk won't work.

Use **Right** and **Left** to step through the story, **G** for the slide
map, **C** for captions and **N** for speaker notes. Select an evidence
button to read the workflow source behind a decision.

## Editing

See [the deck layout](../.github/cracktro.md) for the pinned
[Cracktro](https://github.com/githubnext/cracktro) release and update
commands. Edit a slide in `deck/` together with its matching record in
`slides/`. [The slide index](slides.md) sets the order. The
[inventory recipe](refresh/inventory.md) documents the snapshot.

The scaffolded engine is distributed under the [MIT license](LICENSE).
Font licenses are included in `fonts/`.
