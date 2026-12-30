### A sample doesn’t switch itself on {#inventory}

#### Summary

The Agentics catalog offers reusable Markdown samples, while GitHub Actions reports which of the repository’s own workflows are enabled.

#### Keywords

Issue Triage, lock files, workflow states, Import Workflow, Link Checker, Daily Repo Goals, Daily Workflow Sync, Maintainer, show evidence

#### Captions

- If I see Issue Triage in the catalog, will it respond when I open an issue here?
- No. The catalog is a shelf of examples. Look at this repository’s separate workflow files, then check their settings in Actions.
- So the two switches marked on tell me what ran?
- They tell you what was enabled, not what ran. Issue Triage is still on the shelf. Let’s see what it would be allowed to change.

#### Steps

- The switchboard shows Import Workflow and Link Checker enabled, with Daily Repo Goals, Daily Workflow Sync and Maintainer disabled.
- One sheet in the catalog is identified as Issue Triage, a sample separate from the switchboard.

#### Reading

[
  {"type":"text","text":"On 2026-12-21, githubnext/agentics had 61 top-level Markdown files in workflows/, including daily variants. Six rows of ten sheets and one highlighted sheet represent those files. The highlighted sample is Issue Triage."},
  {"type":"text","text":"The separate switchboard represents five .github/workflows/*.lock.yml files, not a subset of the catalog. The public GitHub Actions API reported two enabled workflows. These settings do not count runs."},
  {"type":"table","caption":"Repository workflow settings on 2026-12-21","columns":["Workflow","State"],"rows":[["Import Workflow","Enabled"],["Link Checker","Enabled"],["Daily Repo Goals","Disabled"],["Daily Workflow Sync","Disabled"],["Maintainer","Disabled"]]}
]

#### Visualization

slide-type: data
analytical-intent: part-to-whole, comparison
narrative-pattern: contrast
techniques: unit-chart
composition: juxtaposed
animation: progressive-reveal
devices: pictograms, highlight

#### Evidence

verified: 139fa09ef17cde4135e696ff8e7af09bc5ddfa6e 2026-12-21
code: workflows/
config: .github/workflows/

#### Rank

total: 97
scores: thesis 3, arc 3, focus 3, encoding 3, evidence 3, voice 3, memorability 2
fingerprint: 48b3c66054b3
review: 51f23faa-d2b3-4bbc-9d1f-4c17fce04f28
rubric: 3
ranked: 2026-12-30
why: The dated sample grid and five named switches distinguish availability from enablement; narration usefully separates enablement from execution.
fix: Use the unit-chart technique to isolate the disconnected Issue Triage document under “Check what’s enabled, not just what’s available.”
