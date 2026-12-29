// A20 pressure study. All distances are in source units. Moving the pencil
// changes its pose about the point of contact, not the width of the brush.
const stroke = (name, d, width, tooth = []) => ({ name, d, width, tooth, bow: 0 });

function sheet(fold, angle) {
  const corner = [388 + fold, 433 - fold * 0.16];
  // Let the open edge break earlier where the barrel would brush the page.
  const top = Math.max(0, -angle - 45), base = Math.max(0, angle + 45);
  return {
    pivot: [465, 910], depth: 0,
    strokes: [
      stroke("shoulder", `M${704 - top} ${460 - top} C665 404 671 384 633 391 C551 402 474 418 ${corner} C346 476 302 516 281 553`,
        [17, 22, 26, 25, 28, 25, 29, 24], [0.43]),
      stroke("fold", `M${corner} C${401 + fold} 480 ${420 + fold} 527 ${405 + fold} 535 C371 544 312 545 281 556`,
        [21, 22, 19, 17, 20]),
      // Single continuous stroke around both lower corners avoids a seam step
      // at the underside of the bottom-left page corner.
      stroke("perimeter", `M281 552 C276 562 301 595 340 686 C370 750 399 824 430 892 C439 914 446 918 470 915 C595 892 782 843 908 817 C955 807 958 795 937 752 C914 705 895 672 ${872 + base} ${632 + 3 * base}`,
        [23, 25, 28, 27, 29, 28, 27, 28, 30, 28, 25, 19], [0.16, 0.56, 0.88]),
    ],
  };
}

function pencil(tip, angle, reach) {
  const radians = angle * Math.PI / 180;
  const c = Math.cos(radians), s = Math.sin(radians);
  // The variable-length barrel lies between the sharpened wood and the band.
  const point = (u, v) => {
    const x = u + (u > 400 ? reach : 0);
    return [+(tip[0] + x * c - v * s).toFixed(2), +(tip[1] + x * s + v * c).toFixed(2)];
  };
  const edge = (name, u, v) => stroke(name,
    `M${point(u, -67)} C${point(u + 20, -45)} ${point(u + 21, 39)} ${point(u - 5, v - 2)}`,
    [19, 18, 17, 18, 19]);
  return {
    pivot: tip, anchors: { tip }, depth: 2,
    strokes: [
      stroke("wood", `M${point(153, -70)} C${point(109, -52)} ${point(50, -24)} ${tip} C${point(51, 23)} ${point(113, 49)} ${point(157, 68)}`,
        [19, 18, 17, 19, 17, 18, 19]),
      stroke("spine", `M${point(153, -70)} C${point(264, -73)} ${point(362, -69)} ${point(506, -69)}`,
        [22, 23, 22, 24, 25], [0.52]),
      stroke("belly", `M${point(157, 68)} C${point(248, 68)} ${point(351, 73)} ${point(501, 65)}`,
        [25, 29, 32, 28, 24], [0.55]),
      stroke("facet", `M${point(192, -14)} C${point(252, -12)} ${point(391, -16)} ${point(462, -15)}`,
        [13, 15, 15, 13]),
      stroke("shavings", `M${point(153, -70)} C${point(147, -46)} ${point(205, -46)} ${point(192, -14)} C${point(169, 15)} ${point(198, 6)} ${point(187, 34)} C${point(183, 47)} ${point(159, 49)} ${point(157, 68)}`,
        [14, 13, 16, 15, 15, 17]),
      edge("ferrule", 448, 68), edge("band", 505, 65),
      stroke("eraser", `M${point(506, -69)} C${point(598, -73)} ${point(628, -68)} ${point(628, 1)} C${point(629, 73)} ${point(600, 68)} ${point(501, 65)}`,
        [23, 22, 21, 23, 22, 20, 23], [0.22]),
    ],
    fills: [`M${tip} L${point(62, -31)} C${point(77, -19)} ${point(75, 15)} ${point(56, 30)} Z`],
  };
}

export const variants = [
  { angle: -40, reach: 30, fold: 7 }, { angle: -50, fold: -14, curl: 14 },
  { angle: -43, curl: 22, reach: -26 }, { angle: -47, fold: 13, curl: -9 },
  { angle: -39, reach: -12, fold: -9 }, { angle: -45, reach: 39, curl: -12 },
  { angle: -46, fold: -17, reach: -25 }, { angle: -41, curl: 18, fold: 17 },
  { angle: -48, curl: 25, reach: 14 }, { angle: -44, fold: -12, curl: 11 },
];

export default function note({ angle = -45, reach = 0, fold = 0, curl = 0, seed = 20 } = {}) {
  const end = [710, 632];
  const mark = {
    pivot: [519, 643], anchors: { end }, depth: 1,
    strokes: [stroke("swoop", `M519 643 C550 ${606 - curl} 586 ${611 - curl} 620 634 C656 ${661 + curl} 684 657 ${end}`,
      [13, 18, 22, 21, 23, 20, 18])],
  };
  const accents = {
    pivot: [738, 397], depth: 3, accent: true,
    strokes: [
      stroke("rise", "M690 299 C701 324 712 355 720 374", [22, 20, 16, 12]),
      stroke("kick", `M794 294 C786 320 779 345 776 ${369 - 3 * Math.max(0, -angle - 45)}`, [23, 21, 17, 12]),
    ],
  };
  return {
    version: 1, name: "add-note-micro", family: "micro-spot", seed,
    parts: { page: sheet(fold, angle), mark, pencil: pencil(end, angle, reach), accents },
    contacts: [{ kind: "follows", a: { part: "pencil", at: end }, b: { part: "mark", at: end } }],
  };
}
