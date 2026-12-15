import * as THREE from 'three';
import type { NiboEmotion } from '../types/nibo';

// High-resolution procedural canvas display for NIBO's glowing expressive visor face
export class NiboFaceDisplay {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private lastSignature = '';

  constructor(maxAnisotropy = 4) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 288;
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not create 2D canvas context for NIBO visor display.');
    }
    this.ctx = context;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
    this.draw('happy', '#22D3EE', 1, 0, 0, 0);
  }

  draw(
    emotion: NiboEmotion,
    accentHex: string,
    eyeOpenness: number,
    lookX: number,
    lookY: number,
    mouthLevel: number
  ) {
    const sig = `${emotion}|${accentHex}|${eyeOpenness.toFixed(2)}|${lookX.toFixed(2)}|${lookY.toFixed(2)}|${mouthLevel.toFixed(2)}`;
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Deep glossy OLED visor glass background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.6);
    bg.addColorStop(0, '#0D1E36');
    bg.addColorStop(1, '#040914');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle OLED scanline sheen
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }

    const cx = w * 0.5 + lookX * 18;
    const cy = h * 0.46 + lookY * 10;
    const eyeSpacing = 98;
    const glowColor = accentHex || '#22D3EE';

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 24;
    ctx.fillStyle = glowColor;
    ctx.strokeStyle = glowColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawEye = (ex: number, ey: number, side: -1 | 1) => {
      ctx.save();
      ctx.translate(ex, ey);

      if (emotion === 'sleeping') {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 4, 28, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (emotion === 'happy' || emotion === 'excited' || emotion === 'dancing') {
        if (eyeOpenness < 0.25) {
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(-26, 0);
          ctx.lineTo(26, 0);
          ctx.stroke();
        } else {
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.arc(0, 14, 30, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (emotion === 'laughing') {
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(-28, 12);
        ctx.lineTo(0, -14);
        ctx.lineTo(28, 12);
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (emotion === 'sad') {
        ctx.rotate(side * -0.18);
        const rh = Math.max(6, 26 * eyeOpenness);
        roundRect(ctx, -28, -rh / 2 + 8, 56, rh, rh * 0.45);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (emotion === 'curious') {
        const scale = side === 1 ? 1.15 : 0.85;
        const rh = Math.max(8, 62 * eyeOpenness * scale);
        roundRect(ctx, -30 * scale, -rh / 2, 60 * scale, rh, 26 * scale);
        ctx.fill();
        // Cute inner sparkle
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#E0F9FF';
        ctx.beginPath();
        ctx.arc(9 * scale, -rh * 0.2, 8 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (emotion === 'surprised') {
        const r = Math.max(10, 34 * eyeOpenness);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (emotion === 'listening') {
        const r = Math.max(12, 32 * eyeOpenness);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#041225';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E0F9FF';
        ctx.beginPath();
        ctx.arc(8, -8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // Default expressive glowing rounded eye (speaking / thinking / idle)
      const eh = Math.max(8, 64 * eyeOpenness);
      const ew = emotion === 'thinking' ? 54 : 58;
      const shiftY = emotion === 'thinking' ? -8 : 0;
      roundRect(ctx, -ew / 2, -eh / 2 + shiftY, ew, eh, Math.min(28, eh / 2));
      ctx.fill();
      if (eyeOpenness > 0.45) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.arc(11, -eh * 0.22 + shiftY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-8, eh * 0.16 + shiftY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawEye(cx - eyeSpacing, cy, -1);
    drawEye(cx + eyeSpacing, cy, 1);

    // Subtle glowing cheek blush when happy/laughing/excited
    if (emotion === 'happy' || emotion === 'laughing' || emotion === 'excited' || emotion === 'dancing') {
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(167, 139, 250, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - 148, cy + 44, 22, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 148, cy + 44, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Expressive Mouth / Voice Equalizer
    const my = cy + 68;
    ctx.strokeStyle = glowColor;
    ctx.fillStyle = glowColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;

    if (emotion === 'speaking' || mouthLevel > 0.08) {
      const bars = 5;
      const barW = 10;
      const gap = 14;
      const startX = cx - ((bars - 1) * gap) / 2;
      for (let i = 0; i < bars; i++) {
        const shape = 1 - Math.abs(i - 2) * 0.22;
        const bh = Math.max(8, (12 + mouthLevel * 38) * shape);
        roundRect(ctx, startX + i * gap - barW / 2, my - bh / 2, barW, bh, 5);
        ctx.fill();
      }
    } else if (emotion === 'listening') {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, my, 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (emotion === 'sad') {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, my + 24, 24, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else if (emotion === 'surprised') {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(cx, my + 2, 12, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (emotion === 'thinking') {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 22, my + 4);
      ctx.lineTo(cx + 22, my - 2);
      ctx.stroke();
    } else if (emotion === 'sleeping') {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 12, my + 2);
      ctx.lineTo(cx + 12, my + 2);
      ctx.stroke();
    } else {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, my - 10, emotion === 'laughing' || emotion === 'excited' ? 32 : 24, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
