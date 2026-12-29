// A11. Split the contour into loaded sweeps so the hand and the bubble
// share a grip but keep independent brush histories.
import { grip } from "./hands.mjs";

const line = (name, d, width, tooth = [], fray = false) => ({ name, d, width, tooth, fray, bow: 0 });

function speaking(lift) {
  return {
    depth: 1, pivot: [542, 367], anchors: { edge: [394, 534], overlap: [778, 364] },
    strokes: [
      line("back", "M375 518 C364 509 357 503 351 495 C309 510 277 517 239 519 C268 492 295 465 313 435",
        [16, 17, 13, 11, 14, 17, 20]),
      line("rise", `M313 435 C278 319 406 ${186 - lift} 579 ${189 - lift} C709 ${188 - lift} 774 252 778 353`,
        [20, 22, 19, 20, 17, 16, 18, 21], [0.24, 0.56, 0.84]),
      line("rest", "M778 350 C782 519 602 597 418 548", [19, 21, 19, 17, 19, 17, 16], [0.35, 0.64]),
    ],
    fills: [
      "M432 386 C434 360 457 347 475 360 C493 374 484 411 459 412 C440 412 429 402 432 386Z",
      "M523 378 C527 357 542 343 560 352 C581 360 580 384 564 400 C557 412 516 402 523 378Z",
      "M609 372 C614 349 632 338 648 345 C673 357 667 388 644 396 C625 403 604 390 609 372Z",
    ],
  };
}

function reply(sag) {
  return {
    depth: 0, pivot: [920, 500], anchors: { edge: [1066, 657], overlap: [778, 364] },
    strokes: [
      line("arch", "M778 364 C855 305 1052 339 1102 406 C1136 442 1148 486 1146 523",
        [17, 19, 16, 18, 20, 18, 17], [0.34, 0.68]),
      line("tail", "M1146 523 C1161 550 1198 575 1232 564 C1195 588 1157 591 1125 585 C1117 607 1104 626 1091 639",
        [17, 18, 13, 9, 13, 15, 16, 20]),
      line("sag", `M1033 669 C869 ${702 + sag} 697 ${652 + sag} 705 516`, [20, 22, 19, 18, 19, 21], [0.26, 0.74]),
      line("speak", "M804 493 C891 476 971 477 1056 495", [10, 16, 20, 19, 15], [0.81], true),
      line("reply", `M835 541 C890 535 ${941 + sag} 537 ${1001 + sag} 552`, [10, 19, 20, 18], [0.75], true),
    ],
  };
}

function ticks(reach) {
  return {
    depth: 2, pivot: [568, 305], accent: true,
    strokes: [
      line("top", `M${253 - reach} ${251 - reach} C267 262 284 278 292 286`, [11, 13, 11, 9]),
      line("middle", "M221 307 C246 312 253 314 275 319", [11, 14, 12, 9]),
      line("bottom", "M224 379 C239 371 250 364 270 356", [12, 14, 11, 9]),
      line("first", "M813 202 C803 222 799 240 796 262", [13, 16, 12, 9]),
      line("second", `M${871 + reach} ${247 - reach} C850 261 834 277 819 290`, [12, 15, 12, 9]),
    ],
  };
}

export const variant = { lift: 47, sag: 40, reach: 21 };

export default function chats({ seed = 11, lift = 0, sag = 0, reach = 0 } = {}) {
  const parts = {
    answer: reply(sag), voice: speaking(lift), sound: ticks(reach),
    "left-hand": grip("left-hand", 3), "right-hand": grip("right-hand", 4),
  };
  const anchor = (part, name) => ({ part, at: parts[part].anchors[name] });
  return {
    version: 1, name: "chats", family: "compact", seed, parts,
    contacts: [
      { kind: "holds", a: anchor("left-hand", "grip"), b: anchor("voice", "edge") },
      { kind: "holds", a: anchor("right-hand", "grip"), b: anchor("answer", "edge") },
      { kind: "behind", a: anchor("answer", "overlap"), b: anchor("voice", "overlap") },
    ],
  };
}
