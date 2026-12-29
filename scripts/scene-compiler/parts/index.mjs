/** The part library: name → `(params, pen) => layer | layer[]`, drawn around the part's own origin. */
import * as marks from "./marks.mjs";
import * as paper from "./paper.mjs";
import * as places from "./places.mjs";
import * as tools from "./tools.mjs";

export { GRIPS, HAND_SCALE, hand } from "./hands.mjs";
export { pen } from "./pen.mjs";

export const PARTS = {
  sheet: paper.sheet, card: paper.card, envelope: paper.envelope, folder: paper.folder, tray: paper.tray, clipboard: paper.clipboard, calendar: paper.calendar,
  checkbox: marks.checkbox, tick: marks.tick, prose: marks.prose, speechBubble: marks.speechBubble, tickCluster: marks.tickCluster,
  pencil: tools.pencil, flashlight: tools.flashlight, signpost: tools.signpost, chainLink: tools.chainLink, padlock: tools.padlock, cord: tools.cord,
  frame: places.frame, bridge: places.bridge,
};
