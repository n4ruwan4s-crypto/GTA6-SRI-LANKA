// Composable shot list: each line picks a place, people, an action and extras, so stories can look very different.
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eio, eob } from './core/lib.js';
import { L } from './core/timing.js';
import { camera } from './core/engine.js';
import * as WD from './core/world.js';
import * as PR from './core/props.js';
import { PROPS, INK } from './core/toon.js';
import { Person, OUTFITS } from './core/person.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const talk = (t) => 0.25 + 0.75 * Math.abs(Math.sin(t * 13));
const blink = (t) => ((t % 3.3) < 0.12 ? 1 : 0);
const who = (shirt, pants, o = {}) => ({ shirt, pants, hairCol: '#1B1210', ...o });
const CAST = {
  bindu: who('#4C9A4A', '#3E4A6B', { shorts: true }),
  kumari: who('#1F8A8A', '#176B6B', { bun: true, saree: true, chain: true }),
  tony: who('#F3EFE6', '#EDE8DC', { jacket: true, inner: '#1E1B26', shades: true, chain: true }),
  police: who('#B89A5E', '#A8894E', { cap: '#3A3A55', mustache: true, tie: '#2A2638' }),
  amma: who('#8E3F8A', '#6B2F68', { bun: true, saree: true, hairCol: '#8A8088' }),
  auntie: who('#D9772B', '#B85E1C', { bun: true, saree: true }),
  security: who('#3E5FA8', '#22304F', { cap: '#22304F', tie: '#E2B33C' }),
  boss: who('#4A4560', '#2A2638', { tie: '#D8343F', mustache: true, hairCol: '#D9D9E2' }),
};
const HERO = (o) => ({ ...(OUTFITS[o] || OUTFITS.hawaiian), curls: true, mustache: true, shades: true, chain: true, watch: true, hairCol: '#1B1210' });

// ---------- hand props ----------
const shape = (fill, fn) => (g, x, y) => { g.save(); g.translate(x, y); g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); fn(g); g.fill(); g.stroke(); g.restore(); };
const HELD = {
  phone: shape('#20202A', (g) => g.roundRect(-24, -70, 48, 86, 9)),
  tea: PROPS.cup, money: PROPS.cash(4), key: PROPS.key, paper: PROPS.paper('NOTICE'), parcel: PROPS.parcels,
  kottu: shape('#E8A33D', (g) => { g.ellipse(0, -18, 62, 30, 0, 0, 7); }),
  packet: shape('#C9A46A', (g) => g.roundRect(-55, -45, 110, 55, 8)),
  umbrella: shape('#D8343F', (g) => { g.rect(-4, -180, 8, 180); g.moveTo(-110, -170); g.quadraticCurveTo(0, -290, 110, -170); g.closePath(); }),
  bat: shape('#D3A26A', (g) => g.roundRect(-18, -210, 36, 220, 14)),
  fish: shape('#8FB7C9', (g) => { g.ellipse(0, -20, 70, 28, 0, 0, 7); g.moveTo(60, -20); g.lineTo(105, -52); g.lineTo(105, 12); g.closePath(); }),
  trophy: shape('#F5C542', (g) => { g.moveTo(-42, -110); g.lineTo(42, -110); g.quadraticCurveTo(36, -40, 0, -40); g.quadraticCurveTo(-36, -40, -42, -110); g.rect(-10, -42, 20, 30); g.rect(-34, -14, 68, 20); }),
};

