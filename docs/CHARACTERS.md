# A character from one drawing

Start with an original profile of your own. This is a kit for adapting a drawing, not a project mascot. The two examples are [one person](../styles/quiet-ink/characters/person.mjs) and [one small animal](../styles/quiet-ink/characters/animal.mjs). Their poses are controls, **not** separate drawings. In a repository checkout run `node scripts/characters.mjs` to write each SVG and a proof sheet under `.local/characters/`. In each pair of rows read rest, look, reach, carry, push, walk, jump, sit.

## Draw and cut

1. Draw one three-quarter or side view in a 220 × 165 point frame, y down. Put the weight on one leg. Keep one solid shape, clear space around the face and one eye dot. A long limb should have enough intermediate points to show a bend. Use outlines, not SVG stroke attributes.
2. Separate the far limb, legs, feet, head, eye, body, near limb, held object and near hand. Keep a complete shoulder under the body and complete hidden fingers. Order from back to front. Give a hollow object a `hide` silhouette: it cuts out earlier ink before its own `ink` paints. Leave paper transparent. Use absolute M, L, Q, C and Z, repeat every command, use spaces between numbers and close every subpath. No arcs, transforms, colors or relative paths.
3. Mark the hip and neck, the centers of shoulder and wrist, the ankle, the toe that contacts the floor and the point in the palm that actually grips. Put the object's contact at that exact local point. For a second hand, mark another point **on the object**, not an independently animated wrist.
4. Name each part and joint once. Round trip the rest drawing before adding movement. During a reach, keep the hand below the chin. For a jump, lift the feet explicitly. On landing bring the toes back, then the body, then the tail. Check the negative space where a sleeve meets the face at every extreme.

## Copy this starter

Save as an `.mjs` in the repository root. The tiny walking bird is a template: replace all paths and joints with yours. The repository helper writes a transparent, joined SVG. The runtime works in a browser and has no dependencies; the file writer and SVG merger are checkout tools only.

```js
import { writeFileSync } from 'node:fs';
import { createCharacter } from './animation/engine/character.mjs';
import { characterSvg } from './scripts/characters.mjs';
const master = {
  version:1, name:'study', width:220, height:165, pivot:'hip', neck:'neck', plants:['foot'],
  joints:{ hip:[96,105], neck:[111,72], leg:[93,101], foot:[93,141] },
  parts:[
    { id:'leg', bone:['leg','foot'], middle:'knee', side:-1,
      ink:'M90 99 L91 120 L91 142 L95 142 L96 120 L97 99 Z' },
    { id:'toe', pin:'foot', ink:'M90 139 Q103 138 112 143 L91 144 Z' },
    { id:'body', ink:'M52 81 Q109 43 133 78 Q124 129 76 110 Z' },
    { id:'head', region:'head', ink:'M101 71 Q111 29 137 50 L155 59 L135 65 Q125 86 101 71 Z M107 69 Q116 39 132 52 L130 65 Q125 77 107 69 Z' },
    { id:'eye', region:'eye', center:[125,56], ink:'M122 56 C122 52 128 52 127 57 Q124 60 122 56 Z' },
  ],
};
const look = { shift:[3,2], turn:-12, lean:3, look:[1,-1] };
const frame = createCharacter(master).pose(look);
console.log(frame.joints.foot, frame.joints.knee);
writeFileSync('.local/study.svg', characterSvg(master,look));
```

Create `.local/` first. To make another pose, change just `look` and the output name. In an installed package use the existing `animation/engine/character.mjs` subpath. Pass the frame's ordered `parts` to a renderer that performs transparent erase then even-odd fill. For a 1448 × 1086 film, scale both outlines and joints by 1448/220 once. Never convert the proof sheet into a master.

## Controls and checks

