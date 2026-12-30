// Data-driven shot list: each script line names a scene. New stories only change script.json.
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eio, eob } from './core/lib.js';
import { L, Le, T } from './core/timing.js';
import { camera } from './core/engine.js';
import * as WD from './core/world.js';
import * as PR from './core/props.js';
import { PROPS } from './core/toon.js';
import { Person, OUTFITS } from './core/person.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const talk = (t) => 0.25 + 0.75 * Math.abs(Math.sin(t * 13));
const blink = (t) => ((t % 3.3) < 0.12 ? 1 : 0);
const person = (shirt, pants, o = {}) => ({ shirt, pants, hairCol: '#1B1210', ...o });
const CAST = {
  police: person('#B89A5E', '#A8894E', { cap: '#3A3A55', mustache: true, tie: '#2A2638' }),
  amma: person('#8E3F8A', '#6B2F68', { bun: true, saree: true, chain: true, hairCol: '#3A2A22' }),
  security: person('#3E5FA8', '#22304F', { cap: '#22304F', tie: '#E2B33C' }),
  friend: person('#3FA398', '#3E4A6B', {}),
  boss: person('#4A4560', '#2A2638', { tie: '#D8343F', mustache: true, hairCol: '#D9D9E2' }),
};
const HERO = (outfit) => ({ ...(OUTFITS[outfit] || OUTFITS.hawaiian), curls: true, mustache: true, shades: true, chain: true, watch: true, hairCol: '#1B1210' });

