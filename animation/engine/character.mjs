/** Pure point deformation for filled character outlines. Coordinates are in design points. */
const subtract = ([x,y],[u,v]) => [x-u,y-v];
const add = ([x,y],[u,v]) => [x+u,y+v];
const clamp = t => Math.max(0,Math.min(1,t));
const number = v => Math.round(v*100)/100;
const origin = [0,0];
const point = (p,id) => {
  if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) throw new TypeError(`Invalid point: ${id}`);
  return p;
};
function rotate([x,y],degrees) {
  const t = degrees*Math.PI/180, c = Math.cos(t), s = Math.sin(t);
  return [x*c-y*s,x*s+y*c];
}

/** Axial distance follows the joint endpoints, thickness does not stretch.
 * The free bow peaks at the midpoint and contributes nothing at either pin. */
export function bendAlong(p, a, b, start, end, bow = 0) {
  const [dx,dy] = subtract(b,a), [vx,vy] = subtract(end,start), [x,y] = subtract(p,a);
  const len = Math.hypot(dx,dy), reach = Math.hypot(vx,vy);
  if (!len || !reach) throw new RangeError('A limb needs two different joints');
  const t = (x*dx+y*dy)/(len*len), u = clamp(t);
  const side = (dx*y-dy*x)/len + 4*u*(1-u)*bow;
  const along = u + (t-u)*len/reach;
  return [start[0]+along*vx-side*vy/reach,start[1]+along*vy+side*vx/reach];
}

// Materialize coordinate pairs once; map controls as well as endpoints. The
// rig format deliberately excludes relative commands, arc flags and H/V.
function parse(d,id) {
  const tokens = d.match(/[MLCQZ]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  if (d.replace(/[\s,]/g,'') !== tokens.join('') || tokens[0] !== 'M' || tokens.at(-1) !== 'Z') throw new TypeError(`Invalid outline: ${id}`);
  const segments = [];
  for (let i=0; i<tokens.length;) {
    const command = tokens[i++], arity = {M:1,L:1,C:3,Q:2,Z:0}[command];
    if (arity === undefined) throw new TypeError(`Repeat each command in ${id}`);
    segments.push(command);
    for (let j=0;j<arity;j++) segments.push(point([Number(tokens[i++]),Number(tokens[i++])],id));
  }
  return fn => segments.map(s => typeof s === 'string' ? s : point(fn(s),id).map(number).join(' ')).join(' ');
}

export function createCharacter(master) {
  const { joints:rest, parts, plants, pivot, neck } = master;
  if (master.version !== 1 || !rest[pivot] || !rest[neck]) throw new TypeError('Expected a v1 rig with a pivot and neck');
  for (const [key,p] of Object.entries(rest)) point(p,key);
  const prepare = ({ink,hide},id) => ({ink:parse(ink,id), hide:hide && parse(hide,id)});
  const layers = parts.map(p => {
    for (const key of p.bone ?? (p.pin ? [p.pin] : [])) if (!rest[key]) throw new TypeError(`Unknown joint ${key}`);
    return { ...p, standard:prepare(p,p.id), fast:p.fastView && prepare(p.fastView,p.id) };
  });
  function pose({shift=origin,lean=0,turn=0,breath=0,squash=0,look=origin,blink=0,
    targets={},bends={},roll={},object=false,seat=false,air=false,speed=0} = {}) {
    const body = p => {
      const [x,y] = subtract(p,rest[pivot]);
      const chest = clamp(y/(rest[neck][1]-rest[pivot][1]));
      const sy = 1-squash+breath*chest;
      if (sy <= 0) throw new RangeError('Squash cannot invert the body');
      return add(add(rest[pivot],shift),rotate([x/Math.sqrt(sy),y*sy],lean));
    };
    const head = p => add(body(rest[neck]),rotate(subtract(p,rest[neck]),lean+turn));
    const joints = Object.fromEntries(Object.entries(rest).map(([key,p]) => [key,plants.includes(key) ? [...p] : body(p)]));
    for (const [key,target] of Object.entries(targets)) {
      if (!Object.hasOwn(joints,key)) throw new TypeError(`Unknown joint ${key}`);
      joints[key] = [...point(target,key)];
    }
    // Work back from the planted toe or a grip on the prop. Hands and
    // objects never need duplicate manually synchronized destinations.
    for (const [foot,ankle] of Object.entries(master.ankles ?? {})) {
      joints[ankle] = add(joints[foot],rotate(subtract(rest[ankle],rest[foot]),roll[foot] ?? 0));
    }
    const objectGrips = {};
    let objectGrip;
    for (const layer of layers) if (layer.region === 'object' && layer.when === object) {
      for (const [key,contact] of Object.entries(layer.grips ?? {})) {
        joints[key] = add(joints[layer.pin],subtract(contact,layer.contact));
      }
    }
    const paths = [];
    for (const layer of layers) {
      const { id, bone, pin, region } = layer;
      if (layer.when && layer.when !== object && !(seat && layer.when === 'seat') && !(air && layer.when === 'air')) continue;
      if (region === 'object' && !object) continue;
      let map = body;
      if (bone) {
        const [a,b] = bone;
        let bow = bends[id] ?? 0;
        if (layer.middle) {
          // Two equal links meet where their reach circles intersect. For
          // an unreachable goal prefer extension to breaking a pinned grip.
          const [dx,dy] = subtract(joints[b],joints[a]), distance = Math.hypot(dx,dy);
          const reach = layer.length ?? Math.hypot(...subtract(rest[b],rest[a]));
          bow = (layer.side ?? 1)*Math.sqrt(Math.max(0, reach*reach-distance*distance))/2;
          const mid = add(rest[a],subtract(rest[b],rest[a]).map(v => v*.5));
          joints[layer.middle] = bendAlong(mid,rest[a],rest[b],joints[a],joints[b],bow);
        }
        map = p => bendAlong(p,rest[a],rest[b],joints[a],joints[b],bow);
      } else if (region === 'head') map = head;
      else if (region === 'eye') {
        const [,cy] = layer.center;
        map = ([x,y]) => head(add([x,cy+(y-cy)*(1-.88*clamp(blink))],look));
      } else if (pin) {
        const from = layer.contact ?? rest[pin];
        map = p => add(joints[pin],rotate(subtract(p,from),roll[pin] ?? 0));
        if (region === 'object') {
          objectGrips[pin] = objectGrip = map(from);
          for (const [joint,contact] of Object.entries(layer.grips ?? {})) objectGrips[joint] = map(contact);
        }
      }
      if (layer.when === 'seat' || layer.when === 'air') map = p => p;
      // Swap an entire view on a fast movement. No partially transparent pair.
      const view = layer.fast && Math.abs(speed) >= (master.swapSpeed ?? 1) ? layer.fast : layer.standard;
      paths.push({id,ink:view.ink(map),...(view.hide && {hide:view.hide(map)})});
    }
    return { parts:paths, joints, objectGrip, objectGrips };
  }
  return { pose };
}
