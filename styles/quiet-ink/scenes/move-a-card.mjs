/** A hand sets a card down in the second column. Its place in the first one is empty. */
export const kind = "sheet";
export const options = { engine: "gesture", breathingGap: { hand: 16 } };

export default () => ({
  version: 1, name: "quiet-move-a-card", family: "compact", seed: 91, duration: 4000,
  parts: {
    columns: {
      use: "custom", at: [-36, 0], depth: 1,
      strokes: [
        { name: "first", d: "M 138 1020 C 128 740 124 460 128 196 C 128 160 146 144 180 142 C 320 134 460 130 590 132 C 624 132 640 150 642 184 C 648 460 646 740 638 1010", width: [18, 24, 32, 38, 32, 24, 18] },
        { name: "second", d: "M 760 1014 C 754 740 752 460 756 188 C 756 154 774 138 808 136 C 930 128 1060 124 1190 124 C 1224 124 1240 142 1242 176 C 1250 460 1250 740 1244 1002", width: [18, 24, 32, 38, 32, 24, 18] },
        // Two corners are left of the place that the card came from.
        { name: "place-top", d: "M 200 540 C 197 500 197 466 200 430 C 203 406 216 397 240 395 C 280 391 312 390 346 390", width: [17, 22, 26, 22, 17] },
        { name: "place-bottom", d: "M 596 640 C 599 684 598 716 594 752 C 591 776 578 785 554 787 C 516 791 484 792 448 792", width: [17, 22, 26, 22, 17] },
      ],
    },
    card: {
      use: "custom", at: [1010, 452], tilt: -7, depth: 3, pivot: [1010, 452], parent: "hand",
      silhouette: false,
      strokes: [],
      fills: ["M -250 -30 C -150 -40 -50 -42 60 -34 C 84 -32 94 -20 94 4 C 98 104 96 196 88 288 C 86 312 72 324 48 326 C -50 334 -150 334 -242 326 C -266 324 -278 312 -280 288 C -286 190 -286 96 -282 6 C -280 -16 -270 -28 -250 -30 Z"],
    },
    hand: {
      use: "custom", at: [1010, 452], depth: 4, pivot: [1010, 452],
      silhouette: "M 340 -300 C 210 -308 94 -276 14 -204 C -60 -136 -114 -66 -106 -16 C -94 32 -34 12 10 -46 C -10 18 -14 86 38 98 C 106 102 150 42 200 4 C 246 -28 298 -40 350 -42 Z",
      strokes: [
        { name: "fingers", d: "M 340 -300 C 210 -308 94 -276 14 -204 C -60 -136 -114 -66 -106 -16 C -94 32 -34 12 10 -46 C 38 -84 66 -112 96 -138", width: [18, 24, 32, 36, 30, 24, 17] },
        { name: "thumb", d: "M 22 -56 C -10 18 -14 86 38 98 C 106 102 150 42 200 4 C 246 -28 298 -40 350 -42", width: [17, 24, 32, 34, 28, 22, 17] },
        { name: "cuff", d: "M 330 -334 C 352 -230 360 -120 356 -4", width: [24, 38, 46, 36, 22] },
      ],
    },
  },
  // The hand takes the card back to its old place, lifts it over and sets it down. The card hangs behind the hand.
  motion: {
    hand: {
      x: [[0, 0], [180, 0], [1080, -556, "inOut"], [1420, -556], [1620, -566, "soft"], [2560, 0, "inOut"], [4000, 0]],
      y: [[0, 0], [180, 0], [560, -70, "out"], [1080, -8, "in"], [1420, -8], [1640, -46, "out"], [2100, -86, "soft"], [2560, 8, "in"], [2760, 0, "out"], [4000, 0]],
    },
    card: { rotate: [[0, 0], [230, 0], [620, -8, "out"], [1140, 5, "soft"], [1420, 7, "soft"], [1960, 11, "soft"], [2600, -4, "soft"], [2830, 0, "soft"], [4000, 0]] },
  },
});

/** The fingers never let go. */
export const contacts = [{ part: "card", at: [1010, 452], on: "hand" }];
