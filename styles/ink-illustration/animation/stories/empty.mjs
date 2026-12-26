import { hoist } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const LID_PIVOT = [1045, 946];
// Outer silhouette of the lid, used to mask the hamper's hidden right wall at rest and while tipping.
const LID_OCCLUDER = [
  [908, 424], [975, 424], [1055, 480], [1120, 585], [1174, 740],
  [1168, 860], [1100, 948], [1035, 952], [960, 905], [892, 804],
  [854, 764], [824, 680], [816, 580], [848, 476],
];

// Tier 1: the leaning lid tips gently outward on its floor edge and settles back against the hamper.
export default {
  key: "ink/empty",
  style: "ink",
  name: "empty",
  id: "A27",
  title: "Room for the first thing",
  src: "artwork/empty-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy: "The lid tilts outward cleanly while a rest-hidden wall segment preserves the hamper flank.",
  means: "The hamper stands open and ready for the first item.",
  says: "The leaning lid tips slightly outward on its base and settles back to rest.",
  trigger: "hover",
  holds: false,
  duration: 1240,
  reducedMotion: "The open hamper and resting lid stay still.",
  beats: [
    { at: 0, label: "The leaning lid tips gently outward from the hamper rim" },
    { at: 460, label: "The lid holds briefly at its poise angle" },
    { at: 680, label: "The lid settles calmly back against the side" },
  ],
  rig: {
    basePivot: [0, 0],
    cuts: [
      {
        name: "lid",
        fromIsland: 0,
        polygon: [
          [894, 434], [912, 420], [1180, 420], [1180, 956],
          [972, 956], [916, 876], [881, 790], [866, 774], [806, 756], [806, 434],
        ],
        baseExcludePolygon: [
          [894, 434], [912, 420], [1180, 420], [1180, 956],
          [972, 956], [916, 876], [881, 790], [866, 774], [806, 756], [806, 434],
        ],
        includeIslands: [2, 3, 6, 7, 8, 10, 11, 14, 15, 21],
        pivot: LID_PIVOT,
        layer: "front",
      },
    ],
    continuations: [
      {
        name: "hamper-wall",
        d: "M 901 434 L 866 786",
        strokeWidth: 13,
        strokeLinecap: "butt",
        pivot: [0, 0],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    const tip = hoist(5.2, { at: 0, out: 460, hold: 220, back: 480, easeOut: "inOut", easeBack: "cinematic" });
    ctx.track("lid", { rotate: tip });
    const occ = mountOccluder(stage, {
      name: "lid-occ",
      targets: [{ actor: "hamper-wall" }],
      pivot: LID_PIVOT,
      polygon: LID_OCCLUDER,
    });
    if (occ) ctx.track(occ.mover, { rotate: tip });
  },
};
