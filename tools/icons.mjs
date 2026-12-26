// Original minimalist radar artwork for Sub Radar (zero external assets).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a)
  ];
}

function smoothStep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

mkdirSync('icons', { recursive: true });
const bg = [0x2f, 0x5d, 0x50];      // serene deep pine-teal (#2f5d50)
const ring = [0xf5, 0xf3, 0xec];    // warm rice paper (#f5f3ec)
const sweep = [0x92, 0xb8, 0xa8];   // soft sage sweep
const blip = [0xe8, 0xb6, 0x5e];    // warm amber renewal ping

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2;
  const cy = n / 2;
  const stroke = Math.max(1.5, n * 0.032);
  const halfStroke = stroke / 2;
  const radii = [n * 0.31, n * 0.195];
  const sweepAngle = -Math.PI * 0.24; // ~ -43 deg (upper right)
  const bx = cx + Math.cos(sweepAngle) * n * 0.255;
  const by = cy + Math.sin(sweepAngle) * n * 0.255;
  const blipR = n * 0.056;
  const centerR = n * 0.044;

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      let col = bg;

      // Subtle radar wedge glow behind sweep line
      if (dist <= radii[0]) {
        const ang = Math.atan2(dy, dx);
        let diff = sweepAngle - ang;
        while (diff < 0) diff += Math.PI * 2;
        while (diff >= Math.PI * 2) diff -= Math.PI * 2;
        if (diff < 0.85) {
          const wedgeA = (1 - diff / 0.85) * 0.24;
          col = blend(col, sweep, wedgeA);
        }
      }

      // Concentric crisp radar rings
      for (let i = 0; i < radii.length; i++) {
        const r = radii[i];
        const edge = Math.abs(dist - r) - halfStroke;
        const a = 1 - smoothStep(-0.75, 0.75, edge);
        if (a > 0) col = blend(col, ring, a * (i === 0 ? 0.92 : 0.62));
      }

      // Crosshair ticks subtly fading from outer ring inward
      if (dist < radii[0] && dist > radii[1] - n * 0.02) {
        const cross = Math.min(Math.abs(dx), Math.abs(dy)) - stroke * 0.22;
        const a = 1 - smoothStep(-0.6, 0.6, cross);
        if (a > 0) col = blend(col, ring, a * 0.22);
      }

      // Sweep line from center to outer ring
      const ux = Math.cos(sweepAngle);
      const uy = Math.sin(sweepAngle);
      const proj = dx * ux + dy * uy;
      if (proj >= 0 && proj <= radii[0]) {
        const perp = Math.abs(-dx * uy + dy * ux) - stroke * 0.42;
        const a = 1 - smoothStep(-0.7, 0.7, perp);
        if (a > 0) col = blend(col, ring, a * 0.95);
      }

      // Center anchor dot
      const cA = 1 - smoothStep(-0.7, 0.7, dist - centerR);
      if (cA > 0) col = blend(col, ring, cA);

      // Amber renewal ping halo + dot
      const bd = Math.hypot(px - bx, py - by);
      const haloA = (1 - smoothStep(-0.8, 0.8, bd - blipR * 1.65)) * 0.32;
      if (haloA > 0) col = blend(col, blip, haloA);
      const bA = 1 - smoothStep(-0.7, 0.7, bd - blipR);
      if (bA > 0) col = blend(col, blip, bA);

      const off = rowOff + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated Sub Radar icons: 180, 192, 512');