See the [type declarations](../animation/engine/character.d.mts). A body part needs only `id` and `ink`. `shift` moves the hip; `lean` and `turn` are clockwise degrees. `breath` and `squash` are fractional changes along the spine. `look` is an eye offset; `blink` is 0–1. A limb's `bone:[start,end]` follows both pins. `bends:{tail:8}` bows an unjointed part eight points along its normal at mid-length. `middle:'knee'` instead solves equal upper and lower lengths; `length` defaults to the rest span and `side` selects a bend direction (1 or −1). In y-down coordinates `side:1` bows along `[-dy,dx]`, clockwise from start→end (down for a rightward arm); `side:-1` bows the other way. An unreachable target keeps contact but stretches the limb: lean the body or step closer. The examples fail above 105% of full reach.

- `plants` lists fixed contact points. Move one only via `targets:{toe:[x,y]}`. `ankles:{toe:'ankle'}` carries the ankle, and `roll:{toe:18}` rotates the shoe around the planted toe. Place the toe at the front tip on the sole and pin the shoe there, not at the ankle. Positive roll is clockwise: the heel of a right-facing shoe lifts.
- `pin:'grip'` moves the hand rigidly. Add a `region:'object'` layer with `when:'carry'`, `pin:'grip'`, `contact:[x,y]`, and `grips:{wrist:[u,v]}` in the object's coordinates. Use `bone:['shoulder','grip']` for the primary arm; the second arm ends at `wrist`. Other parts live in the master's 220 × 165 coordinates. An object may instead be drawn around `[0,0]` as in the examples: the engine maps `contact` to `grip`, so any local origin works if `ink`, `hide` and `grips` share it. Set `object:'carry'` and target only `grip`. The solver places the second wrist. An object layer is not a second character drawing.
- Optional `fastView:{ink,hide}` replaces that part only at absolute `speed` ≥ `swapSpeed` (default 1, in design points/ms). Never crossfade. Use `seat:true` or `air:true` to include a static environmental layer marked `when:'seat'` or `when:'air'`.
- Inspect every pose large and at 1× in both polarities. Check whether the soles and object really touch the drawn contacts. Sample the pose controls between frames and compare `frame.joints` with the planted points and `frame.objectGrips`; the error must stay within one point. The tests measure joints and check the actual shoe and hand outlines against the ground pins and object contours. They cannot judge anatomy or gesture. Run `node --test test/quiet-characters.test.mjs` and add your character to the test while reviewing it.

## Paint without the checkout tools

For each nearer layer with `hide`, wrap **all earlier ink** in a masked group. Paint that nearer layer after the group. Here a simple foreground outline covers the middle of one far line. Use a unique mask ID for each such layer and instance. Black and white occur only in the luminance mask; they never paint the page.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 165" fill="currentColor" fill-rule="evenodd">
  <defs>
    <mask id="cover" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="165">
      <rect width="220" height="165" fill="white"/>
      <path fill="black" d="M80 40 L140 40 L140 120 L80 120 Z"/>
    </mask>
  </defs>
  <g mask="url(#cover)"><path d="M30 75 L190 76 L190 80 L30 82 Z"/></g>
  <path d="M78 38 L142 38 L142 122 L78 122 Z M82 42 L138 42 L138 118 L82 118 Z"/>
</svg>
```

## Early trials

Before the final limb-length and sleeve adjustments, one fresh automated viewer named 16/16 shuffled, unlabelled poses without a list (8/8 per character). After the final `<= 105%` limb-reach, `animal.reach`, and `person.sit` fixes, a 3-viewer blind unprompted retest on a newly shuffled 16-pose sheet (`characters-final/blind.png`, zero-context automated viewers, no pose list provided) achieved **15/16 poses named unanimously (3/3 viewers each; 45/48 individual guesses)**: all 8 `person` poses and 7/8 `animal` poses (`rest`, `look`, `reach`, `carry`, `push`, `jump`, `sit`) hit 3/3, while `animal/walk` scored 0/3 in a still frame (read as crouching/leaning forward because short legs show stride best in motion). These are automated diagnostics, not human recognition rates. A separate fresh maker used this guide alone to make a third character with four poses in two attempts. The longest pose took nine lines, with zero reported joint drift. The maker flagged ambiguity about arm endpoints, bend direction, object coordinates, toe roll and masks; the examples above clarify those points.
