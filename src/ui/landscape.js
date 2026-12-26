// Landscape of the daily summary, ported from Pécule. Its sun follows the energy intake.
const TREE = "M0 -48l-8 22h4l-9 16h6l-9 15h32L7-10h6L4-26h4Z";
const BIRDS = [
  { x: 217, y: 47, left: "M0 0q-4-5-10-4", right: "M0 0q2-6 10-7" },
  { x: 195, y: 58, left: "M0 0q-2-4-7-3", right: "M0 0q2-4 7-5" },
];

// The outer group places each tree so that the animated path pivots around its trunk.
const trees = Array.from({ length: 26 }, (_, i) => {
  const scale = 0.45 + Math.sin(i * 12) * 0.17 + i * 0.017;
  return `<g transform="translate(${174 + i * 9} ${142 - i * 2.15}) scale(${scale})"><path class="tree" style="--tree:${i}" d="${TREE}"/></g>`;
}).join("");

// Horizontal and vertical drifts have different periods, which gives a wandering flight.
const birds = BIRDS.map(
  ({ x, y, left, right }) =>
    `<g class="bird"><g class="bird-drift"><g transform="translate(${x} ${y})"><path class="wing" d="${left}"/><path class="wing wing-right" d="${right}"/></g></g></g>`,
).join("");

/** The sun rises from behind the hills at 0 to the top of the sky at 1. */
function sunPosition(progress) {
  const x = 246 + progress * 38;
  const y = 100 - Math.sin((progress * Math.PI) / 2) * 66;
  return `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
}

/** Decorative: the caller must also give the values as text. Both arguments go from 0 to 1. */
export function landscape(progress, forecast) {
  const projection =
    forecast > progress
      ? `<circle class="sun-forecast" r="24" transform="${sunPosition(forecast)}"/>`
      : "";
  // Each render replaces the markup: resuming from the page clock keeps the scenery from jumping back.
  const sceneTime = (performance.now() / 1000).toFixed(2);
  return `<svg class="nz-scene-art landscape" viewBox="0 0 400 210" aria-hidden="true" style="--scene-time:-${sceneTime}s">
<g class="sun" transform="${sunPosition(progress)}"><circle class="sun-halo" r="36"/><circle r="24"/></g>
<path class="hill-1" d="M0 112Q95 29 191 80T400 45V210H0"/>
<path class="hill-2" d="M0 100Q145 138 268 85T400 57V210H0"/>
${projection}
<path class="hill-3" d="M0 94Q99 46 226 105T400 90V210H0"/>
<path class="hill-4" d="M0 153Q160 157 270 119T400 82V210H0"/>
<g class="trees">${trees}</g>
<g class="birds">${birds}</g></svg>`;
}
