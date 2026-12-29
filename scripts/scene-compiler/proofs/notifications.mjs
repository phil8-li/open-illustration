// A10. Two connected gestures: the bell leans into its weighted mouth, and
// a lifted card breaks the top edge of the stack. Only the hand is cut ink.
import { grip } from "./hands.mjs";

const line = (name, d, width, tooth = [], fray = false) => ({ name, d, width, tooth, fray, bow: 0 });

function bell() {
  return {
    depth: 0, pivot: [277, 861],
    strokes: [
      // Solid teardrop handle matching A10 rather than a hollow loop.
      line("handle", "M307 642 C308 604 313 562 321 528",
        [18, 24, 34, 44, 47, 42], [0.46]),
      line("collar", "M281 676 C277 649 288 638 310 639 C335 640 337 662 330 681", [12, 14, 12, 15]),
      line("dome", "M181 835 C162 813 195 790 207 778 C236 749 226 665 306 676 C388 687 339 777 373 808 C381 823 379 838 367 849",
        [13, 16, 13, 15, 12, 14, 17, 21, 15, 14], [0.76]),
      line("lip", "M178 830 C195 865 344 877 370 847", [11, 13, 16, 14, 14], [0.68]),
    ],
    // The clapper is an opening, not a light-coloured disc; the knob crowns the handle.
    fills: [
      "M176 821 C189 777 362 788 376 840 C367 883 185 857 176 821Z " +
        "M263 807 L280 809 C274 816 286 820 283 833 C280 850 243 848 245 830 C246 816 258 816 263 807Z",
      "M299 536 C297 516 310 504 326 507 C341 509 348 523 343 540 C338 552 302 550 299 536Z",
    ],
  };
}

function tray(drop) {
  return {
    depth: 2, pivot: [709, 894], anchors: { lip: [515, 678] },
    strokes: [
      line("left", `M419 ${857 + drop} C415 ${817 + drop} 412 750 409 709 C448 673 475 645 512 616 L533 617`, [20, 18, 15, 13, 12, 14]),
      line("notch", "M409 709 C449 714 504 720 539 728 C548 729 558 772 571 790 C639 796 726 808 798 814 C809 812 824 762 833 756 C899 761 931 768 994 775",
        [13, 15, 14, 16, 14, 13, 15, 16, 14, 16]),
      line("foot", `M417 ${856 + drop} C535 ${874 + drop} 869 ${919 + drop} 977 ${932 + drop} C990 ${934 + drop} 989 ${915 + drop} 990 ${887 + drop} C991 859 992 799 994 774`,
        [17, 19, 19, 21, 20, 21, 19, 17], [0.46, 0.70]),
      line("side", `M984 ${929 + drop} C1012 ${895 + drop} 1068 ${824 + drop} 1082 ${798 + drop} C1087 764 1083 708 1085 660 C1041 656 1004 654 969 651`,
        [17, 20, 18, 16, 14, 12]),
      line("turn", "M994 776 C1026 730 1054 699 1085 661", [16, 18, 16, 13]),
      line("stack", "M464 714 L483 676", [9, 12, 9]),
      line("page", "M483 676 C637 692 893 722 988 734 L972 770", [10, 9, 11, 12, 8]),
    ],
  };
}

function card(indent) {
  return {
    depth: 1, pivot: [757, 545], anchors: { edge: [893, 419], base: [515, 678] },
    strokes: [
      line("edge", "M515 678 C538 606 558 502 570 441 C658 436 774 419 856 403", [14, 16, 12, 14, 12, 15]),
      line("corner", "M920 441 C940 451 954 438 995 460 C984 535 969 635 963 730", [12, 15, 13, 16, 14]),
      line("heading", "M690 510 C754 514 864 520 918 525", [18, 21, 23, 21, 15], [], true),
      line("first", "M604 572 C694 578 833 590 914 596", [10, 14, 16, 15, 11], [], true),
      line("last", `M598 623 C716 634 ${831 - indent} 644 ${908 - indent} ${654 - indent * 0.1}`, [11, 13, 15, 14, 11], [], true),
    ],
    fills: ["M606 507 C605 494 618 480 632 482 C646 482 659 500 655 512 C651 525 640 536 625 531 C613 527 607 520 606 507Z"],
  };
}

function chime(reach) {
  return {
    depth: 3, pivot: [408, 524], accent: true,
    strokes: [
      line("low", "M157 685 C171 689 184 696 201 706", [11, 13, 11, 8]),
      line("high", "M197 630 C205 643 211 656 219 672", [11, 13, 11, 9]),
      line("near", `M${472 - reach} 447 C493 448 504 451 525 455`, [11, 13, 11, 8]),
      line("far", "M496 375 C513 389 529 400 545 416", [11, 13, 12, 9]),
      line("up", `M555 ${338 - reach} C564 358 574 380 580 396`, [11, 13, 11, 8]),
    ],
  };
}

export const variant = { drop: 34, indent: 50, reach: 15 };

export default function notifications({ seed = 10, drop = 0, indent = 0, reach = 0 } = {}) {
  const parts = { bell: bell(), tray: tray(drop), sheet: card(indent), chime: chime(reach), pinch: grip("pinch", 4) };
  const anchor = (part, name) => ({ part, at: parts[part].anchors[name] });
  return {
    version: 1, name: "notifications", family: "compact", seed, parts,
    contacts: [
      { kind: "holds", a: anchor("pinch", "grip"), b: anchor("sheet", "edge") },
      { kind: "behind", a: anchor("sheet", "base"), b: anchor("tray", "lip") },
    ],
  };
}
