/** A card with two dot eyes looks out of an open envelope. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    pocket: { use: "envelope", at: [724, 700], size: [820, 440], tilt: -5, depth: 1, front: 3, flap: 0.56, dip: 0.46, lining: false },
    card: { use: "card", at: [734, 510], size: [470, 610], tilt: 5, depth: 2, mark: "eyes", eyeGap: 0.27, eyeY: -0.2, eyeSize: 1.08 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"]],
  motion: {
    card: {
      y: [[0, 0], [150, 0], [560, 34], [1200, -74], [1700, -74], [2750, 0], [3300, 0]],
      rotate: [[0, 0], [150, 0], [560, -1.5], [1250, 3.5], [1700, 3.5], [2750, 0], [3300, 0]],
    },
  },
});
