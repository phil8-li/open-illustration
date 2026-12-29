/** A card with two dot eyes looks out of an open envelope. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed,
  parts: {
    pocket: { use: "envelope", at: [724, 700], size: [820, 440], tilt: -5, depth: 1, front: 3, flap: 0.56, dip: 0.46, lining: false },
    card: { use: "card", at: [738, 455], size: [470, 500], tilt: 5, depth: 2, mark: "eyes", eyeGap: 0.27, eyeY: -0.13, eyeSize: 1.08 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"]],
});
