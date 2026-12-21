window.CracktroDeck.slide({
  id: "title",
  scope: true,
  css: `
    .opener {
      display: grid; grid-template-columns: 860px 800px;
      height: 100%; align-items: center;
    }
    .opener .collection { font-size: 54px; font-weight: 700; color: var(--mint); }
    .opener h1 { margin-top: 36px; font-size: 110px; }
    .opener .description {
      margin-top: 54px; font-size: 48px; line-height: 1.3; color: var(--sub);
    }
    .opener .description strong { color: var(--ink); font-weight: 650; }
    .opener svg { width: 100%; display: block; }
    .opener text { font: 780 68px var(--sans); }
    .opener .action { font: 650 46px var(--sans); fill: var(--ink); text-anchor: end; }
  `,
  build: ({ h, s, TITLE }) => {
    const paper = "var(--paper)";
    const mint = "var(--mint)";
    const gold = "var(--gold)";
    const tag = "M92 225H397Q413 225 425 238L552 367Q570 385 552 403L425 532Q413 545 397 545H92Q65 545 65 518V252Q65 225 92 225Z";
    const sparkle = "M0 -78Q8 -9 68 0Q8 9 0 78Q-8 9 -68 0Q-8 -9 0 -78Z";
    const illustration = h("svg", {
      viewBox: "0 0 800 840", role: "img",
      "aria-label": "A new issue branches into two possible actions: label the issue or reply to the reporter.",
      "stroke-linecap": "round", "stroke-linejoin": "round",
    },
      s("g", { fill: gold, transform: "translate(-32 58)" },
        s("path", { d: sparkle, transform: "translate(140 151)" }),
        s("path", { d: sparkle, transform: "translate(219 124) scale(.42)" }),
        s("path", { d: sparkle, transform: "translate(62 213) scale(.3)" }),
      ),
      s("g", { transform: "translate(54 35) rotate(-12 310 385)" },
        s("path", { d: tag, fill: "var(--wire)", transform: "translate(0 20)" }),
        s("path", { d: tag, fill: mint, stroke: paper, "stroke-width": 8 }),
        s("circle", { cx: 144, cy: 319, r: 31, fill: "none", stroke: paper, "stroke-width": 9 }),
        s("circle", { cx: 144, cy: 319, r: 10, fill: paper }),
        s("text", { x: 198, y: 342, fill: paper }, "Issue"),
        s("path", { d: "M120 405H358M120 451H286", stroke: paper, "stroke-width": 16 }),
        s("circle", { cx: 483, cy: 385, r: 30, fill: paper }),
      ),
      s("g", { fill: "none", stroke: gold, "stroke-width": 10 },
        s("path", { d: "M533 384H758M758 384V163Q758 96 691 96H676" }),
        s("path", { d: "M758 384V666Q758 733 691 733H676" }),
        s("circle", { cx: 758, cy: 384, r: 17, fill: paper }),
        s("path", { d: "M643 96L584 37H520V101L579 160Z" }),
        s("circle", { cx: 550, cy: 67, r: 6, fill: gold }),
        s("path", { d: "M528 676H628Q646 676 646 694V756Q646 774 628 774H574L536 804V774H528Q510 774 510 756V694Q510 676 528 676Z" }),
        s("path", { d: "M545 710H612M545 739H588" }),
      ),
      s("text", { class: "action", x: 470, y: 112 }, "Label the issue"),
      s("text", { class: "action", x: 470, y: 749 }, "Reply to the reporter"),
    );
    return {
      group: "intro",
      notes: "What: The Agentics is a catalog of reusable GitHub Agentic Workflows.\nWhy: Applying a label and replying to a reporter are different decisions. Ask which one the audience would delegate.\nWhen: Before choosing a workflow, distinguish the samples in the catalog from the workflows running in this repository.",
      el: h("section", { class: "slide agentics" },
        h("div", { class: "opener" },
          h("div", {},
            h("p", { class: "collection" }, TITLE),
            h("h1", {}, "What may an ", h("br"), "agent change?"),
            h("p", { class: "description" }, "A collection of reusable", h("br"),
              h("strong", {}, "GitHub Agentic Workflows")),
          ),
          illustration,
        ),
      ),
    };
  },
});
