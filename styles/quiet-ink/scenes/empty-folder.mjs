/** A wide-open empty folder leans on its spine, yawning open to invite its first file. */
export const kind = "page";
export const options = { engine: "gesture" };

const SPINE = [254, 1018]; // The folder rests and pivots on its lower-left spine corner.

export default () => ({
  version: 1, name: "quiet-empty-folder", family: "compact", seed: 47, duration: 4000,
  parts: {
    folder: {
      use: "custom", at: SPINE, tilt: -4, depth: 1, pivot: SPINE,
      // Back panel rising to a clear top-left tab, sweeping down the spine and into the base.
      strokes: [
        { name: "back", d: "M 864 -420 C 860 -560 854 -700 846 -744 C 840 -774 824 -786 792 -784 C 656 -776 520 -764 404 -752 L 356 -844 C 338 -876 318 -890 282 -888 L 78 -872 C 42 -868 24 -848 24 -808 C 20 -580 14 -320 4 -60 C 2 -18 22 0 64 2 C 190 8 310 6 440 0", width: [17, 24, 34, 42, 34, 24, 17] },
      ],
      // Deep solid-black empty inner pocket between back panel and pulled-open front flap, with subtle hollow slits.
      fills: [
        "M 16 -24 L 22 -640 C 276 -664 560 -686 854 -694 L 892 -290 L 230 -240 L 42 -12 Z " +
        "M 122 -554 C 240 -568 370 -578 510 -584 C 370 -566 242 -554 122 -554 Z " +
        "M 90 -430 C 140 -438 192 -442 246 -446 C 194 -434 142 -428 90 -430 Z",
      ],
    },
    front: {
      use: "custom", at: SPINE, tilt: -4, depth: 2, pivot: SPINE,
      // Front cover pulled generously open forward, completely blank inside and out.
      silhouette: "M 224 -492 L 1018 -540 L 892 -18 L 28 -10 Z",
      strokes: [
        { name: "flap", d: "M 32 -12 C 98 -178 164 -336 218 -464 C 232 -498 252 -512 292 -514 C 534 -528 776 -540 990 -548 C 1026 -550 1040 -532 1030 -494 C 990 -344 944 -192 894 -58 C 880 -22 860 -8 820 -6 C 580 6 320 12 40 4", width: [16, 24, 34, 46, 38, 26, 17] },
      ],
    },
  },
  // The front flap pulls open wider to show the empty pocket, holds open, then eases back as the back counter-rocks.
  motion: {
    front: {
      rotate: [[0, 0], [180, 0], [1080, 9.5, "inOut"], [1580, 9.5], [2380, -2.2, "inOut"], [2780, 0, "soft"], [4000, 0]],
    },
    folder: {
      rotate: [[0, 0], [240, 0], [1130, -3.2, "inOut"], [1630, -3.2], [2430, 0.9, "inOut"], [2840, 0, "soft"], [4000, 0]],
    },
  },
});

/** The folder never leaves the spine corner that it rests on. */
export const contacts = [{ part: "folder", at: SPINE }, { part: "front", at: SPINE }];
