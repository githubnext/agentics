window.CracktroDeck.slide({
  id: "next-step",
  scope: true,
  css: `
    .next-heading { margin: 14px 0 40px; }
    .next-heading h2 { font-size: 88px; }
    .next-commands {
      display: grid; grid-template-columns: 454px 1fr; align-items: center;
      row-gap: 24px; padding: 32px;
      background: var(--paper); border-left: 9px solid var(--mint); border-radius: 8px 24px 24px 8px;
    }
    .next-commands strong { color: var(--mint); font: 680 36px/1.25 var(--sans); }
    .next-commands code { font: 600 37px/1.3 var(--mono); white-space: nowrap; user-select: all; }
    .next-body { display: grid; grid-template-columns: 980px 680px; align-items: center; }
    .next-actions { display: grid; align-items: center; padding-right: 64px; }
    .next-action { grid-area: 1 / 1; padding-left: 34px; border-left: 6px solid var(--gold); }
    .next-action strong { display: block; font: 730 46px/1.2 var(--sans); }
    .next-action p { margin-top: 12px; color: var(--sub); font-size: 37px; }
    .next-action code { color: var(--gold); font: 600 40px/1.2 var(--mono); white-space: nowrap; }
    .next-action p code { font-size: 35px; }
    .next-links { display: flex; gap: 42px; align-items: center; margin-top: 40px; }
    .next-links a { font: 640 35px/1.3 var(--sans); }
    .next-links .cr-evb {
      display: inline-flex; gap: 12px; width: auto; height: auto; padding: 10px 18px;
      color: var(--sub); background: var(--paper); opacity: 1; border: 2px solid var(--wire); border-radius: 16px;
      font: 650 27px/1.2 var(--sans); white-space: nowrap;
    }
    .next-links .cr-evb:is(:focus-visible, :hover) { color: var(--ink); border-color: var(--mint); }
    .next-links .cr-evb svg { width: 28px; height: 28px; }
    .next-body:not(.next-pair) :is(.next-compile, .cr-evb), .next-pair .next-review {
      opacity: 0; visibility: hidden; transform: translateY(16px);
    }
    .next-animate :is(.next-action, .cr-evb) {
      transition: transform 300ms ease-out, opacity 200ms ease, visibility 200ms;
      transition-delay: 180ms;
    }
    .next-animate:not(.next-pair) :is(.next-compile, .cr-evb), .next-animate.next-pair .next-review {
      transition-delay: 0s;
    }
    .next-art { display: block; width: 680px; height: 500px; }
    .next-file { fill: var(--ink); font: 700 39px var(--mono); text-anchor: middle; }
    .next-tag { fill: var(--paper); font: 750 46px var(--mono); }
    .next-source { transform: translate(188px, 60px) rotate(-6deg); }
    .next-lock { transform: translate(188px, 60px) rotate(-6deg); opacity: 0; }
    .next-spark { transform: translate(470px, 68px) scale(.72); }
    .next-pair .next-source { transform: translate(10px, 78px) rotate(-5deg); }
    .next-pair .next-lock { transform: translate(388px, 54px) rotate(5deg); opacity: 1; }
    .next-pair .next-spark { transform: translate(566px, 68px); }
    .next-animate :is(.next-source, .next-lock, .next-spark) {
      transition: transform 460ms cubic-bezier(.2,.8,.25,1), opacity 280ms ease;
    }
    .still .next-action, .still .cr-evb, .still .next-source, .still .next-lock, .still .next-spark,
    .cr-still .next-body *, .motion-off .next-body * { transition: none !important; }
    @media (prefers-reduced-motion: reduce) { .next-body * { transition: none !important; } }
  `,
  build: ({ h, s, stepper }) => {
    const page = (name, label, color) => s("g", { class: name },
      s("path", { d: "M22 0H214L282 68V340Q282 362 260 362H22Q0 362 0 340V22Q0 0 22 0Z",
        fill: "var(--paper)", stroke: color, "stroke-width": 6 }),
      s("path", { d: "M214 0V52Q214 68 230 68H282", fill: color }),
      s("text", { class: "next-file", x: 141, y: 114 }, label),
      s("path", { d: name === "next-source" ? "M34 160H230M34 202H152M68 244H242" : "M38 202H244",
        fill: "none", stroke: color, "stroke-width": 13, "stroke-linecap": "round" }),
      ...(name === "next-lock" ? [
        s("circle", { cx: 141, cy: 202, r: 58, fill: "var(--mint)" }),
        s("path", { d: "M112 200L134 222L173 182", fill: "none", stroke: "var(--paper)",
          "stroke-width": 13, "stroke-linecap": "round", "stroke-linejoin": "round" }),
      ] : []));
    const sparkle = (x, y, r) => s("path", {
      transform: `translate(${x} ${y}) scale(${r})`, fill: "var(--gold)",
      d: "M0 -1Q.12 -.12 1 0Q.12 .12 0 1Q-.12 .12 -1 0Q-.12 -.12 0 -1Z",
    });
    // The folded pages and tag are opaque paths, not rectangular label backgrounds.
    const art = s("svg", { class: "next-art", viewBox: "0 0 680 500", role: "img",
      "data-cracktro-see-through-text": "ignore" },
      page("next-lock", ".lock.yml", "var(--mint)"),
      page("next-source", ".md", "var(--wire)"),
      s("g", { transform: "translate(126 325) rotate(4)" },
        s("path", { d: "M4 54L55 4Q60 0 69 0H423Q440 0 440 17V103Q440 120 423 120H69Q60 120 55 116L4 66Q-2 60 4 54Z",
          fill: "var(--mint)", stroke: "var(--paper)", "stroke-width": 7 }),
        s("circle", { cx: 67, cy: 60, r: 15, fill: "var(--paper)" }),
        s("text", { class: "next-tag", x: 111, y: 76 }, "needs-info")),
      s("g", { class: "next-spark" }, sparkle(0, 0, 58), sparkle(65, 37, 25), sparkle(48, -34, 14)));
    const guide = "https://github.com/githubnext/agentics/blob/139fa09ef17cde4135e696ff8e7af09bc5ddfa6e/docs/issue-triage.md";
    const evidence = window.CracktroDeck.evidence({
      kind: "markdown",
      title: "Issue Triage: after editing",
      file: "docs/issue-triage.md",
      first: 42,
      lines: ["After editing, run `gh aw compile` and commit both the Markdown workflow and its generated lock file to the default branch."],
      mark: [42],
      note: "Compiling keeps the workflow GitHub Actions runs in sync with the limits you reviewed.",
      href: "https://github.com/githubnext/agentics/blob/139fa09ef17cde4135e696ff8e7af09bc5ddfa6e/docs/issue-triage.md?plain=1#L42",
    });
    evidence.append("Why both files?");
    evidence.setAttribute("aria-label", "Why both files? Show evidence from the Issue Triage guide");
    const review = h("div", { class: "next-action next-review" },
      h("strong", {}, "How many comments per run?"),
      h("p", {}, "The sample allows one. Set your limit under ", h("code", {}, "safe-outputs"), " in the Markdown file."),
      h("p", {}, "Allow ", h("code", {}, "needs-info"), " only if the label exists."));
    const compile = h("div", { class: "next-action next-compile" },
      h("strong", {}, "After each edit, run ", h("code", {}, "gh aw compile")),
      h("p", {}, "GitHub Actions runs the generated ", h("code", {}, ".lock.yml"), " file, not the ", h("code", {}, ".md"), " source."),
      h("p", {}, "Commit both files to the default branch."));
    const body = h("div", { class: "next-body" },
      h("div", {},
        h("div", { class: "next-actions" }, review, compile),
        h("div", { class: "next-links" },
          h("a", { target: "_blank", rel: "noopener noreferrer", href: guide },
            "Issue Triage guide ", h("span", { "aria-hidden": "true" }, "↗")),
          evidence)),
      art);
    const el = h("section", { class: "slide agentics" },
      h("p", { class: "eyebrow" }, "Issue Triage in your repository"),
      h("div", { class: "next-heading" }, h("h2", {}, "Choose the limits before you commit")),
      h("div", { class: "next-commands" },
        h("strong", {}, "Install gh-aw if needed"),
        h("code", {}, "gh extension install github/gh-aw"),
        h("strong", {}, "Add Issue Triage"),
        h("code", {}, "gh aw add-wizard githubnext/agentics/issue-triage")),
      body);
    const labels = [
      "Choose a comment limit in the Markdown workflow. The sample allows one comment per run.",
      "Compiling turns your Markdown edits into the .lock.yml workflow GitHub Actions runs. Commit both files together.",
    ];
    return {
      el, group: "finale",
      notes: [
        "What: If needed, install the gh-aw extension for GitHub CLI with gh extension install github/gh-aw. From your repository, run gh aw add-wizard githubnext/agentics/issue-triage.",
        "Why: For “Export crashes”, one reply can ask for both the steps and the error. Would you keep that cap? Check that needs-info exists before allowing it under safe-outputs.",
        "When: Advance to reveal the file GitHub Actions runs. After each Markdown edit, run gh aw compile and commit the .md and .lock.yml together to the default branch. Check the next triage report.",
      ].join("\n"),
      ...stepper(1, {
        el, describe: step => labels[step],
        onStep(step, total, { instant }) {
          body.classList.toggle("next-animate", !instant && !window.CracktroDeck.reducedMotion());
          body.classList.toggle("next-pair", step === 1);
          art.setAttribute("aria-label", labels[step]);
        },
      }),
    };
  },
});
