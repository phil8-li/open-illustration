/** A card with two dot eyes looks out of an open envelope. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed,
  parts: {
    pocket: { part: "envelope", at: [724, 720], angle: -5, depth: 0, front: 3, w: 780, h: 430, flap: 0.5, dip: 0.44, lining: true },
    card: { part: "card", at: [735, 470], angle: 4, depth: 1, w: 520, h: 480, mark: "eyes", eyeGap: 0.34, eyeY: -0.16 },
  },
  contacts: [{ kind: "behind", a: "card.center", b: "pocket.heart" }],
});
