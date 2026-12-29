/** A friendly eyed card pops cheerfully out of a wax-sealed invitation envelope. */
export const ranges = { tilt: [-12, -6], cardTilt: [4, 10], envW: [790, 860], rise: [-102, -82] };

export default ({ seed = 1207, tilt = -9, cardTilt = 7, envW = 824, rise = -94 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    pocket: { use: "envelope", at: [714, 704], size: [envW, 436], tilt, depth: 1, front: 3, flap: 0.64, dip: 0.36, lining: true, seal: true },
    card: { use: "card", at: [734, 534], size: [452, 646], tilt: cardTilt, depth: 2 },
    eyes: {
      use: "custom", at: [734, 534], tilt: cardTilt, parent: "card", depth: 2.5,
      fills: ["M-88 -164C-88 -188 -42 -188 -42 -162C-42 -136 -88 -136 -88 -164Z", "M38 -158C38 -184 84 -184 84 -156C84 -130 38 -130 38 -158Z"],
    },
    marks: { use: "tickCluster", at: [1084, 286], size: [86, 0], tilt: 48, depth: 4, count: 3, reach: 78, spread: 36 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"], ["eyes", "card"], ["eyes", "pocket"]],
  motion: {
    pocket: { y: [[0, 0], [150, 0], [560, 18], [1200, -10, "out"], [1720, -10], [2750, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -3.2], [1200, 2.4, "out"], [1720, 2.4], [2750, 0], [3300, 0]] },
    card: { y: [[0, 0], [150, 0], [560, 32], [1180, rise, "out"], [1740, rise], [2720, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -4], [1220, 7.5, "out"], [1740, 7.5], [2720, 0], [3300, 0]] },
    eyes: { x: [[0, 0], [950, 0], [1340, 14, "out"], [1740, 14], [2500, 0], [3300, 0]], y: [[0, 0], [950, 0], [1340, -12, "out"], [1740, -12], [2500, 0], [3300, 0]] },
    marks: { x: [[0, 0], [560, 0], [1220, 36, "out"], [1740, 36], [2680, 0], [3300, 0]], y: [[0, 0], [560, 0], [1220, -30, "out"], [1740, -30], [2680, 0], [3300, 0]], rotate: [[0, 0], [560, 0], [1220, 11, "out"], [1740, 11], [2680, 0], [3300, 0]] },
  },
  meta: {
    id: "A35", title: "Come on in", description: "A card with two eyes pops out of a wax-sealed invitation envelope.", references: ["add-note-micro", "first-project-micro", "notifications"],
    means: "A friendly card dips into a wax-sealed invitation envelope, springs high with a welcoming glance as the envelope cushions it, pauses, and settles.",
    says: "The invitation card dips, springs out cheerfully, waits a moment and settles.", rungWhy: "A wax-sealed envelope, a joyful peek, and welcoming ticks read clearly as an invitation.",
    beats: [[0, "The eyed card looks out of the sealed envelope"], [150, "It dips down as the envelope cushions it"], [560, "It springs high out of the envelope with welcoming ticks"], [1200, "It pauses and glances warmly"], [1740, "It settles back to rest"]],
    guide: { intent: ["invite"], emotion: "warm", contexts: ["micro", "onboarding"], avoid: ["error", "loading"], keywords: ["invite", "invitation", "envelope", "card", "seal", "join", "guest", "micro"], alt: "A card with two eyes peeking out of a wax-sealed invitation envelope" },
  },
});
