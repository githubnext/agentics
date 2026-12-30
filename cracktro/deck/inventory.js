window.CracktroDeck.slide({
  id: "inventory",
  scope: true,
  css: `
    .inventory-title { padding-top: 12px; }
    .inventories {
      display: grid; grid-template-columns: 745px 1fr; gap: 100px; margin-top: 48px;
    }
    .inventory-key { display: flex; align-items: center; gap: 26px; margin-bottom: 32px; }
    .inventory-key strong { font: 800 112px/1 var(--sans); letter-spacing: -.06em; }
    .inventory-key h3 { margin: 0; font: 720 42px/1.25 var(--sans); }
    .inventory-key code { display: block; color: var(--sub); font: 500 29px/1.4 var(--mono); }
    .catalog { color: var(--wire); }
    .sheets {
      display: grid; grid-template-columns: repeat(10, 42px); justify-content: space-between;
      row-gap: 14px;
    }
    .sheet {
      display: block; width: 42px; height: 48px; position: relative; background: currentColor;
      clip-path: polygon(0 0, 29px 0, 100% 13px, 100% 100%, 0 100%);
    }
    .sheet::before {
      content: ""; position: absolute; inset: 0 0 auto auto; width: 14px; height: 14px;
      background: var(--paper); opacity: .65;
    }
    .sheet::after {
      content: ""; position: absolute; left: 8px; top: 22px; width: 24px; height: 4px;
      background: var(--paper); box-shadow: 0 9px var(--paper);
    }
    .picked { color: var(--gold); }
    .inventory-foot {
      display: flex; gap: 18px; align-items: center; height: 76px; margin-top: 16px;
      font: 700 38px/1.25 var(--sans);
    }
    .sample-name { display: flex; align-items: center; gap: 16px; color: var(--gold); }
    .sample-name::before { content: ""; width: 72px; border-top: 3px solid currentColor; }
    .sample-name .cr-evb { color: inherit; opacity: 1; width: 46px; height: 46px; }
    .sample-name .cr-evb svg { width: 30px; height: 30px; }
    .switchboard {
      margin: 0; padding: 0 28px; list-style: none; background: var(--paper);
      border: 2px solid var(--sub); border-radius: 18px;
    }
    .circuit {
      display: flex; align-items: center; justify-content: space-between;
      height: 70px; font: 600 36px/1.2 var(--sans);
    }
    .circuit + .circuit { border-top: 1px solid color-mix(in srgb, var(--sub) 35%, transparent); }
    .setting {
      display: flex; align-items: center; gap: 20px; color: var(--sub);
      font: 700 28px/1 var(--mono);
    }
    .setting.on, .enabled { color: var(--mint); }
    .toggle {
      display: flex; width: 72px; padding: 5px; border: 3px solid currentColor; border-radius: 40px;
    }
    .toggle::before { content: ""; width: 26px; height: 26px; border-radius: 50%; background: currentColor; }
    .on .toggle { justify-content: flex-end; }
    .source { margin-left: auto; font: 500 26px/1.3 var(--mono); color: var(--sub); }
    .inventories [hidden] { display: none; }
    @keyframes uncover { from { opacity: 0; transform: translateX(-18px); } }
    @keyframes pick-sheet { 50% { transform: translateY(-6px) scale(1.2); } }
    @media (prefers-reduced-motion: no-preference) {
      .selecting .picked { animation: pick-sheet 360ms ease-in-out; }
      .checking .setting, .checking .enabled, .selecting .sample-name {
        animation: uncover 280ms ease-out var(--delay, 0ms) backwards;
      }
      .checking .enabled { --delay: 320ms; }
    }
    .still .inventories *, html.motion-off .inventories * { animation: none; }
  `,
  build: ({ h, stepper }) => {
    const samples = 61;
    const workflows = [
      ["Import Workflow", true],
      ["Link Checker", true],
      ["Daily Repo Goals", false],
      ["Daily Workflow Sync", false],
      ["Maintainer", false],
    ];
    const enabled = workflows.filter(([, on]) => on).length;
    const key = (count, label, path, accent) => h("div", { class: "inventory-key" },
      h("strong", { class: accent }, String(count)),
      h("div", {}, h("h3", {}, label), h("code", {}, path)));
    const sheet = () => h("span", { class: "sheet catalog", "aria-hidden": "true" });
    const example = sheet();
    example.setAttribute("data-cr-chart-mark", "issue-triage");
    const name = h("div", { class: "sample-name" }, "Issue Triage",
      window.CracktroDeck.evidence({
        kind: "yaml",
        title: "Issue Triage sample",
        file: "workflows/issue-triage.md",
        first: 7,
        lines: [
          "on:",
          "  issues:",
          "    types: [opened, reopened]",
        ],
        mark: [8, 9],
        note: "The sample specifies which issue events would trigger it if installed and enabled.",
        href: "https://github.com/githubnext/agentics/blob/139fa09ef17cde4135e696ff8e7af09bc5ddfa6e/workflows/issue-triage.md?plain=1#L7-L9",
      }));
    const settings = workflows.map(([, on], i) => h("span", {
      class: on ? "setting on" : "setting",
      "data-cr-chart-mark": "setting",
      style: `--delay:${i * 65}ms`,
    }, on ? "ON" : "OFF", h("span", { class: "toggle", "aria-hidden": "true" })));
    const question = h("span", {}, "Which are enabled?");
    const answer = h("span", { class: "enabled" }, `${enabled} enabled`);
    const el = h("section", { class: "slide agentics" },
      h("p", { class: "eyebrow" }, "githubnext/agentics · Snapshot 2026-12-21"),
      h("h2", { class: "inventory-title" }, "A sample doesn’t switch itself on"),
      h("div", { class: "inventories" },
        h("div", { "data-cr-chart": "samples" },
          key(samples, "Reusable samples", "workflows/*.md", "catalog"),
          h("div", { class: "sheets" }, ...Array.from({ length: samples - 1 }, sheet)),
          h("div", { class: "inventory-foot" }, example, name)),
        h("div", {},
          key(workflows.length, "Repository workflows", ".github/workflows/*.lock.yml", ""),
          h("ul", { class: "switchboard", "data-cr-chart": "workflow-states" }, ...workflows.map(([label], i) =>
            h("li", { class: "circuit" }, label, settings[i]))),
          h("div", { class: "inventory-foot" }, question, answer,
            h("span", { class: "source" }, "GitHub Actions API")))));
    const board = el.querySelector(".inventories");
    return {
      group: "story",
      el,
      notes: [
        "What: Each sheet is one Markdown file in workflows/, including daily variants. The five switches count separate .lock.yml files in .github/workflows/.",
        "Why: The public Actions API marked Import Workflow and Link Checker active and the other three disabled_manually. These states say nothing about runs or success.",
        "When: This is the 2026-12-21 snapshot at 139fa09. For a new issue, pick Issue Triage from the catalog and inspect what it may change.",
      ].join("\n"),
      ...stepper(2, {
        el,
        onStep(step, total, { instant, direction }) {
          const animate = !instant && direction > 0 && !window.CracktroDeck.reducedMotion();
          board.classList.toggle("checking", animate && step === 1);
          board.classList.toggle("selecting", animate && step === total);
          settings.forEach(setting => { setting.hidden = step === 0; });
          question.hidden = step !== 0;
          answer.hidden = step === 0;
          example.classList.toggle("picked", step === total);
          name.hidden = step !== total;
        },
      }),
    };
  },
});
