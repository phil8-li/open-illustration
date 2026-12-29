/** A friendly eyed card pops cheerfully out of a wax-sealed invitation envelope. */
export const ranges = { tilt: [-12, -7], cardTilt: [5, 10], envW: [790, 856], rise: [-88, -72] };

export default ({ seed = 1207, tilt = -10, cardTilt = 8, envW = 824, rise = -80 } = {}) => ({
  version: 1, name: "invite-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    pocket: { use: "envelope", at: [706, 712], size: [envW, 430], tilt, depth: 1, front: 3, flap: 0.62, dip: 0.36, lining: true, seal: true },
    card: { use: "card", at: [736, 548], size: [436, 634], tilt: cardTilt, depth: 2 },
    eyes: {
      use: "custom", at: [736, 548], tilt: cardTilt, parent: "card", depth: 2.5,
      fills: ["M-90 -168C-90 -196 -38 -196 -38 -166C-38 -138 -90 -138 -90 -168Z", "M38 -160C38 -190 90 -190 90 -158C90 -130 38 -130 38 -160Z"],
    },
    marks: { use: "tickCluster", at: [1084, 286], size: [84, 0], tilt: 48, depth: 4, count: 3, reach: 76, spread: 36 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"], ["eyes", "card"], ["eyes", "pocket"]],
  motion: {
    pocket: { y: [[0, 0], [150, 0], [560, 18], [1200, -10, "out"], [1720, -10], [2750, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -3.2], [1200, 2.4, "out"], [1720, 2.4], [2750, 0], [3300, 0]] },
    card: { y: [[0, 0], [150, 0], [560, 34], [1180, rise, "out"], [1740, rise], [2720, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -4], [1220, 7.5, "out"], [1740, 7.5], [2720, 0], [3300, 0]] },
    eyes: { x: [[0, 0], [950, 0], [1340, 14, "out"], [1740, 14], [2500, 0], [3300, 0]], y: [[0, 0], [950, 0], [1340, -12, "out"], [1740, -12], [2500, 0], [3300, 0]] },
    marks: { x: [[0, 0], [560, 0], [1220, 34, "out"], [1740, 34], [2680, 0], [3300, 0]], y: [[0, 0], [560, 0], [1220, -28, "out"], [1740, -28], [2680, 0], [3300, 0]], rotate: [[0, 0], [560, 0], [1220, 10, "out"], [1740, 10], [2680, 0], [3300, 0]] },
  },
  meta: {
    id: "A35", title: "Come on in", description: "A card with two eyes pops out of a wax-sealed invitation envelope.", references: ["add-note-micro", "first-project-micro", "notifications"],
    means: "A friendly card dips into a wax-sealed invitation envelope, springs high with a welcoming glance as the envelope cushions it, pauses, and settles.",
    says: "The invitation card dips, springs out cheerfully, waits a moment and settles.", rungWhy: "A wax-sealed envelope, a joyful peek, and welcoming ticks read clearly as an invitation.",
    beats: [[0, "The eyed card looks out of the sealed envelope"], [150, "It dips down as the envelope cushions it"], [560, "It springs high out of the envelope with welcoming ticks"], [1200, "It pauses and glances warmly"], [1740, "It settles back to rest"]],
    guide: { intent: ["invite"], emotion: "warm", contexts: ["micro", "onboarding"], avoid: ["error", "loading"], keywords: ["invite", "invitation", "envelope", "card", "seal", "join", "guest", "micro"], alt: "A card with two eyes peeking out of a wax-sealed invitation envelope" },
  },
});
