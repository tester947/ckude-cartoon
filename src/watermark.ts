/** The ToonMaker mark that Free exports carry, in the bottom right corner. */

/** Where the mark sits on a picture of this size: its box, and the scale it is drawn at. */
export function watermarkBox(W: number, H: number, textWidth: (size: number) => number) {
  const s = Math.min(W, H) / 720;
  const size = 30 * s, icon = 34 * s, padX = 16 * s, padY = 9 * s, gap = 10 * s, margin = 22 * s;
  const w = padX * 2 + icon + gap + textWidth(size), h = icon + padY * 2;
  return { x: W - w - margin, y: H - h - margin, w, h, s, size, icon, padX, padY, gap };
}

export function drawWatermark(c: CanvasRenderingContext2D) {
  const { width: W, height: H } = c.canvas;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  const font = (size: number) => `800 ${Math.round(size)}px system-ui, "Segoe UI", Roboto, sans-serif`;
  const b = watermarkBox(W, H, (size) => { c.font = font(size); return c.measureText('ToonMaker AI').width; });
  // A dark pill, so the mark can be read on any background.
  c.fillStyle = 'rgba(24, 18, 52, 0.62)';
  c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, b.h / 2); c.fill();
  // A purple and pink play button, like the app's icon colours.
  const cx = b.x + b.padX + b.icon / 2, cy = b.y + b.h / 2, g = c.createLinearGradient(cx - b.icon / 2, cy - b.icon / 2, cx + b.icon / 2, cy + b.icon / 2);
  g.addColorStop(0, '#8a5cff'); g.addColorStop(1, '#ff4f8b');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, b.icon / 2, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath();
  c.moveTo(cx - b.icon * 0.12, cy - b.icon * 0.22); c.lineTo(cx + b.icon * 0.24, cy); c.lineTo(cx - b.icon * 0.12, cy + b.icon * 0.22); c.closePath(); c.fill();
  c.font = font(b.size); c.textBaseline = 'middle'; c.fillStyle = '#fff';
  c.fillText('ToonMaker AI', b.x + b.padX + b.icon + b.gap, cy + b.s);
  c.restore();
}