// ---------- 3D pieces ----------
const M = (c, o = {}) => WD.mat({ color: c, ...o });
const part = (g, geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, M(c, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const bx = (g, w, h, d, c, x, y, z, o) => part(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const ball = (g, r, c, x, y, z) => part(g, new THREE.SphereGeometry(r, 14, 10), c, x, y, z);
const wheel = (g, x, y, z, r = 0.34) => { part(g, new THREE.CylinderGeometry(r, r, 0.2, 18), '#1E1E24', x, y, z).rotation.z = Math.PI / 2; };
const VEHICLES = {
  tuktuk(g, col) { bx(g, 1.5, 0.55, 2.1, col, 0, 0.7, -0.2); bx(g, 0.7, 0.75, 0.7, col, 0, 0.85, 1.1); bx(g, 1.62, 0.16, 2.2, '#22222A', 0, 2.2, -0.1);
    [[-0.7, 0.85], [0.7, 0.85], [-0.7, -1.15], [0.7, -1.15]].forEach(([x, z]) => bx(g, 0.08, 1.2, 0.08, '#22222A', x, 1.55, z)); bx(g, 1.5, 1.1, 0.1, col, 0, 1.5, -1.2);
    wheel(g, 0, 0.34, 1.35); wheel(g, -0.75, 0.34, -0.85); wheel(g, 0.75, 0.34, -0.85); },
  bus(g, col) { bx(g, 2.4, 2.3, 6.2, col, 0, 1.75, 0); bx(g, 2.44, 0.8, 5.6, '#BFE6F5', 0, 2.25, 0); bx(g, 2.46, 0.18, 6.22, '#F4EFE4', 0, 1.6, 0); [-2, 2].forEach((z) => [-1.2, 1.2].forEach((x) => wheel(g, x, 0.55, z, 0.55))); },
  car(g, col) { bx(g, 1.9, 0.45, 3.8, col, 0, 0.62, 0); bx(g, 1.5, 0.45, 1.5, '#8FD0EE', 0, 1.05, -0.4); [[-0.98, 1.25], [0.98, 1.25], [-0.98, -1.25], [0.98, -1.25]].forEach(([x, z]) => wheel(g, x, 0.42, z, 0.42)); },
  scooter(g, col) { bx(g, 0.4, 0.4, 1.2, col, 0, 0.6, 0); bx(g, 0.34, 0.14, 0.6, '#22222A', 0, 0.88, -0.25); bx(g, 0.1, 0.8, 0.1, col, 0, 0.95, 0.55); bx(g, 0.7, 0.08, 0.08, '#22222A', 0, 1.35, 0.55); wheel(g, 0, 0.34, 0.65); wheel(g, 0, 0.34, -0.55); },
  boat(g, col) { bx(g, 1.6, 0.5, 3.4, col, 0, 0.5, 0); bx(g, 1.3, 0.1, 3.0, '#B07A48', 0, 0.8, 0); part(g, new THREE.ConeGeometry(0.8, 1.4, 4), col, 0, 0.5, 2.3).rotation.x = Math.PI / 2; },
};
const PAINT = ['#1F6FD1', '#1F9D62', '#F2B21B', '#7A3FB8', '#E0357A', '#F06A24', '#F3EFE6', '#D8343F'];

export function buildShots(E) {
  const script = window.__script;
  const S = [], CUES = [], cue = (t, type, o = {}) => CUES.push({ t: +Math.max(0, t).toFixed(3), type, ...o });
  const seed = [...script.title].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 100003, 7);
  const cam = camera(40);

  // ---------- places (built only when a story uses them) ----------
  const palm = (sc, x, z, s = 1) => { const g = new THREE.Group(); part(g, new THREE.CylinderGeometry(0.12, 0.22, 4.6, 8), '#7A5236', 0, 2.3, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const l = ball(g, 1, '#2F8F4E', Math.cos(a) * 0.85, 4.55, Math.sin(a) * 0.85); l.scale.set(1.15, 0.09, 0.28); l.rotation.set(0, -a, -0.35); }
    g.position.set(x, 0, z); g.scale.setScalar(s); sc.add(g); };
  const tower = (sc, x, z) => { const g = new THREE.Group(); part(g, new THREE.CylinderGeometry(0.9, 2, 26, 12), '#E9E2F0', 0, 13, 0); ball(g, 3.4, '#B24FA8', 0, 29, 0); part(g, new THREE.CylinderGeometry(0.15, 0.3, 6, 8), '#F2C230', 0, 35, 0); g.position.set(x, 0, z); sc.add(g); };
  const sign = (sc, text, w, x, y, z, bg) => { const s = WD.signBoard(text, { w, h: 0.6, bg }); s.position.set(x, y, z); sc.add(s); };
  const street = (dusk, shops) => { const W = WD.mainStreet(E, { shops, cars: false, people: false, dusk }); W.sun.key.target.position.set(0, 0, -4); W.sun.key.position.set(5, 13, 7); tower(W.scene, 3, -84);
    [-3.6, 3.6].forEach((x) => [-7, -16, -26].forEach((z) => palm(W.scene, x, z))); return W; };
  const field = (o = {}) => { const W = WD.meadow(E, { fenceOn: false, ...o }); W.sun.key.position.set(7, 13, 9); W.sun.key.target.position.set(0, 0, -3); return W; };
  const room = (wall, motif, signText, counterOn = false) => WD.interior(E, { wall, motif, signText, counterOn, litter: false, picture: false });
  const SHOPS = [['KOTTU HOTEL', '#C9603F', 'brick', '#D8343F'], ['BORELLA STORES', '#6FA3B8', 'wood', null], ['SALOON', '#E3C16F', 'wood', '#3C6FB6'], ['RICE & CURRY', '#7FA36A', 'brick', '#2E4E8A'],
    ['PHONE REPAIR', '#B98ACF', 'wood', '#2E4E3F'], ['BAKERY', '#E58A6A', 'wood', '#D8343F'], ['COMMUNICATION', '#5FA39A', 'wood', '#F2C230'], ['HARDWARE', '#B5553C', 'brick', null]];
  const PLACES = {
    street: () => ({ W: street(seed % 2 === 0, SHOPS) }),
    market: () => { const W = street(false, SHOPS.slice().reverse()); [-2.8, 2.8].forEach((x) => [-3, -6, -9].forEach((z, i) => { bx(W.scene, 1.4, 0.9, 1.8, '#9A6A43', x, 0.45, z); bx(W.scene, 1.8, 0.12, 2.1, PAINT[(i + (x > 0 ? 3 : 0)) % 8], x, 2.5, z);
      [-0.7, 0.7].forEach((o) => bx(W.scene, 0.07, 1.7, 0.07, '#3A2A22', x, 1.7, z + o)); for (let k = 0; k < 14; k++) ball(W.scene, 0.14, ['#F2803B', '#F2C230', '#6FB54A', '#D8343F'][(k + i) % 4], x - 0.45 + (k % 4) * 0.3, 1.0, z - 0.6 + Math.floor(k / 4) * 0.38); })); return { W }; },
    flood: () => { const W = street(false, SHOPS); bx(W.scene, 30, 0.05, 80, '#8A7650', 0, 0.3, -20, { transparent: true, opacity: 0.85, roughness: 0.15 }); return { W, rain: true }; },
    night: () => ({ W: street(true, SHOPS), dark: true }),
    galleface: () => { const W = field({ flowers: false, treesOn: false, sunset: true }); bx(W.scene, 60, 0.06, 14, '#E8C98A', 0, 0.03, -2); bx(W.scene, 300, 0.1, 120, '#2E86B5', 0, 0.06, -70, { roughness: 0.2 });
      [-6, -3.5, 4, 7].forEach((x, i) => palm(W.scene, x, -7 - (i % 2) * 2)); tower(W.scene, -9, -60); ['#D8343F', '#F2C230', '#7A3FB8'].forEach((c, i) => { bx(W.scene, 0.7, 0.7, 0.05, c, -2.5 + i * 2.6, 5 + i * 0.5, -10).rotation.z = 0.78; }); return { W }; },
    cricket: () => { const W = field({ flowers: false }); bx(W.scene, 2.2, 0.05, 9, '#D8B377', 0, 0.03, -3); [-0.22, 0, 0.22].forEach((x) => bx(W.scene, 0.07, 0.9, 0.07, '#F4EFE4', x + 1.3, 0.45, -4)); ball(W.scene, 0.12, '#B5121B', -0.9, 0.14, -0.3);
      sign(W.scene, 'GALLY CRICKET FINAL', 4.4, 0, 3.6, -8, '#1F6FD1'); return { W }; },
    station: () => { const W = field({ flowers: false, treesOn: false }); bx(W.scene, 30, 0.3, 4, '#B9B2A6', 0, 0.15, -1.5); const r = PR.rails(200); r.position.set(0, 0, -6); W.scene.add(r); const tr = PR.train(); tr.position.set(1, 0, -6); W.scene.add(tr);
      sign(W.scene, 'FORT STATION', 3.6, 0, 4.4, -4, '#7A2E2E'); return { W, train: tr, y: 0.3 }; },
    office: () => { const W = field(); bx(W.scene, 9, 7, 3, '#C7B79A', 0, 3.5, -8); for (let x = -3; x <= 3; x += 2) for (let y = 2; y <= 5.5; y += 1.7) bx(W.scene, 1.2, 1.1, 0.1, '#6FA3B8', x, y, -6.45); sign(W.scene, 'FORT OFFICE', 4, 0, 6.5, -6.4, '#2E4E3F'); return { W }; },
    home: () => { const W = room('#2F6B5A', '#3B7D69', 'HOME SWEET HOME'); bx(W.scene, 2.6, 0.55, 0.9, '#B5553C', -1.2, 0.4, -4.2); bx(W.scene, 2.6, 0.9, 0.25, '#B5553C', -1.2, 0.9, -4.65); bx(W.scene, 1.3, 0.8, 0.1, '#14141C', 1.5, 1.6, -4.6); bx(W.scene, 1.5, 0.7, 0.6, '#7A5236', 1.5, 0.45, -4.6); return { W, inside: true }; },
    kottu: () => ({ W: room('#B5372E', '#C9503F', 'KOTTU HOTEL', true), inside: true }),
    bank: () => { const W = room('#2E4E8A', '#3A5E9C', 'BANK - TOKEN 98'); [-1.8, 1.8].forEach((x) => [-4.6, -3.4].forEach((z) => { bx(W.scene, 0.08, 1, 0.08, '#C9A13B', x, 0.5, z); ball(W.scene, 0.1, '#C9A13B', x, 1.05, z); })); bx(W.scene, 3.2, 1.1, 0.5, '#7A5236', 0, 0.55, -5); return { W, inside: true }; },
    wedding: () => { const W = room('#8E2450', '#A8325F', 'HAPPY WEDDING'); bx(W.scene, 2.8, 0.3, 1.4, '#F4EFE4', 0, 0.15, -4.6); [-1.3, 1.3].forEach((x) => bx(W.scene, 0.14, 2.4, 0.14, '#F5C542', x, 1.5, -4.6)); bx(W.scene, 2.9, 0.2, 0.2, '#F5C542', 0, 2.75, -4.6);
      for (let i = 0; i < 22; i++) ball(W.scene, 0.13, ['#FFFFFF', '#F29BB5', '#F2C230'][i % 3], -1.35 + i * 0.13, 2.85 + Math.sin(i) * 0.06, -4.55); return { W, inside: true }; },
  };
  const built = {};
  const place = (name) => {
    if (built[name]) return built[name];
    const P = (PLACES[name] || PLACES.street)(); P.cast = {};
    P.person = (n) => { if (!P.cast[n]) { const p = new Person(n === 'siripala' ? HERO(script.outfit) : CAST[n] || CAST.auntie, { height: n === 'siripala' ? 1.9 : 1.8 }); P.W.scene.add(p.group); P.cast[n] = p; } return P.cast[n]; };
    P.vehicles = {};
    P.vehicle = (n) => { if (!P.vehicles[n]) { const g = new THREE.Group(); VEHICLES[n](g, PAINT[(seed + n.length) % 8]); P.W.scene.add(g); P.vehicles[n] = g; } return P.vehicles[n]; };
    return (built[name] = P);
  };

  // ---------- acting ----------
  const ACT = {
    talk: (t) => ({ mood: 'happy', talk: talk(t), armR: [70, -70], blink: blink(t) }),
    walk: (t) => ({ mood: 'happy', legs: 'walk', phase: t * 7 }),
    run: (t) => ({ mood: 'shock', legs: 'run', phase: t * 12, lean: 12, armL: [60, 70], armR: [60, 70], sweat: 1 }),
    dance: (t) => ({ mood: 'laugh', legs: Math.sin(t * 9) > 0 ? 'jump' : 'walk', phase: t * 9, lean: Math.sin(t * 6) * 10, armL: [110 + Math.sin(t * 9) * 45, 40], armR: [110 - Math.sin(t * 9) * 45, 40] }),
    celebrate: (t) => ({ mood: 'laugh', legs: 'jump', phase: t * 7, armL: [145, 20], armR: [145, 20] }),
    shock: () => ({ mood: 'shock', armL: [130, 40], armR: [130, 40], sweat: 1 }),
    angry: (t) => ({ mood: 'angry', talk: talk(t), armR: [95 + Math.sin(t * 12) * 15, 10], armL: [40, -90] }),
    sneak: (t) => ({ mood: 'smug', legs: 'walk', phase: t * 4, lean: 16, armL: [60, -90], armR: [60, -90] }),
    eat: (t) => ({ mood: 'laugh', talk: talk(t), armL: [50, -100], armR: [60 + Math.sin(t * 9) * 30, -120] }),
    point: () => ({ mood: 'smug', armR: [95, 0], armL: [30, -90] }),
    think: () => ({ mood: 'worried', armR: [40, -140] }),
    sad: () => ({ mood: 'sad', armL: [6, 0], armR: [6, 0], lean: 6 }),
    pose: () => ({ mood: 'smug', lean: -8, armL: [75, 25], armR: [18, 6] }),
    phone: (t) => ({ mood: 'worried', talk: talk(t), armR: [35, -135] }),
  };
  const REACT = { shock: 'shock', angry: 'worried', celebrate: 'happy', dance: 'laugh', run: 'shock', sad: 'worried' };
  const SOUND = { talk: 'pop', walk: 'plop', run: 'zip', dance: 'sparkle', celebrate: 'sparkle', shock: 'boing', angry: 'slam', sneak: 'tock', eat: 'gulp', point: 'ding', think: 'tock', sad: 'thud', pose: 'ding', phone: 'chirp' };

  // ---------- 2D overlays ----------
  const text = (s, x, y, size, col, maxW = 900) => { ctx.font = `900 ${size}px SI, Inter`; const k = Math.min(1, maxW / ctx.measureText(s).width); ctx.font = `900 ${size * k}px SI, Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#0B0B10'; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); };
  const card = (s, lt) => { const k = eob(seg(lt, 0, 0.22)); if (k <= 0) return; ctx.save(); ctx.translate(540, 420); ctx.scale(k, k); ctx.fillStyle = 'rgba(20,16,44,0.9)'; ctx.strokeStyle = '#FFD43B'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(-470, -100, 940, 200, 34); ctx.fill(); ctx.stroke(); text(s, 0, 4, 68, '#FFFFFF', 860); ctx.restore(); };
  const stars = (n, lt) => { for (let i = 0; i < 5; i++) { const on = i < n, k = on ? eob(seg(lt, i * 0.12, i * 0.12 + 0.22)) : 1; ctx.save(); ctx.translate(260 + i * 140, 250); ctx.scale(k || 0.001, k || 0.001); ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 26 : 62; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = on ? '#FFD43B' : 'rgba(0,0,0,0.35)'; ctx.strokeStyle = '#0B0B10'; ctx.lineWidth = 9; ctx.stroke(); ctx.fill(); ctx.restore(); } };
  const stamp = (s, lt) => { if (lt < 0.35) return; const k = lerp(2.2, 1, eob(seg(lt, 0.35, 0.55))), col = /PASS|WIN/i.test(s) ? '#1F8A4C' : '#C2202C'; ctx.save(); ctx.translate(540, 520); ctx.rotate(-0.13); ctx.scale(k, k); ctx.fillStyle = 'rgba(255,253,244,0.93)'; ctx.strokeStyle = col; ctx.lineWidth = 16; ctx.beginPath(); ctx.roundRect(-440, -100, 880, 200, 24); ctx.fill(); ctx.stroke(); text(s, 0, 4, 96, col, 800); ctx.restore(); };
  const fall = (n, speed, t, draw) => { for (let i = 0; i < n; i++) { const x = (i * 397) % 1080, y = ((i * 613 + t * speed * (1 + (i % 3) * 0.2)) % 2100) - 90; ctx.save(); ctx.translate(x, y); draw(i); ctx.restore(); } };
  const FX = {
    rain: (t) => { ctx.strokeStyle = 'rgba(210,230,255,0.6)'; ctx.lineWidth = 4; fall(120, 1600, t, () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-12, 70); ctx.stroke(); }); },
    money: (t) => fall(30, 420, t, (i) => { ctx.rotate(Math.sin(t * 3 + i)); ctx.fillStyle = '#9ED39A'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillRect(-42, -22, 84, 44); ctx.strokeRect(-42, -22, 84, 44); }),
    confetti: (t) => fall(70, 380, t, (i) => { ctx.rotate(t * 4 + i); ctx.fillStyle = PAINT[i % 8]; ctx.fillRect(-10, -18, 20, 36); }),
    hearts: (t) => fall(18, 260, t, () => { ctx.fillStyle = '#FF4F7B'; ctx.beginPath(); ctx.moveTo(0, 30); ctx.bezierCurveTo(-60, -10, -30, -50, 0, -18); ctx.bezierCurveTo(30, -50, 60, -10, 0, 30); ctx.fill(); }),
    ghost: (t) => { ctx.save(); ctx.translate(800 + Math.sin(t * 2) * 60, 640 + Math.sin(t * 3) * 30); ctx.globalAlpha = 0.85; ctx.fillStyle = '#EAF4FF'; ctx.beginPath(); ctx.arc(0, 0, 130, Math.PI, 0); ctx.lineTo(130, 230); for (let i = 1; i <= 5; i++) ctx.quadraticCurveTo(130 - i * 52 + 26, 180, 130 - i * 52, 230); ctx.closePath(); ctx.fill(); ctx.fillStyle = INK; [-45, 45].forEach((x) => { ctx.beginPath(); ctx.ellipse(x, -10, 18, 28, 0, 0, 7); ctx.fill(); }); ctx.beginPath(); ctx.ellipse(0, 55, 24, 34, 0, 0, 7); ctx.fill(); ctx.restore(); },
  };
  const darken = () => { const g = ctx.createRadialGradient(540, 1100, 250, 540, 1100, 1200); g.addColorStop(0, 'rgba(8,10,40,0.3)'); g.addColorStop(1, 'rgba(4,5,22,0.85)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920); };

  // ---------- one shot per line ----------
  const SPOTS = { 1: [0], 2: [-0.62, 0.68], 3: [0, -0.95, 0.95] };
  script.lines.forEach((ln, i) => {
    const at = i === 0 ? 0 : L(i) - 0.06, P = place(ln.place), names = (ln.who?.length ? ln.who : ['siripala']).slice(0, 3), act = ACT[ln.action] ? ln.action : 'talk';
    const people = names.map((n) => P.person(n)), vehicle = !P.inside && VEHICLES[ln.vehicle] ? P.vehicle(ln.vehicle) : null;
    const angle = (seed + i * 7) % 4, close = names.length === 1 && !vehicle && (angle % 2 === 1);
    S.push({ id: 'S' + String(i + 1).padStart(2, '0'), at, note: `${ln.place} ${names.join('+')} ${act}`, draw(lt, d, t, blit) {
      const k = eio(clamp(lt / d)), z = P.inside ? -2 : -1, y = P.y || 0;
      Object.values(P.cast).forEach((p) => (p.group.visible = false)); Object.values(P.vehicles).forEach((v) => (v.visible = false));
      const move = act === 'run' ? lerp(-1.1, 0.7, k) : act === 'walk' || act === 'sneak' ? lerp(-0.6, 0.25, k) : 0;
      people.forEach((p, j) => {
        const x = SPOTS[names.length][j] + (j === 0 ? move : 0);
        const st = j === 0 ? { ...ACT[act](t) } : { mood: ln.react || REACT[act] || 'neutral', blink: blink(t + j), armL: [20, 10], armR: [30, -40] };
        if (j === 0 && HELD[ln.prop]) { st.holdR = HELD[ln.prop]; st.v = ln.prop; if (!['eat', 'phone', 'celebrate', 'angry'].includes(act)) st.armR = [55, -80]; }
        if (j === 0 && act === 'phone' && !HELD[ln.prop]) { st.holdR = HELD.phone; st.v = 'phone'; }
        p.group.visible = true; p.at(x, y, z - (j ? 0.25 : 0)); p.set(st);
      });
      if (vehicle) { vehicle.visible = true; const moving = ln.vehicle_moves; vehicle.position.set(moving ? lerp(-7, 5, k) : 1.3, P.rain ? 0.2 : y, z - (ln.vehicle === 'bus' ? 4.5 : 3)); vehicle.rotation.y = moving ? Math.PI / 2 : angle % 2 ? -0.7 : Math.PI / 2 - 0.3; }
      // camera: wide, close, low and side angles, pushing in or pulling out
      const hero = people[0].group.position, wide = names.length > 2 ? 7.2 : names.length === 2 ? 5.6 : vehicle ? 7 : 4.8;
      const dist = close ? 3.1 : P.inside ? Math.min(wide, 5.6) : wide, side = [0, 0.5, -0.7, 0.9][angle] * (P.inside ? 0.5 : 1.4), high = [1.9, 1.6, 1.1, 2.6][angle];
      const target = V(close ? hero.x : 0, y + (close ? 1.5 : 1.35), z), zoom = i % 2 ? lerp(1.12, 0.94, k) : lerp(0.94, 1.12, k);
      cam.fov = close ? 40 : 46; cam.updateProjectionMatrix();
      cam.position.set(target.x + side * zoom, y + high, z + dist * zoom); cam.lookAt(target);
      people.forEach((p) => p.face(cam));
      E.render(P.W.scene, cam, { bloom: 0.2, aperture: 0.001, maxblur: 0.007, focus: cam.position.distanceTo(target) }); blit();
      if (P.dark || ln.fx === 'night') darken();
      if (P.rain) FX.rain(t);
      if (FX[ln.fx]) FX[ln.fx](t);
      if (ln.card) card(ln.card, lt);
      if (ln.stars) stars(ln.stars, lt);
      if (ln.stamp) stamp(ln.stamp, lt);
    } });
    cue(at, 'whoosh', { gain: 0.6 }); cue(at + 0.15, SOUND[act], { gain: 0.7 });
    if (ln.vehicle_moves && vehicle) cue(at + 0.2, 'chug', { gain: 0.6, dur: 1.5 });
    if (ln.stamp) cue(at + 0.45, 'stamp');
  });
  return { shots: S, cues: CUES };
}
