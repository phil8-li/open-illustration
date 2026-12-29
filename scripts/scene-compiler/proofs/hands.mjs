// The only complete shapes reused in the studies. The cuts pass through the
// existing seams at the fingertips, not through the objects held in the grip.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { area, bounds, flatten, intersection, toPath } from "../geometry.mjs";

const sources = {
  "notifications-v3.svg": "456d3210f4cfb1b5c3a9f3bd4586891269da3d0251912487a1a62cc8b655e91d",
  "chats-v3.svg": "82a75a377cc7e02e0ff903799fbff97f2cefe4195506375947eef5416d4313af",
};

const cuts = {
  pinch: {
    source: "notifications-v3.svg", pivot: [1108, 322], grip: [893, 419],
    clip: [[760, 110], [760, 380], [791, 408], [808, 405], [818, 382], [847, 385],
      [850, 397], [847, 414], [821, 456], [875, 488], [931, 439], [942, 427],
      [955, 422], [963, 437], [975, 442], [1000, 431], [1320, 421], [1320, 110]],
    thumb: "M861 406 C890 379 913 367 948 409 C925 437 898 472 863 454 C844 443 851 419 861 406Z",
  },
  "left-hand": {
    source: "chats-v3.svg", pivot: [304, 653], grip: [394, 534],
    clip: [[104, 570], [321, 553], [359, 522], [381, 511], [396, 480], [466, 480],
      [428, 541], [422, 557], [433, 570], [452, 565], [467, 567], [485, 589], [485, 880], [104, 880]],
    thumb: "M354 537 C393 495 450 484 433 525 C423 542 403 548 396 561 L368 556Z",
  },
  "right-hand": {
    source: "chats-v3.svg", pivot: [1146, 765], grip: [1066, 657],
    clip: [[930, 702], [965, 687], [978, 686], [998, 690], [1018, 682], [1023, 660],
      [976, 600], [1052, 600], [1082, 632], [1101, 645], [1330, 689], [1330, 932], [930, 932]],
    thumb: "M1030 658 C1003 634 1025 607 1064 629 L1097 646 L1080 681 L1049 690Z",
  },
};

export function grip(name, depth) {
  const { source, pivot, grip, clip, thumb } = cuts[name];
  const file = new URL(`../../../styles/ink-illustration/artwork/${source}`, import.meta.url);
  const svg = readFileSync(file, "utf8");
  const sha256 = createHash("sha256").update(svg).digest("hex");
  if (sha256 !== sources[source]) throw new Error(`Review the ${name} cut: ${source} changed`);
  const ink = flatten(svg.match(/ d="([^"]+)"/)[1]);
  // Keep the connected drawing, including the sleeve's broken ink, not its
  // detached flecks. Close pinholes at the finger joints; leave palms open.
  const sleeve = r => name === "left-hand" ? bounds([r])[2] < 330 : bounds([r])[0] > 1100;
  const rings = intersection(ink, [clip]).filter(r => {
    const a = area(r);
    return Math.abs(a) > 500 || (a < 0 && sleeve(r));
  });
  return {
    depth, pivot, anchors: { grip }, source, sha256, clip,
    fills: [toPath(rings)], silhouette: thumb,
    texture: rings.filter(r => area(r) < 0 && sleeve(r)).map(r => {
      const box = bounds([r]);
      return { at: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], box, motif: `${source}:${box}` };
    }),
  };
}
