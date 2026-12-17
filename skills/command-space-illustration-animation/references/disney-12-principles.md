# Disney 12 Principles Adapted to Editorial Ink Illustrations

Editorial ink illustration is **not** rubber-hose cartoon animation. The static drawing already owns deliberate proportions, fude brush weight, selective dry-brush breaks, open interiors, and quiet negative space. These twelve rules show how to bring organic, hand-animated vitality to those drawings without breaking their graphic voice.

---

## 1. Squash & Stretch — *Posture and silhouette compression, never ink scaling*

Potrace ink is a filled vector outline; scaling an actor (`scaleX(1.06) scaleY(0.92)`) distorts contour thickness, dry-brush gaps, and anatomy.

- **Do:** Compress and extend the overall silhouette through **articulated joints**—bending knees, dropping the pelvis, closing elbows, rolling onto a toe, relaxing a shoulder, or opening a wrist.
- **Do (3D hinged planes only):** Allow subtle directional projection (`scaleX` 0.84–1.0 or verified `hingeAffine`) strictly when a flat door, folder cover, or brochure panel turns in perspective.
- **Reject:** Uniform or squash-scale transforms on ink figures, rubbery pencils, or shearing a single lower-body slab as a substitute for knee bend.

## 2. Anticipation — *Supporting-body preparation without reversing the story*

- **Do:** Load weight into supporting joints before effort (knees soften, front foot takes weight, rear heel lifts, fingers settle around a grip, a bell chimes to cue the hand, a pencil moves briskly to the start of its mark).
- **Reject:** Reversing the primary objective—never push a card deeper into a tray before lifting it, never close a folder lid before opening it, and never spend 25% of the clock erasing before writing.

## 3. Staging — *One unmistakable action and causal eye path*

- **Do:** Keep strong stationary anchors (ground line, tray, folder pocket, door jamb) so motion reads cleanly at `64 × 48` or `160 × 120`. Sequence cause → effect (`bell → hand → card`, `left hand → brochure → contribution`) so the eye never splits between competing performances.
- **Reject:** Moving the whole composition at once, or letting two unrelated clusters fight for focus.

## 4. Straight Ahead Action & Pose-to-Pose — *Key poses first, physical simulation second*

- **Do:** Author intentional **Rest → Cue/Load → Drive Extreme → Calm Closure** poses first so every silhouette reads clearly. Then layer continuous physics (silk ribbon pendulum, paper air drag, wrist follow-through, clapper ring-down) driven by those poses.
- **Reject:** Driving an entire multi-part story from one blind spring, or bringing every joint to a dead stop between adjacent beats.

## 5. Follow-Through & Overlapping Action — *Connected parts never peak in lockstep*

- **Do:** Build real hierarchical chains (`parent: "<actor>"`)—`pelvis → torso → shoulder → forearm → hand`, `folder → ribbon`, `bell → clapper`, `envelope → card`. Stagger initiation and peaks by **55–140 ms** so limbs and loose materials trail and resolve organically after the primary drive completes.
- **Reject:** Bundling hand, sleeve, and card into one rigid slab when wrist articulation matters, or synchronizing every limb's peak to the exact same millisecond.

## 6. Slow In & Slow Out — *Spacing governed by inertia, load, and contact*

- **Do:** Ease smoothly out of stillness, carry speed cleanly through mid-travel, and weight arrivals to the material—heavy wood doors (`SPRINGS.wood`, `ζ = 0.93`) decelerate calmly with zero rebound; light silk ribbons (`SPRINGS.bell`, `ζ = 0.44`) swing past and decay; contacts land decisively and absorb.
- **Reject:** Identical default ease-out on every actor, instant extreme jump by 8% of the clock, or linear mechanical slides.

## 7. Arcs — *Curved spatial paths and measured pivots*

- **Do:** Drive hands, lifted folders, cards, and carried objects along **progress-coupled curved arcs** (`spatialArc`, `poisedArc`, `easedArc`) where both travel and perpendicular bow share the same eased progress function—guaranteeing zero endpoint velocity discontinuity and zero late sideways drift. Rotate hinged objects around exact measured joints.
- **Reject:** Straight-line robotic translation for human hands, or linear-clock bow offsets that hook sideways after the primary spring has settled.

## 8. Secondary Action — *Causal reinforcement, never distraction*

- **Do:** Pair primary actions with quiet, physically motivated secondary responses: a 2–3u inbox tray cushion as a card lifts free, a pencil's single friction settle behind an open door, a satisfied head nod after opening a folder, or 2–3 radial emphasis ticks breathing 10–18u at steady opacity.
- **Reject:** Endless decorative breathing waves, ticks traveling farther than the primary hero, or flickering opacity drops that make ink look broken.

## 9. Timing — *Material weight and readable rhythm*

- **Do:** Differentiate mass through timing and damping:
  - Heavy architectural wood/doors: `freq ~1.0 Hz, ζ ~0.93` (near-critical, zero bounce)
  - Poised human hand lift: `freq ~1.05 Hz, ζ ~0.92`
  - Calm paper / sheets: `freq ~1.35 Hz, ζ ~0.86` (single soft air-cushion settle)
  - Wrist / cuff articulation: `freq ~1.55 Hz, ζ ~0.88`
  - Mechanical key/lock detent: `freq ~2.9 Hz, ζ ~0.64`
  - Silk ribbon / hanging bell: `freq ~2.6–3.0 Hz, ζ ~0.44` (restrained 1–2 cycles)
- **Do:** Keep temporal distribution alive across the beat sequence without burning the final 25% of the clock on an imperceptible spring tail.
- **Reject:** Calling underdamped springs (`ζ < 1.0`) "critically damped" (reserve *critically damped* strictly for `ζ = 1.0`; use *near-critical* or *highly damped* for `ζ = 0.86–0.96`).

## 10. Exaggeration — *Push clarity for actual display size*

- **Do:** Exaggerate the **meaningful visual delta**—folder opening angle, inner page exposure, card lift clearance, contrast between effort stance and relaxed closure—so the action reads effortlessly at `64 × 48` or `160 × 120`.
- **Reject:** Inflating generic bounce, overshoot, or tick scatter to hit an arbitrary pixel-delta number.

## 11. Solid Drawing — *Volume, contacts, and opaque hollow forms*

- **Do:** Keep every dry-brush fleck attached to its owning actor, seal every cut seam with rest-hidden `attachPaths` / `continuations`, lock hollow white interiors with theme-neutral `<mask>` occluders (`mountOccluder`), and enforce 2D contact constraints (`pinPoint`, `linkTracks`, `hingeAffine`, `twoBoneIK`).
- **Reject:** White cracks, skating feet, detached hands, translucent limbs exposing doorframe lines, or arbitrary subpath fallback deletion.

## 12. Appeal — *Warmth, asymmetry, and confident stillness*

- **Do:** Preserve asymmetric human timing (left partner leads, right answers 110–150 ms later), strong lines of action, warm gaze/head arrival, and an attractive held pose that settles into **complete, poised stillness**.
- **Reject:** Robotic mirror symmetry, nervous trembling holds, or chaotic energy that makes the illustration less composed than its static master.
