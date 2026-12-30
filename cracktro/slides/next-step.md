### Choose the limits before you commit {#next-step}

#### Summary

Choose what Issue Triage can write in Markdown. Recompile after each edit and commit both files so GitHub Actions runs the limits you reviewed.

#### Keywords

Issue Triage, gh-aw, gh aw add-wizard, needs-info, safe-outputs, comment limit, gh aw compile, lock file, GitHub Actions

#### Captions

- For “Export crashes”, would you give the agent room for two replies?
- I’d keep it to one. The reporter can send the steps and the error message together, without a second notification.
- If I change my mind later, is editing the source enough?
- No. Actions would still have the old instructions. Recompiling puts your new cap into the workflow that runs, so reviewers can check the two files side by side.

#### Steps

- Reveal the generated lock file beside the Markdown source. The shared needs-info tag shows why both files belong in the same commit.

#### Reading

[
  {"type":"text","text":"If you don’t have the gh-aw extension for GitHub CLI, install it first:"},
  {"type":"code","text":"gh extension install github/gh-aw"},
  {"type":"text","text":"From your repository, run the Issue Triage wizard:"},
  {"type":"code","text":"gh aw add-wizard githubnext/agentics/issue-triage"},
  {"type":"text","text":"How many comments should triage be able to post per run? The sample allows one, enough to ask the reporter of “Export crashes” for steps and an error message. Set your limit under safe-outputs in the Markdown workflow. Allow needs-info only if that label exists in your repository. After each edit, run:"},
  {"type":"code","text":"gh aw compile"},
  {"type":"text","text":"GitHub Actions runs the generated lock file (.lock.yml), not the Markdown source (.md). Compiling carries your changes into that workflow. Commit both files together to the default branch. Review the triage report on the next new or reopened issue."}
]

#### Visualization

slide-type: guide
techniques: illustration, code-listing
composition: juxtaposed
animation: staged-transition
devices: predict-reveal, evidence-drill
continuity: The needs-info tag spans the Markdown source and its generated lock file, tying the example issue to the two files maintainers commit together.

#### Rank

total: 84.8
scores: thesis 3, arc 3, focus 2, encoding 3, evidence 2, voice 2, memorability 2
fingerprint: 08b343ffd179
rubric: 3
ranked: 2026-12-21
why: The tag binds source and generated files into a memorable commit pair, but all instructions appear upfront and narration repeats most of them.
fix: Use progressive reveal under “Set the limits, then commit both files”; explain why compilation must follow each edit.
