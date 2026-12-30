(() => {
  const TITLE = "The Agentics";
  // SVG presentation attributes already use our theme tokens. Keep them
  // ahead of the runtime's automatic light-mode color conversion.
  const svgColors = ["paper", "mint", "gold", "wire"].map(name => `
    .agentics [fill="var(--${name})"] { fill: var(--${name}); }
    .agentics [stroke="var(--${name})"] { stroke: var(--${name}); }
  `).join("");
  const css = `
    ${svgColors}
    .agentics {
      --ink: light-dark(#111b39, #f4f7ff);
      box-sizing: border-box; padding: 105px 130px 130px;
      color: var(--ink); font: 450 40px/1.35 var(--sans);
    }
    .agentics :is(h1,h2,p) { margin: 0; }
    .agentics :is(h1,h2) { font: 760 92px/1.06 var(--sans); }
    .slide.agentics :is(h1,h2,strong,text) { letter-spacing: normal; }
    .agentics .eyebrow { font: 650 28px/1.3 var(--mono); letter-spacing: .08em;
      text-transform: uppercase; color: var(--mint); }
    .agentics a { color: var(--mint); text-underline-offset: .16em; }
    .agentics :focus-visible { outline: 5px solid var(--gold); outline-offset: 7px; }
  `;
  const theme = {
    base: [8, 14, 34],
    pal: ["#111e44", "#16204a", "#102e40", "#151c37"],
    grid: [139, 167, 255, 0.03, 0.075],
    accent: ["#65f2c2", "#839fff", "#ffce6c", "#adcaff"],
    cell: 40,
    ang: 0,
    prog: [0],
  };
  window.CracktroDeck.create({
    scheme: "auto",
    autoStep: false,
    sound: false,
    tokens: {
      "--paper": "#121c36", "--sub": "#bdccec",
      "--mint": "#65f2c2", "--gold": "#ffce6c", "--wire": "#839fff",
    },
    lightTokens: {
      "--paper": "#fff", "--sub": "#425378",
      "--mint": "#006449", "--gold": "#873f00", "--wire": "#384fc5",
    },
    width: 1920,
    height: 1080,
    css,
    themes: { intro: theme, story: theme, finale: theme },
    solo: { intro: "The Agentics" },
    last: "finale",
    type: {
      sans: '"Mona Sans", -apple-system, "Segoe UI", sans-serif',
      mono: '"Monaspace Neon", ui-monospace, Menlo, monospace',
      faces: [
        { family: "Mona Sans", src: 'url("fonts/MonaSansVF.woff2") format("woff2")', weight: "200 900", stretch: "100% 125%", display: "block" },
        { family: "Monaspace Neon", src: 'url("fonts/MonaspaceNeonVF.woff") format("woff")', weight: "200 800", display: "block" },
      ],
    },
    captions: window.CracktroCaptions,
    voice: window.CracktroVoice,
    kit: () => ({ TITLE }),
  });
})();