// ---------- props ----------
const M = (c, o = {}) => WD.mat({ color: c, ...o });
const part = (g, geo, c, x, y, z) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const bx = (g, w, h, d, c, x, y, z) => part(g, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const wheel = (g, x, y, z, r = 0.34) => { part(g, new THREE.CylinderGeometry(r, r, 0.2, 18), '#1E1E24', x, y, z).rotation.z = Math.PI / 2; };
function tuktuk(col = '#D8343F') {
  const g = new THREE.Group();
  bx(g, 1.5, 0.55, 2.1, col, 0, 0.7, -0.2); bx(g, 0.7, 0.75, 0.7, col, 0, 0.85, 1.1);
  bx(g, 1.62, 0.16, 2.2, '#22222A', 0, 2.2, -0.1);
  [[-0.7, 0.85], [0.7, 0.85], [-0.7, -1.15], [0.7, -1.15]].forEach(([x, z]) => bx(g, 0.08, 1.2, 0.08, '#22222A', x, 1.55, z));
  bx(g, 1.5, 1.1, 0.1, col, 0, 1.5, -1.2);
  wheel(g, 0, 0.34, 1.35); wheel(g, -0.75, 0.34, -0.85); wheel(g, 0.75, 0.34, -0.85);
  return g;
}
function bus() {
  const g = new THREE.Group();
  bx(g, 2.4, 2.3, 6.2, '#D8343F', 0, 1.75, 0); bx(g, 2.44, 0.8, 5.6, '#BFE6F5', 0, 2.25, 0); bx(g, 2.46, 0.18, 6.22, '#F4EFE4', 0, 1.6, 0);
  [-2, 2].forEach((z) => [-1.2, 1.2].forEach((x) => wheel(g, x, 0.55, z, 0.55)));
  const s = WD.signBoard('138', { w: 1.3, h: 0.55, bg: '#111111', fg: '#FFD43B' }); s.position.set(0, 2.65, 3.14); g.add(s);
  return g;
}
function sportscar(col = '#E0357A') {
  const g = new THREE.Group();
  bx(g, 1.9, 0.45, 3.8, col, 0, 0.62, 0); bx(g, 1.5, 0.45, 1.5, '#8FD0EE', 0, 1.05, -0.4); bx(g, 1.8, 0.12, 0.5, '#A8101C', 0, 1.15, -1.85);
  [[-0.98, 1.25], [0.98, 1.25], [-0.98, -1.25], [0.98, -1.25]].forEach(([x, z]) => wheel(g, x, 0.42, z, 0.42));
  return g;
}

export function buildShots(E) {
  const script = window.__script;
  const S = [], CUES = [], cue = (t, type, o = {}) => CUES.push({ t: +Math.max(0, t).toFixed(3), type, ...o });
  const cam = camera(40);
  const shoot = (w, from, to, at, k, fov = 42) => {
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(from.clone().lerp(to, k)); cam.lookAt(at);
    w.people.forEach((p) => p.face(cam));
    E.render(w.scene, cam, { bloom: 0.2, aperture: 0.001, maxblur: 0.007, focus: cam.position.distanceTo(at) });
  };
  const populate = (w, names) => {
    w.cast = {}; w.people = [];
    names.forEach((n) => { const p = new Person(n === 'hero' ? HERO(script.outfit) : CAST[n], { height: n === 'hero' ? 1.9 : 1.8 }); w.scene.add(p.group); w.cast[n] = p; w.people.push(p); });
  };
  const hideAll = (w) => w.people.forEach((p) => (p.group.visible = false));
  const put = (w, n, x, z, st, y = 0) => { const p = w.cast[n]; p.group.visible = true; p.at(x, y, z); p.set(st); };

  // ---------- sets ----------
  const SHOPS = [['KOTTU HOTEL', '#C9603F', 'brick', '#D8343F'], ['BORELLA STORES', '#6FA3B8', 'wood', null], ['SALOON', '#E3C16F', 'wood', '#3C6FB6'], ['RICE & CURRY', '#7FA36A', 'brick', '#2E4E8A'],
    ['PHONE REPAIR', '#B98ACF', 'wood', '#2E4E3F'], ['BAKERY', '#E58A6A', 'wood', '#D8343F'], ['COMMUNICATION', '#5FA39A', 'wood', '#F2C230'], ['HARDWARE', '#B5553C', 'brick', null]];
  const ST = WD.mainStreet(E, { shops: SHOPS, cars: false, people: false, dusk: true });
  ST.sun.key.target.position.set(0, 0, -4); ST.sun.key.position.set(5, 13, 7);
  populate(ST, ['hero', 'police', 'friend']);
  const tuk = tuktuk(); ST.scene.add(tuk);
  const b138 = bus(); ST.scene.add(b138);
  const queue = ['#2C3A4A', '#3C6FB6', '#F4EFE4', '#6FA35A'].map((c, i) => { const m = WD.car(c); ST.scene.add(m); return m; });
  const packet = () => { const g = new THREE.Group(); bx(g, 0.55, 0.18, 0.4, '#C9A46A', 0, 0, 0); bx(g, 0.57, 0.04, 0.1, '#D8343F', 0, 0.09, 0); return g; };

  const OFF = WD.meadow(E, { fenceOn: false }); OFF.sun.key.position.set(7, 13, 9); OFF.sun.key.target.position.set(0, 0, -3);
  bx(OFF.scene, 9, 7, 3, '#C7B79A', 0, 3.5, -8);
  for (let x = -3; x <= 3; x += 2) for (let y = 2; y <= 5.5; y += 1.7) bx(OFF.scene, 1.2, 1.1, 0.1, '#6FA3B8', x, y, -6.45);
  { const s = WD.signBoard('FORT OFFICE', { w: 4, h: 0.7 }); s.position.set(0, 6.5, -6.4); OFF.scene.add(s); }
  const gate = new THREE.Group(); for (let x = -3; x <= 3; x += 0.4) bx(gate, 0.09, 2.2, 0.09, '#2A2A33', x, 1.1, 0); [0.3, 2.0].forEach((y) => bx(gate, 6.2, 0.1, 0.1, '#2A2A33', 0, y, 0));
  gate.position.set(0, 0, -3.4); OFF.scene.add(gate);
  populate(OFF, ['hero', 'security', 'boss']);
  const lunch = packet(); OFF.scene.add(lunch);

  const HOME = WD.interior(E, { wall: '#2F6B5A', motif: '#3B7D69', signText: 'HOME SWEET HOME', counterOn: false, litter: false, picture: false });
  populate(HOME, ['hero', 'amma']);

  const DR = WD.meadow(E, { sunset: true, fenceOn: false }); populate(DR, ['hero']);
  const sc = sportscar(); DR.scene.add(sc);

  // Colombo skyline: Lotus Tower, palms, and Siripala's pink car
  const skyline = (w, x, z) => {
    const tw = new THREE.Group(); part(tw, new THREE.CylinderGeometry(0.9, 2, 26, 12), '#E9E2F0', 0, 13, 0);
    part(tw, new THREE.SphereGeometry(3.4, 16, 12), '#B24FA8', 0, 29, 0).scale.y = 1.15;
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = part(tw, new THREE.ConeGeometry(1.1, 5, 8), '#7FBF7A', Math.cos(a) * 2.6, 27, Math.sin(a) * 2.6); p.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
    part(tw, new THREE.CylinderGeometry(0.15, 0.3, 6, 8), '#F2C230', 0, 35, 0); tw.position.set(x, 0, z); w.scene.add(tw);
  };
  const palm = (w, x, z, s = 1) => { const g = new THREE.Group(); part(g, new THREE.CylinderGeometry(0.12, 0.22, 4.6, 8), '#7A5236', 0, 2.3, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const l = part(g, new THREE.SphereGeometry(1, 8, 6), '#2F8F4E', Math.cos(a) * 0.85, 4.55, Math.sin(a) * 0.85); l.scale.set(1.15, 0.09, 0.28); l.rotation.set(0, -a, -0.35); }
    g.position.set(x, 0, z); g.scale.setScalar(s); w.scene.add(g); };
  skyline(ST, 3, -84); skyline(DR, -12, -55);
  [-3.6, 3.6].forEach((x) => [-5, -14, -24].forEach((z) => palm(ST, x, z))); [[-5, -8], [5, -10], [7, -4]].forEach(([x, z]) => palm(DR, x, z, 1.2));
  const ride = sportscar('#E0357A'); ST.scene.add(ride);

  // ---------- 2D overlays ----------
  const text = (s, x, y, size, col, maxW = 900) => {
    ctx.font = `900 ${size}px SI, Inter`; const k = Math.min(1, maxW / ctx.measureText(s).width); ctx.font = `900 ${size * k}px SI, Inter`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#0B0B10'; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
  };
  const pop = (lt, delay = 0) => eob(seg(lt, delay, delay + 0.22));
  const card = (s, lt) => { const k = pop(lt); if (k <= 0) return; ctx.save(); ctx.translate(540, 420); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(20,16,44,0.9)'; ctx.strokeStyle = '#FFD43B'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(-470, -150, 940, 300, 34); ctx.fill(); ctx.stroke();
    text('NEW MISSION', 0, -68, 66, '#FFD43B'); text(s, 0, 52, 68, '#FFFFFF', 860); ctx.restore(); };
  const stars = (n, lt) => { for (let i = 0; i < 5; i++) { const on = i < n, k = on ? pop(lt, i * 0.12) : 1; ctx.save(); ctx.translate(260 + i * 140, 250); ctx.scale(k || 0.001, k || 0.001); ctx.beginPath();
    for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 26 : 62; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
    ctx.fillStyle = on ? '#FFD43B' : 'rgba(0,0,0,0.35)'; ctx.strokeStyle = '#0B0B10'; ctx.lineWidth = 9; ctx.stroke(); ctx.fill(); ctx.restore(); } };
  const stamp = (s, lt, col) => { if (lt < 0.35) return; const k = lerp(2.2, 1, eob(seg(lt, 0.35, 0.55))); ctx.save(); ctx.translate(540, 520); ctx.rotate(-0.13); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(255,253,244,0.93)'; ctx.strokeStyle = col; ctx.lineWidth = 16; ctx.beginPath(); ctx.roundRect(-440, -100, 880, 200, 24); ctx.fill(); ctx.stroke(); text(s, 0, 4, 96, col, 800); ctx.restore(); };

  // ---------- scenes: (lt, k, t, line) ----------
  const street = (lt, k, t, o) => { hideAll(ST); tuk.visible = false; b138.visible = false; ride.visible = false; queue.forEach((q) => (q.visible = false)); };
  const SCENES = {
    fail(lt, k, t) { street(); tuk.visible = true; tuk.position.set(1.3, 0, -3.5); tuk.rotation.set(0, -0.5, 0.12);
      put(ST, 'hero', -0.7, -1.5, { mood: 'shock', armL: [140, 30], armR: [140, 30], sweat: 1 });
      shoot(ST, V(-1, 3.4, 8), V(-0.5, 1.9, 4.4), V(0, 1.7, -2), k, 46); },
    hero(lt, k, t) { street(); ride.visible = true; ride.position.set(0.9, 0, -4.2); ride.rotation.y = Math.PI / 2 - 0.25; put(ST, 'hero', 0, -0.9, { mood: 'smug', lean: -8, armL: [75, 25], armR: [18, 6] });
      shoot(ST, V(1.6, 1.3, 4.6), V(0.3, 1.6, 2.9), V(0, 1.35, -1), k, 42); },
    victory(lt, k, t) { street(); put(ST, 'hero', 0, -1, { mood: 'laugh', armL: [145, 20], armR: [145, 20], legs: 'jump', phase: t * 7 });
      shoot(ST, V(-1.2, 1.2, 5.4), V(0, 1.5, 3.8), V(0, 1.4, -1), k, 44); },
    mission(lt, k, t) { street(); put(ST, 'hero', -0.6, -1, { mood: 'proud', armR: [70, -100], holdR: PROPS.paper('MISSION'), v: 'm', look: [0.3, 0.3] });
      put(ST, 'friend', 1, -1.3, { mood: 'happy', talk: talk(t), armL: [80, -40] }); shoot(ST, V(0, 1.9, 6), V(0, 1.7, 4.8), V(0, 2.0, -1), k, 44); },
    dream(lt, k, t) { sc.position.set(0.6, 0, -3); sc.rotation.y = -0.6; put(DR, 'hero', -1.3, -1.2, { mood: 'happy', armL: [150, 10], armR: [150, 10], legs: 'jump', phase: t * 8 });
      shoot(DR, V(-3, 1.4, 5), V(0.5, 2.0, 6), V(0, 1.3, -2), k, 46); },
    push(lt, k, t) { street(); const z = -1 - k * 3; tuk.visible = true; tuk.position.set(0.5, 0, z); tuk.rotation.set(0, Math.PI, 0);
      put(ST, 'hero', -0.2, z + 1.9, { mood: 'tired', legs: 'walk', phase: t * 8, lean: 0.25, armL: [90, 0], armR: [90, 0], sweat: 1 });
      shoot(ST, V(-4, 2.0, z + 6), V(-3.4, 1.8, z + 5.4), V(0.2, 1.2, z + 0.6), k, 42); },
    traffic(lt, k, t) { street(); tuk.visible = true; tuk.position.set(1.6, 0, 0); tuk.rotation.set(0, Math.PI, 0);
      queue.forEach((q, i) => { q.visible = true; q.position.set(i % 2 ? -1.8 : 1.6, 0, -4.2 - i * 2.6); q.rotation.y = Math.PI; });
      put(ST, 'hero', -0.1, 1, { mood: Math.sin(t * 6) > 0 ? 'angry' : 'worried', armR: [70, -70], sweat: 1 });
      shoot(ST, V(-1.5, 4.6, 8), V(-0.6, 2.6, 5.6), V(0.4, 1.3, -1.5), k, 46); },
    bus(lt, k, t) { street(); b138.visible = true; b138.position.set(2.2, 0, -26 + eio(clamp(lt / 2.2)) * 24);
      put(ST, 'hero', -1.6, 0, { mood: 'shock', armL: [130, 40], armR: [130, 40], look: [0.8, 0] });
      shoot(ST, V(-1.5, 2.2, 8), V(-2.2, 1.8, 6.6), V(0.4, 1.7, -2), k, 48); },
    police(lt, k, t) { street(); tuk.visible = true; tuk.position.set(2.4, 0, -3); tuk.rotation.set(0, Math.PI, 0);
      put(ST, 'police', 0.8, -0.8, { mood: 'sly', talk: talk(t), armL: [90, 0] }); put(ST, 'hero', -0.8, -0.8, { mood: 'worried', sweat: 1, look: [0.7, 0] });
      shoot(ST, V(-0.8, 1.8, 5.6), V(0, 1.7, 4.2), V(0, 1.5, -1), k, 44); },
    amma(lt, k, t) { hideAll(HOME); put(HOME, 'amma', 0.7, -2, { mood: 'angry', talk: talk(t), armR: [150 + Math.sin(t * 14) * 20, 20], armL: [40, -90] });
      put(HOME, 'hero', -0.9, -2, { mood: 'shock', sweat: 1, armL: [130, 40], armR: [130, 40] });
      shoot(HOME, V(0, 2.1, 3.4), V(0.2, 1.8, 2.2), V(0, 1.5, -2), k, 46); },
    office(lt, k, t) { hideAll(OFF); gate.visible = false; lunch.visible = false;
      put(OFF, 'hero', -0.9, -1.5, { mood: 'tired', sweat: 1, lean: 0.15, legs: 'walk', phase: t * 5 }); put(OFF, 'security', 1, -2, { mood: 'neutral', blink: blink(t) });
      shoot(OFF, V(-1.8, 2.3, 6.4), V(-0.3, 1.8, 3.8), V(0, 2, -2.5), k, 46); },
    closed(lt, k, t, o) { hideAll(OFF); gate.visible = true; lunch.visible = false;
      put(OFF, 'security', 0.9, -2, { mood: 'happy', talk: talk(t), armL: [80, -60] }); put(OFF, 'hero', -1, -1.4, { mood: lt > 0.5 ? 'shock' : 'worried', sweat: 1, look: [0.6, 0] });
      shoot(OFF, V(0, 2.3, 7), V(0, 2.0, 5.4), V(0, 2.0, -2.5), k, 46); },
    eat(lt, k, t) { hideAll(OFF); gate.visible = true; lunch.visible = true; lunch.position.set(0, 0.85, -0.6);
      put(OFF, 'hero', 0, -1.2, { mood: 'laugh', talk: talk(t), armL: [50, -100], armR: [60 + Math.sin(t * 9) * 30, -120] });
      shoot(OFF, V(0.8, 1.8, 4.6), V(0.2, 1.6, 2.9), V(0, 1.35, -1), k, 42); },
    talk(lt, k, t) { street(); put(ST, 'hero', -0.8, -1, { mood: 'worried', look: [0.6, 0], blink: blink(t) }); put(ST, 'friend', 0.8, -1, { mood: 'happy', talk: talk(t), armL: [70, -70] });
      shoot(ST, V(0.8, 1.9, 5.4), V(0, 1.6, 4), V(0, 1.45, -1), k, 44); },
    boss(lt, k, t) { hideAll(OFF); gate.visible = false; lunch.visible = false; put(OFF, 'boss', 0.8, -1.8, { mood: 'angry', talk: talk(t), armL: [100, -20] });
      put(OFF, 'hero', -0.9, -1.6, { mood: 'worried', sweat: 1 }); shoot(OFF, V(0, 1.9, 5.8), V(0.3, 1.7, 4), V(0, 1.6, -2), k, 44); },
  };
  const SOUND = { fail: 'slam', hero: 'ding', mission: 'ding', dream: 'sparkle', push: 'chug', traffic: 'alarm', bus: 'zip', police: 'boing', amma: 'slam', office: 'plop', closed: 'thud', eat: 'sparkle', talk: 'pop', boss: 'boing', victory: 'sparkle' };

  script.lines.forEach((ln, i) => {
    const at = i === 0 ? 0 : L(i) - 0.06;
    S.push({ id: 'S' + String(i + 1).padStart(2, '0'), at, note: ln.scene, draw(lt, d, t, blit) {
      (SCENES[ln.scene] || SCENES.talk)(lt, eio(clamp(lt / d)), t, ln); blit();
      if (ln.card) card(ln.card, lt);
      if (ln.stars) stars(ln.stars, lt);
      if (ln.stamp) stamp(ln.stamp, lt, /PASS/i.test(ln.stamp) ? '#1F8A4C' : '#C2202C');
    } });
    cue(at, 'whoosh', { gain: 0.6 }); cue(at + 0.15, SOUND[ln.scene] || 'pop', { gain: 0.7 });
    if (ln.stamp) cue(at + 0.45, 'stamp');
    if (ln.stars) for (let s = 0; s < ln.stars; s++) cue(at + 0.1 + s * 0.12, 'pop', { gain: 0.6 });
  });
  return { shots: S, cues: CUES };
}
