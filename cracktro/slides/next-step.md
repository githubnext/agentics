### Choose the limits before you commit {#next-step}

#### Summary

Install gh-aw if needed, then add Issue Triage with the wizard. Choose the allowed labels and comment limit, compile your edits and commit both files together.

#### Keywords

Issue Triage, gh-aw, gh aw add-wizard, needs-info, safe-outputs, gh aw compile, lock file

#### Captions

- How do I get that same response to “Export crashes” in my repository?
- Install the gh-aw extension for GitHub CLI if you need it. Run the Issue Triage wizard in your repository.
- Can I let it use needs-info but limit how often it comments?
- Yes. Check that the label exists, then allow it and set the comment limit in the Markdown file. Compile your edits and commit both files together.

#### Reading

[
  {"type":"text","text":"If you don’t have the gh-aw extension for GitHub CLI, install it first:"},
  {"type":"code","text":"gh extension install github/gh-aw"},
  {"type":"text","text":"From your repository, run the Issue Triage wizard:"},
  {"type":"code","text":"gh aw add-wizard githubnext/agentics/issue-triage"},
  {"type":"text","text":"Check that the needs-info label exists in your repository. In the Markdown workflow, allow that label and set the comment limit under safe-outputs. After editing, run:"},
  {"type":"code","text":"gh aw compile"},
  {"type":"text","text":"Commit the Markdown source (.md) and the generated lock file (.lock.yml) together to the default branch. Review the triage report on the next new or reopened issue."}
]

#### Visualization

slide-type: guide
techniques: illustration, code-listing
composition: juxtaposed
animation: staged-transition
continuity: The needs-info tag spans the Markdown source and its generated lock file, tying the example issue to the two files maintainers commit together.

#### Rank

total: 84.8
scores: thesis 3, arc 3, focus 2, encoding 3, evidence 2, voice 2, memorability 2
fingerprint: 08b343ffd179
rubric: 3
ranked: 2026-12-21
why: The tag binds source and generated files into a memorable commit pair, but all instructions appear upfront and narration repeats most of them.
fix: Use progressive reveal under “Set the limits, then commit both files”; explain why compilation must follow each edit.
