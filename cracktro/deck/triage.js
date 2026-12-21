CracktroDeck.slide({
  id: "triage",
  scope: true,
  css: `
    .mast, .limits { display: flex; align-items: center; justify-content: space-between; }
    .mast { margin-bottom: 12px; }
    .cr-evb {
      display: inline-flex; gap: 12px; width: auto; height: auto; padding: 10px 18px;
      color: var(--sub); opacity: 1; border: 2px solid var(--wire); border-radius: 16px;
      font: 650 27px/1.2 var(--sans); white-space: nowrap;
    }
    .cr-evb:is(:focus-visible, :hover) { color: var(--ink); border-color: var(--mint); }
    .cr-evb svg { width: 28px; height: 28px; }
    .junction { position: relative; height: 510px; margin: 22px 0; }
    .junction svg { width: 100%; height: 100%; display: block; }
    .ticket { position: absolute; top: 122px; left: 42px; }
    .ticket strong { display: block; margin: 22px 0 8px; font: 760 58px/1.1 var(--sans); letter-spacing: -.04em; }
    .ticket p { font-size: 35px; color: var(--sub); }
    .tag { display: flex; align-items: center; gap: 18px; margin-top: 40px; font-size: 30px; }
    .tag code { font: 650 31px/1.2 var(--mono); border-radius: 32px; padding: 8px 18px;
      background: var(--mint); color: var(--paper); }
    .choice { position: absolute; left: 1074px; right: 0; top: 104px; transform: translateY(-50%); }
    .choice.reply { top: 406px; }
    .choice strong { display: block; font: 750 49px/1.1 var(--sans); letter-spacing: -.03em; }
    .choice p { margin-top: 12px; color: var(--sub); font-size: 36px; line-height: 1.24; }
    .reply .answer strong { color: var(--mint); }
    .choice > div { position: absolute; width: 100%; top: 50%; translate: 0 -50%; }
    .answer, .tag, .barrier { opacity: 0; transform: translateY(14px); visibility: hidden; }
    .question, .answer, .tag, .barrier { transition: opacity .24s, transform .32s, visibility .24s; }
    .arm { transform-origin: 670px 255px; transition: transform .4s ease-in-out; }
    @keyframes triage-weigh-options {
      0%, 100% { transform: rotate(0deg); }
      25% { transform: rotate(-24deg); }
      75% { transform: rotate(24deg); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .active[data-step="0"] .arm { animation: triage-weigh-options 2.8s ease-in-out; }
    }
    .route { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset .48s; }
    [data-step="1"] .priority .question, [data-step="2"] .question {
      opacity: 0; visibility: hidden; transform: translateY(-14px);
    }
    [data-step="1"] .priority .answer, [data-step="1"] .barrier,
    [data-step="2"] :is(.answer, .barrier, .tag) {
      opacity: 1; transform: none; visibility: inherit; transition-delay: .2s;
    }
    [data-step="2"] .arm { transform: rotate(42deg); }
    [data-step="2"] .route { stroke-dashoffset: 0; transition-delay: .18s; }
    [data-step="2"] .reply .answer, [data-step="2"] .tag { transition-delay: .52s; }
    .limits { border-top: 2px solid var(--wire); padding-top: 24px; font-size: 36px; }
    .limits strong { color: var(--mint); }
    .still .question, .still .answer, .still .tag, .still .barrier, .still .arm, .still .route,
    .cr-still .junction *, .motion-off .junction * { transition: none !important; animation: none !important; }
    @media (prefers-reduced-motion: reduce) { .junction * { transition: none !important; } }
  `,
  build({ h, s, stepper }) {
    const rule = CracktroDeck.evidence({
      kind: "markdown",
      title: "Issue Triage: missing details",
      file: "workflows/issue-triage.md",
      first: 61,
      lines: [
        "If essential details are missing:",
        "",
        "- apply `needs-info` when that label exists",
        "- ask only the specific questions needed to proceed",
        "- do not guess a type, priority, or solution",
      ],
      mark: [63, 64, 65],
      note: "The sample tells the agent to ask for the missing facts before assigning priority.",
      href: "https://github.com/githubnext/agentics/blob/139fa09ef17cde4135e696ff8e7af09bc5ddfa6e/workflows/issue-triage.md?plain=1#L61-L65",
    });
    rule.append("Read the triage rule");
    rule.setAttribute("aria-label", "Read the triage rule: show evidence");
    const limit = CracktroDeck.evidence({
      kind: "yaml",
      title: "Issue Triage: safe outputs",
      file: "workflows/issue-triage.md",
      first: 30,
      lines: ["  add-comment:", "    max: 1", "  set-issue-type:", "    max: 1"],
      mark: [30, 31],
      note: "This sample allows at most one comment per run.",
      href: "https://github.com/githubnext/agentics/blob/139fa09ef17cde4135e696ff8e7af09bc5ddfa6e/workflows/issue-triage.md?plain=1#L30-L33",
    });
    limit.append("Show limits");
    limit.setAttribute("aria-label", "Show limits: safe outputs evidence");

    const path = (d, attrs = {}) => s("path", { d, ...attrs });
    const lower = "M670 255 L807 379 Q837 406 878 406 H953";
    const switchboard = s("svg", {
      viewBox: "0 0 1660 510", "aria-hidden": "true", fill: "none",
      stroke: "var(--wire)", "stroke-width": 6, "stroke-linejoin": "round", "stroke-linecap": "round",
    },
      path("M4 78 H459 L536 155 V432 H4 Z", { fill: "var(--paper)" }),
      path("M459 78 V155 H536 M5 324 H535", { "stroke-width": 3 }),
      path("M536 255 H670 L807 131 Q837 104 878 104 H953", { "stroke-dasharray": "12 16" }),
      path(lower, { "stroke-dasharray": "12 16" }),
      path(lower, { class: "route", pathLength: 1, stroke: "var(--mint)", "stroke-width": 12 }),
      s("circle", { cx: 670, cy: 255, r: 78, fill: "var(--paper)" }),
      path("M670 194 V206 M670 304 V316 M609 255 H621"),
      s("g", { class: "arm", stroke: "var(--gold)", fill: "var(--paper)" },
        path("M670 237 L786 244 V266 L670 273 Z"),
        s("circle", { cx: 786, cy: 255, r: 21, fill: "var(--gold)" }),
        s("circle", { cx: 670, cy: 255, r: 32 }),
        path("M660 244 L681 265", { "stroke-width": 9 }),
      ),
      s("g", { stroke: "var(--gold)", fill: "var(--paper)" },
        path("M930 158 V53 Q955 33 982 52 T1031 50 V118 Q1006 137 982 119 T930 121"),
        path("M909 41 L1043 166", { class: "barrier", "stroke-width": 13 }),
      ),
      s("g", { stroke: "var(--mint)", fill: "var(--paper)" },
        path("M938 355 H1014 Q1038 355 1038 379 V425 Q1038 448 1014 448 H979 L938 475 V448 Q914 448 914 425 V379 Q914 355 938 355 Z"),
        path("M942 389 H1010 M942 414 H988"),
      ),
    );
    const choice = (name, question, title, detail) =>
      h("div", { class: `choice ${name}` },
        h("div", { class: "question" }, h("strong", {}, question)),
        h("div", { class: "answer" }, h("strong", {}, title), h("p", {}, detail)),
      );
    const el = h("section", { class: "slide agentics" },
      h("div", { class: "mast" }, h("p", { class: "eyebrow" }, "Issue Triage · Sample workflow"), rule),
      h("h2", {}, "We know it crashed. Now what?"),
      h("div", { class: "junction" },
        switchboard,
        h("div", { class: "ticket" },
          h("div", { class: "eyebrow" }, "Fictional issue"),
          h("strong", {}, "Export crashes"),
          h("p", {}, "No description."),
          h("div", { class: "tag" }, h("code", {}, "needs-info"), "if available"),
        ),
        choice("priority", "Mark it urgent?", "Leave priority unset", "We don’t know who’s affected or how much work is blocked."),
        choice("reply", "Ask for details?", "Ask the reporter", "“What steps trigger the crash? Do you see an error message?”"),
      ),
      h("div", { class: "limits" },
        h("p", {}, h("strong", {}, "Safe outputs"), " limit what the agent can write. Here: one comment per run."),
        limit,
      ),
    );
    return {
      group: "story",
      el,
      notes: [
        "What: Imagine someone opens ‘Export crashes’ with no description. Pause for a vote: mark it urgent or ask for details?",
        "Why: The title gives us a symptom, not the impact. Advance to rule out a priority, then show the question and the existing label. This is a fictional example, not a run.",
        "When: Before installing a sample, check its safe outputs. The prompt guides the decision; the configuration limits what can be written.",
      ].join("\n"),
      ...stepper(2, {
        el,
        describe: [
          "The priority flag is crossed out. We don’t know the impact of the crash.",
          "The switch turns toward a reply asking for reproduction steps and an error message. Add needs-info only if the label exists.",
        ],
      }),
    };
  },
});
