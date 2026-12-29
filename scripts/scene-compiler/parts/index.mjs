/** The part library: name → `(options, pen) => layer | layer[]`, drawn around the part's own origin. */
import { GRIPS, hand } from "./hands.mjs";
import * as marks from "./marks.mjs";
import * as paper from "./paper.mjs";
import * as places from "./places.mjs";
import * as tools from "./tools.mjs";

export { GRIPS, HAND_SCALE, hand } from "./hands.mjs";
export { pen } from "./pen.mjs";

const part = (draw, options = "") => ({ draw, options: options.split(" ").filter(Boolean) });

/** `options` are the fields that a scene can set besides the common ones. */
export const PARTS = {
  hand: part(hand, "grip scale"),
  sheet: part(paper.sheet, "fold foldSize foldInk bow lines radius heavy"),
  card: part(paper.card, "mark radius eyeGap eyeY eyeSize"),
  envelope: part(paper.envelope, "flap dip lining seal front"),
  folder: part(paper.folder, "open label front"),
  tray: part(paper.tray, "reach notch front"),
  clipboard: part(paper.clipboard, "clip margin"),
  calendar: part(paper.calendar, "cols rows marked"),
  checkbox: part(marks.checkbox, "ticked"),
  tick: part(marks.tick),
  prose: part(marks.prose, "count gap"),
  speechBubble: part(marks.speechBubble, "tail mark"),
  tickCluster: part(marks.tickCluster, "count reach spread"),
  pencil: part(tools.pencil),
  flashlight: part(tools.flashlight, "lens beam front"),
  signpost: part(tools.signpost, "arms"),
  chainLink: part(tools.chainLink, "gauge weave front"),
  padlock: part(tools.padlock, "open front"),
  cord: part(tools.cord, "points weight frayed"),
  frame: part(places.frame, "border hang nail"),
};
