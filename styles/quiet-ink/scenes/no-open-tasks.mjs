/** A cat sleeps in the bend of a big brushed tick. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { tail: 14 } };

export default () => ({
  version: 1, name: "quiet-no-open-tasks", family: "compact", seed: 111, duration: 4000,
  parts: {
    tick: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [],
      fills: ["M 232 548 C 300 520 360 566 408 640 C 440 690 462 730 486 768 C 640 530 870 284 1170 118 C 1220 92 1270 136 1236 184 C 1010 446 820 720 664 984 C 646 1016 620 1030 584 1030 L 452 1030 C 420 1030 398 1016 384 986 C 338 880 278 760 204 646 C 180 604 190 566 232 548 Z"],
    },
    tail: {
      use: "custom", at: [0, 0], depth: 2, pivot: [842, 520], parent: "cat",
      strokes: [{ name: "tail", d: "M 838 508 C 910 540 946 620 940 706 C 936 780 900 836 852 846", width: [30, 38, 44, 42, 36, 30, 22] }],
    },
    cat: {
      use: "custom", at: [0, 0], depth: 3, pivot: [600, 640],
      silhouette: "M 470 392 C 560 310 720 300 810 380 C 890 456 880 580 800 634 C 700 690 540 690 430 640 C 330 640 246 570 262 470 L 256 366 L 330 408 L 392 404 L 446 344 Z",
      strokes: [
        { name: "back", d: "M 474 402 C 560 312 720 304 808 384 C 884 460 876 578 796 630 C 700 682 560 684 440 640", width: [17, 24, 32, 38, 32, 24, 17] },
        { name: "head", d: "M 488 500 C 484 452 470 398 450 344 C 428 360 408 380 390 402 C 368 398 346 400 326 406 C 304 390 280 376 254 366 C 252 402 254 436 262 468 C 236 540 280 620 356 634 C 420 644 470 616 490 566", width: [17, 22, 27, 30, 27, 22, 17] },
        { name: "eye-left", d: "M 288 498 C 296 514 314 516 324 502", width: [16, 20, 16] },
        { name: "eye-right", d: "M 372 502 C 382 516 400 514 408 498", width: [16, 20, 16] },
      ],
    },
  },
  // One slow breath, and the tail swings once.
  motion: {
    cat: { bend: [[0, 0], [180, 0], [1300, 1, "soft"], [2700, 0, "soft"], [4000, 0]] },
    tail: { rotate: [[0, 0], [240, 0], [1080, -13, "inOut"], [2020, 7, "soft"], [2770, 0, "soft"], [4000, 0]] },
  },
});

/** The cat breathes in: its back comes up, its belly stays on the tick. */
export const bend = {
  cat: [([x, y]) => { const t = Math.max(0, (640 - y) / 330) * Math.max(0, Math.min(1, (x - 440) / 160)); return [x + 6 * t, y - 26 * t]; }],
};

/** The belly lies on the tick. */
export const contacts = [{ part: "cat", at: [560, 660] }];
