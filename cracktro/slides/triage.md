### We know it crashed. Now what? {#triage}

#### Summary

For the fictional “Export crashes” report, the Issue Triage sample directs the agent to ask for reproduction steps in one comment and apply `needs-info` if available, rather than guess priority.

#### Keywords

Issue Triage, issue-triage.md, missing details, reproduction steps, priority, needs-info, safe outputs, comment limit, show evidence

#### Captions

- Imagine you open your inbox and see just two words: “Export crashes.” What would you want the agent to do first?
- I’d hold off on marking it urgent. We can’t tell whether one file failed or everyone is blocked.
- What could the agent do while we wait to find out?
- Ask which steps reproduce the crash and what error appeared. If the repository has a needs-info label, add it.
- Could that turn into a string of automated comments?
- This sample’s safe outputs limit what the agent can write. It gets one comment per run, so those questions belong together.

#### Steps

- Cross out the priority flag because the report gives no evidence of impact.
- Turn the switch toward a clarifying reply and attach `needs-info` if that label exists.

#### Reading

[
  {"type":"text","text":"The fictional issue “Export crashes” has no description. The crossed-out flag means the agent leaves priority unset: the report doesn’t say who is affected or how much work is blocked."},
  {"type":"text","text":"The switch points to a reply instead: “What steps trigger the crash? Do you see an error message?” The sample’s safe outputs allow at most one comment per run, so the agent asks both questions together. It adds the needs-info label only if the repository already has it."}
]

#### Visualization

slide-type: diagram
techniques: illustration, flow-diagram
composition: single
animation: staged-transition
devices: predict-reveal, direct-labels, evidence-drill

#### Rank

total: 100
scores: thesis 3, arc 3, focus 3, encoding 3, evidence 3, voice 3, memorability 3
fingerprint: f2fee42e18ee
review: 51f23faa-d2b3-4bbc-9d1f-4c17fce04f28
rubric: 3
ranked: 2026-12-30
why: The lever turning away from a crossed-out urgency flag toward one concrete reply makes restraint memorable, with the fictional case and actual limits clearly distinguished.
fix: Use the flow-diagram technique to land the final reveal under “Ask for reproduction steps before assigning priority.”
