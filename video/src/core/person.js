// Code-drawn caricature people: Siripala (curls, mustache, aviators, chain, watch, floral shirt) and the supporting cast.
// Same 512x1024 box, state object and hand props as the base toons.
import { Toon, INK } from './toon.js';

const TAU = Math.PI * 2, D = Math.PI / 180;
export const OUTFITS = {
  hawaiian: { shirt: '#B8234A', flower: ['#F2A93B', '#F6D27A'], pants: '#D8C3A0' },
  white:    { shirt: '#F3EFE6', inner: '#1E1B26', pants: '#EDE8DC', jacket: true },
  street:   { shirt: '#20202A', stripe: '#F4F4F4', pants: '#20202A' },
  beach:    { shirt: '#2E8FA8', flower: ['#F6D27A', '#F2803B'], pants: '#3E7E8C', shorts: true },
};

export function drawPerson(g, L, S) {
  const st = { mood: 'neutral', armL: [12, 6], armR: [12, 6], legs: 'stand', phase: 0, ...S };
  const m = st.mood, t = st.talk || 0, skin = L.skin || '#B9764A';
  const ell = (x, y, rx, ry, fill, stroke = true, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); if (stroke) g.stroke(); };
  const limb = (pts, w, col) => { [[w + 12, INK], [w, col]].forEach(([lw, c]) => { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach((p) => g.lineTo(...p)); g.stroke(); }); g.strokeStyle = INK; g.lineWidth = 7; };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 7;
  const jump = st.legs === 'jump' ? -50 * Math.abs(Math.sin(st.phase || 1.5)) : 0;
  g.translate(256, 1000 + jump); g.rotate((st.lean || 0) * D * 0.5); g.translate(-256, -1000);
  const walking = st.legs === 'walk' || st.legs === 'run';
  // legs
  [-1, 1].forEach((s) => {
    const sw = walking ? Math.sin(st.phase + (s > 0 ? Math.PI : 0)) : 0;
    const hip = [256 + s * 48, 660], knee = [256 + s * 56 + sw * 40, 815], foot = [256 + s * 62 + sw * 75, 960 - Math.max(0, sw) * 30];
    if (L.saree) return;
    if (L.shorts) { limb([hip, knee], 58, L.pants); limb([knee, foot], 34, skin); } else limb([hip, knee, foot], 56, L.pants);
    ell(foot[0] + s * 14, foot[1] + 20, 48, 24, '#3A261C');
  });
  if (L.saree) { g.beginPath(); g.moveTo(170, 620); g.lineTo(342, 620); g.lineTo(380, 975); g.lineTo(132, 975); g.closePath(); g.fillStyle = L.pants; g.fill(); g.stroke(); }
  // torso
  const torso = new Path2D(); torso.moveTo(190, 356); torso.quadraticCurveTo(256, 340, 322, 356); torso.quadraticCurveTo(386, 376, 376, 440); torso.lineTo(358, 668); torso.quadraticCurveTo(256, 696, 154, 668); torso.lineTo(136, 440); torso.quadraticCurveTo(126, 376, 190, 356); torso.closePath();
  g.fillStyle = L.shirt; g.fill(torso);
  g.save(); g.clip(torso);
  if (L.flower) for (let i = 0; i < 26; i++) {
    const x = 140 + (i % 5) * 58 + (Math.floor(i / 5) % 2) * 28, y = 385 + Math.floor(i / 5) * 56, c = L.flower[i % 2];
    for (let p = 0; p < 5; p++) { const a = p / 5 * TAU + i; ell(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 11, 8, c, false, a); }
    ell(x, y, 6, 6, '#7A1730', false);
  }
  if (L.stripe) { g.fillStyle = L.stripe; [146, 352].forEach((x) => g.fillRect(x, 360, 14, 340)); g.fillRect(253, 420, 6, 260); }
  g.restore(); g.stroke(torso);
  // open collar + chain
  g.beginPath(); g.moveTo(212, 352); g.lineTo(256, 470); g.lineTo(300, 352); g.closePath(); g.fillStyle = L.inner || skin; g.fill(); g.stroke();
  [[212, -1], [300, 1]].forEach(([x, s]) => { g.beginPath(); g.moveTo(x, 348); g.lineTo(x + s * 46, 392); g.lineTo(x + s * 2, 410); g.lineTo(256 + s * 4, 468); g.closePath(); g.fillStyle = L.jacket ? L.shirt : (L.stripe ? '#20202A' : L.shirt); g.fill(); g.stroke(); });
  if (L.chain) { g.strokeStyle = '#F5C542'; g.lineWidth = 9; g.setLineDash([2, 11]); g.beginPath(); g.moveTo(222, 356); g.quadraticCurveTo(256, 500, 290, 356); g.stroke(); g.setLineDash([]); g.strokeStyle = INK; g.lineWidth = 7; ell(256, 432, 11, 13, '#F5C542'); }
  if (L.tie) { g.beginPath(); g.moveTo(244, 372); g.lineTo(268, 372); g.lineTo(276, 520); g.lineTo(256, 545); g.lineTo(236, 520); g.closePath(); g.fillStyle = L.tie; g.fill(); g.stroke(); }
  // neck + head
  g.fillStyle = skin; g.fillRect(222, 296, 68, 62);
  const hy = 196 + (st.bob || 0);
  if (L.curls) [[140, 170], [132, 225], [150, 275], [372, 170], [380, 225], [362, 275], [170, 105], [342, 105]].forEach(([x, y]) => ell(x, y, 46, 46, L.hairCol));
  if (L.bun) ell(256, 62, 62, 50, L.hairCol);
  [-1, 1].forEach((s) => ell(256 + s * 114, hy + 22, 22, 32, skin));
  ell(256, hy + 6, 112, 128, skin);
  if (L.curls) {
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.02 + i * 0.096); ell(256 + Math.cos(a) * 112, hy - 22 + Math.sin(a) * 98, 40, 40, L.hairCol); }
    [[206, 92], [256, 78], [306, 92], [232, 108], [284, 108]].forEach(([x, y]) => ell(x, y, 36, 32, L.hairCol));
    g.strokeStyle = '#5A4A52'; g.lineWidth = 4; [[180, 110], [232, 74], [290, 72], [340, 122], [150, 200], [366, 200], [262, 104]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 15, 0.3, 4.2); g.stroke(); }); g.strokeStyle = INK; g.lineWidth = 7;
    [-1, 1].forEach((s) => { g.fillStyle = L.hairCol; g.fillRect(256 + s * 100 - 9, hy - 10, 18, 72); });
  } else {
    g.beginPath(); g.ellipse(256, hy - 34, 116, 96, 0, Math.PI, 0); g.quadraticCurveTo(256, hy - 76, 140, hy - 34); g.fillStyle = L.hairCol; g.fill(); g.stroke();
  }
  if (L.cap) { g.beginPath(); g.ellipse(256, hy - 58, 118, 78, 0, Math.PI, 0); g.closePath(); g.fillStyle = L.cap; g.fill(); g.stroke(); ell(256, hy - 58, 132, 18, L.cap); ell(256, hy - 102, 14, 14, '#F5C542'); }
  // eyes / aviators
  const ey = hy + 6, angry = m === 'angry', shock = m === 'shock', low = shock ? 44 : 0;
  g.strokeStyle = '#1B1210'; g.lineWidth = 15;
  [-1, 1].forEach((s) => { const lift = shock ? 24 : m === 'happy' || m === 'laugh' ? 8 : 0, tilt = angry ? 20 : (m === 'worried' || m === 'tired' || m === 'sad') ? -14 : (m === 'smug' && s > 0 ? -12 : 0);
    g.beginPath(); g.moveTo(256 + s * 20, ey - 44 - lift + tilt); g.lineTo(256 + s * 80, ey - 48 - lift - tilt * 0.4); g.stroke(); });
  g.strokeStyle = INK; g.lineWidth = 6;
  if (!L.shades || shock) [-1, 1].forEach((s) => {
    if (m === 'happy' || m === 'laugh') { g.lineWidth = 9; g.beginPath(); g.arc(256 + s * 48, ey + 4, 20, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.lineWidth = 6; return; }
    ell(256 + s * 48, ey - 6, 25, shock ? 28 : 19, '#FFFFFF'); ell(256 + s * 48 + (st.look?.[0] || 0) * 8, ey - 6 + (st.look?.[1] || 0) * 6, 9, (st.blink || 0) > 0.6 ? 2 : 10, '#1B1210', false);
  });
  if (L.shades) {
    const y = ey + low;
    [-1, 1].forEach((s) => { const x = 256 + s * 56; g.beginPath(); g.moveTo(x - s * 44, y - 24); g.quadraticCurveTo(x, y - 34, x + s * 48, y - 24); g.quadraticCurveTo(x + s * 50, y + 28, x + s * 6, y + 34); g.quadraticCurveTo(x - s * 40, y + 28, x - s * 44, y - 24);
      g.fillStyle = '#17131F'; g.fill(); g.strokeStyle = '#F5C542'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(255,120,200,0.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 24, y - 6); g.lineTo(x - 2, y - 18); g.stroke(); });
    g.strokeStyle = '#F5C542'; g.lineWidth = 6; [-24, -10].forEach((o) => { g.beginPath(); g.moveTo(244, y + o); g.lineTo(268, y + o); g.stroke(); });
    g.strokeStyle = INK; g.lineWidth = 6;
  }
  // nose, mouth, mustache
  g.beginPath(); g.moveTo(246, ey + 18); g.quadraticCurveTo(230, ey + 56, 256, ey + 56); g.quadraticCurveTo(278, ey + 56, 270, ey + 40); g.stroke();
  const my = ey + 90;
  if (m === 'laugh' || (m === 'proud' && t > 0.05)) { g.beginPath(); g.moveTo(206, my - 8); g.quadraticCurveTo(256, my, 306, my - 8); g.quadraticCurveTo(296, my + 46, 256, my + 48); g.quadraticCurveTo(216, my + 46, 206, my - 8); g.fillStyle = '#4A1420'; g.fill(); g.stroke(); g.fillStyle = '#FFFFFF'; g.fillRect(226, my - 2, 60, 14); }
  else if (shock) ell(256, my + 14, 24, 30, '#4A1420');
  else if (t > 0.05) ell(256, my + 8, 24 + t * 8, 6 + t * 18, '#4A1420');
  else { g.lineWidth = 8; g.beginPath(); const up = m === 'happy' || m === 'proud' ? 20 : (angry || m === 'worried' || m === 'tired') ? -14 : m === 'smug' ? 9 : 4; g.moveTo(226, my + 8); g.quadraticCurveTo(256, my + 8 + up, 286, my + 8 - (m === 'smug' ? 10 : 0)); g.stroke(); g.lineWidth = 6; }
  if (L.mustache) { g.beginPath(); g.moveTo(256, my - 30); g.bezierCurveTo(228, my - 44, 180, my - 30, 172, my + 14); g.bezierCurveTo(198, my - 2, 232, my + 6, 256, my - 8); g.bezierCurveTo(280, my + 6, 314, my - 2, 340, my + 14); g.bezierCurveTo(332, my - 30, 284, my - 44, 256, my - 30); g.fillStyle = L.hairCol === '#D9D9E2' ? '#D9D9E2' : '#1B1210'; g.fill(); g.stroke(); }
  if (st.sweat) [[386, 130], [122, 196]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y - 30); g.quadraticCurveTo(x + 22, y + 6, x, y + 8); g.quadraticCurveTo(x - 22, y + 6, x, y - 30); g.fillStyle = '#8FD3F4'; g.fill(); g.stroke(); });
  // arms + hands
  const hands = {};
  [['L', -1], ['R', 1]].forEach(([k, s]) => {
    const [a, b] = st['arm' + k], sh = [256 + s * 112, 396];
    const el = [sh[0] + s * Math.sin(a * D) * 118, sh[1] + Math.cos(a * D) * 118];
    const hd = [el[0] + s * Math.sin((a + b) * D) * 112, el[1] + Math.cos((a + b) * D) * 112];
    limb([el, hd], 36, L.jacket || L.stripe ? L.shirt : skin); limb([sh, el], 52, L.shirt);
    ell(hd[0], hd[1], 27, 27, skin);
    if (k === 'L' && L.watch) { const wx = el[0] + (hd[0] - el[0]) * 0.72, wy = el[1] + (hd[1] - el[1]) * 0.72; ell(wx, wy, 23, 23, '#F5C542'); ell(wx, wy, 12, 12, '#17131F', false); }
    hands[k] = hd;
    if (st['hold' + k]) { st['hold' + k](g, hd[0], hd[1], (a + b) * D * s, s); g.strokeStyle = INK; g.lineWidth = 7; }
  });
  g.restore();
  return hands;
}

export class Person extends Toon {
  constructor(look, opts = {}) { super({}, opts); this.look = look; this.key = ''; this.set({}); }
  set(st = {}) {
    if (!this.look.shirt) return this;            // still inside the base constructor
    const key = JSON.stringify(st, (k, v) => (typeof v === 'function' ? String(v) : typeof v === 'number' ? Math.round(v * 100) / 100 : v));
    if (key === this.key) return this;
    this.key = key; this.st = st;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.scale(this.res, this.res);
    drawPerson(g, this.look, st); this.tex.needsUpdate = true; return this;
  }
}
