/** A card with two dot eyes looks out of an open envelope. */
export const ranges = { tilt: [-8, -2], cardTilt: [2, 8], envW: [790, 860], rise: [-84, -64] };

export default ({ seed = 1207, tilt = -5, cardTilt = 5, envW = 820, rise = -74 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    pocket: { use: "envelope", at: [724, 700], size: [envW, 440], tilt, depth: 1, front: 3, flap: 0.56, dip: 0.46, lining: true },
    card: { use: "card", at: [732, 526], size: [470, 642], tilt: cardTilt, depth: 2, mark: "eyes", eyeGap: 0.27, eyeY: -0.22, eyeSize: 1.08 },
    marks: { use: "tickCluster", at: [1066, 306], size: [100, 0], tilt: 52, depth: 4, count: 2, reach: 62, spread: 24 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"]],
  motion: {
    card: {
      y: [[0, 0], [150, 0], [560, 34], [1200, rise], [1700, rise], [2750, 0], [3300, 0]],
      rotate: [[0, 0], [150, 0], [560, -1.5], [1250, 3.5], [1700, 3.5], [2750, 0], [3300, 0]],
    },
  },
  meta: {
    id: "A35", title: "Come on in", description: "A card with two eyes looks out of an open envelope.", references: ["add-note-micro", "first-project-micro", "notifications"],
    means: "A card ducks into its envelope, rises above its place, waits for an answer and settles back.",
    says: "The card ducks, looks out, waits a moment and settles.", rungWhy: "A dip, a rise and a pause are enough for a card that wants company.",
    beats: [[0, "The card looks out of the envelope"], [150, "It ducks"], [560, "It rises above its place"], [1200, "It waits"], [1700, "It settles back"]],
    guide: { intent: ["invite"], emotion: "warm", contexts: ["micro", "onboarding"], avoid: ["error", "loading"], keywords: ["invite", "invitation", "envelope", "card", "join", "guest", "micro"], alt: "A card with two eyes looks out of an open envelope" },
  },
});
