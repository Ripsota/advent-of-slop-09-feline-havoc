import { FLOOR_HOTSPOTS, GameScene, type DecorationItem, type PawState } from './scene';

const INK = '#0c0810';
const CREAM = '#fff6d6';
const MAGENTA = '#ff2a85';
const LIME = '#b8ff2a';
const CYAN = '#2af5ff';
const GOLD = '#ffcf24';
const RED = '#ff3333';

export class CartoonRenderer {
  private halftonePattern: CanvasPattern | null = null;
  private scanlinePattern: CanvasPattern | null = null;
  private boilTick = 0;

  private ensurePatterns(ctx: CanvasRenderingContext2D): void {
    if (!this.halftonePattern) {
      const c = document.createElement('canvas');
      c.width = 12;
      c.height = 12;
      const g = c.getContext('2d');
      if (g) {
        g.fillStyle = 'rgba(12, 8, 16, 0.22)';
        g.beginPath();
        g.arc(3, 3, 1.8, 0, Math.PI * 2);
        g.arc(9, 9, 1.8, 0, Math.PI * 2);
        g.fill();
        this.halftonePattern = ctx.createPattern(c, 'repeat');
      }
    }
    if (!this.scanlinePattern) {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      const g = c.getContext('2d');
      if (g) {
        g.fillStyle = 'rgba(0, 0, 0, 0.14)';
        g.fillRect(0, 0, 4, 1);
        this.scanlinePattern = ctx.createPattern(c, 'repeat');
      }
    }
  }

  private jitter(seed: number, amp = 2.2): number {
    const s = Math.sin(seed * 12.9898 + this.boilTick * 78.233) * 43758.5453;
    return ((s - Math.floor(s)) - 0.5) * 2 * amp;
  }

  public render(ctx: CanvasRenderingContext2D, scene: GameScene, width: number, height: number): void {
    this.ensurePatterns(ctx);
    this.boilTick = Math.floor(scene.time * 9); // Classic 9fps MTV cartoon line boil

    ctx.save();

    // Camera shake, dutch angle & pounce leap zoom
    const shakeX = scene.shake > 0 ? (Math.random() - 0.5) * scene.shake * 22 : 0;
    const shakeY = scene.shake > 0 ? (Math.random() - 0.5) * scene.shake * 22 : 0;
    const parallaxX = (scene.pointerX - 0.5) * -18;
    const parallaxY = (scene.pointerY - 0.5) * -10;

    let leapZoom = 1;
    let leapTilt = 0;
    if (scene.jumpProgress < 1) {
      const arc = Math.sin(scene.jumpProgress * Math.PI);
      leapZoom = 1 + arc * 0.16;
      leapTilt = arc * (scene.perch === 'tree' ? -0.05 : scene.perch === 'furniture' ? 0.05 : 0.02);
    }

    const dutchTilt =
      scene.perch === 'tree'
        ? -0.03 + scene.treeAngle * 0.4
        : scene.perch === 'furniture'
          ? 0.025
          : scene.perch === 'window'
            ? -0.015
            : 0;

    ctx.translate(width / 2 + shakeX + parallaxX * 0.35, height / 2 + shakeY + parallaxY * 0.35);
    ctx.rotate(dutchTilt + leapTilt);
    ctx.scale(leapZoom, leapZoom);
    ctx.translate(-width / 2, -height / 2);

    // Draw background & perch environment
    if (scene.perch === 'floor') {
      this.drawFloorRoom(ctx, scene, width, height);
    } else if (scene.perch === 'tree') {
      this.drawTreePerch(ctx, scene, width, height);
    } else if (scene.perch === 'window') {
      this.drawWindowPerch(ctx, scene, width, height);
    } else {
      this.drawFurniturePerch(ctx, scene, width, height);
    }

    // Draw interactive decorations on this perch
    const items = scene.getPerchItems();
    for (const item of items) {
      this.drawItem(ctx, scene, item, width, height);
    }

    // Draw particles
    this.drawParticles(ctx, scene, width, height);

    // Hover target reticle
    this.drawHoverReticle(ctx, scene, width, height);

    // Draw comic sound bursts
    this.drawBursts(ctx, scene, width, height);

    // Pounce speed lines during jump
    if (scene.jumpProgress < 1) {
      this.drawSpeedLines(ctx, scene, width, height);
    }

    // Electric zap flash overlay
    if (scene.flash > 0) {
      ctx.fillStyle = `rgba(255, 246, 214, ${scene.flash * 0.55})`;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    // Draw ONLY the cat's two front legs/paws in the foreground!
    this.drawCatPaws(ctx, scene, width, height);

    ctx.restore();

    // CRT / VHS scanlines + gritty MTV vignette (screen space)
    if (this.scanlinePattern) {
      ctx.fillStyle = this.scanlinePattern;
      ctx.fillRect(0, 0, width, height);
    }
    const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10, 4, 18, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  private drawRoomBackdrop(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    // Bruised 90s MTV purple-plum living room walls with crooked wallpaper stripes
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1f0c36');
    grad.addColorStop(0.7, '#341559');
    grad.addColorStop(1, '#4b1a44');
    ctx.fillStyle = grad;
    ctx.fillRect(-50, -50, w + 100, h + 100);

    // Crooked wallpaper stripes
    ctx.save();
    ctx.fillStyle = 'rgba(255, 42, 133, 0.08)';
    for (let x = -40; x < w + 80; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 10, h);
      ctx.lineTo(x - 14, h);
      ctx.closePath();
      ctx.fill();
    }
    if (this.halftonePattern) {
      ctx.fillStyle = this.halftonePattern;
      ctx.fillRect(0, 0, w, h * 0.72);
    }
    ctx.restore();

    // Electric flicker from shorting lights
    if (scene.electricFlicker > 0 && Math.floor(scene.time * 32) % 2 === 0) {
      ctx.fillStyle = 'rgba(10, 4, 18, 0.55)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawFloorRoom(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    this.drawRoomBackdrop(ctx, scene, w, h);

    // Crooked hardwood floor
    const floorY = h * 0.67;
    ctx.fillStyle = '#6c2d1f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, floorY);
    ctx.lineTo(w + 40, floorY - 10);
    ctx.lineTo(w + 60, h + 50);
    ctx.lineTo(-60, h + 50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Perspective floorboards
    ctx.strokeStyle = 'rgba(12, 8, 16, 0.55)';
    ctx.lineWidth = 2.5;
    for (let i = -3; i <= 10; i++) {
      const topX = w * (i / 8);
      const botX = w * 0.5 + (topX - w * 0.5) * 1.9;
      ctx.beginPath();
      ctx.moveTo(topX, floorY);
      ctx.lineTo(botX, h + 20);
      ctx.stroke();
    }

    // Garish 90s MTV zigzag rug
    ctx.save();
    ctx.fillStyle = '#ff2a85';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, h * 0.75);
    ctx.lineTo(w * 0.80, h * 0.74);
    ctx.lineTo(w * 0.90, h * 0.96);
    ctx.lineTo(w * 0.10, h * 0.97);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = LIME;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const rx = w * (0.18 + i * 0.064);
      const ry = h * (i % 2 === 0 ? 0.82 : 0.88);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
    ctx.restore();

    // LEFT: Mini overview Christmas Tree
    this.drawOverviewTree(ctx, scene, w, h);

    // CENTER: Mini overview Decorated Window
    this.drawOverviewWindow(ctx, scene, w, h);

    // RIGHT: Mini overview Mantel & Sideboard Furniture
    this.drawOverviewFurniture(ctx, scene, w, h);

    // Jump Hotspot callouts positioned cleanly over each target
    const hovered = scene.findFloorHotspot(scene.pointerX, scene.pointerY);
    for (const spot of FLOOR_HOTSPOTS) {
      const isHot = hovered?.target === spot.target;
      const pulse = 1 + Math.sin(scene.time * 6) * 0.05;
      const sx = spot.x * w;
      const sy = spot.target === 'tree' ? h * 0.46 : spot.target === 'window' ? h * 0.38 : h * 0.50;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(isHot ? -0.04 : 0.02);
      ctx.scale(isHot ? 1.12 * pulse : 0.92, isHot ? 1.12 * pulse : 0.92);
      ctx.fillStyle = isHot ? LIME : GOLD;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      const bw = 166;
      const bh = 34;
      ctx.fillRect(-bw / 2 + 4, -bh / 2 + 4, bw, bh);
      ctx.fillStyle = isHot ? MAGENTA : GOLD;
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = isHot ? CREAM : INK;
      ctx.font = 'bold 16px "Bangers", "Impact", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isHot ? `POUNCE! ${spot.label.replace('JUMP ON ', '')}` : spot.label, 0, 1);
      ctx.restore();
    }
  }

  private drawOverviewTree(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    const cx = w * 0.21;
    const baseY = h * 0.72;
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate(scene.treeAngle);

    // Tree skirt
    ctx.fillStyle = RED;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, w * 0.13, h * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jagged MTV pine tiers
    const tiers = [
      { top: -h * 0.56, bot: -h * 0.34, halfW: w * 0.08, col: '#1fd655' },
      { top: -h * 0.42, bot: -h * 0.18, halfW: w * 0.12, col: '#18b847' },
      { top: -h * 0.27, bot: -h * 0.02, halfW: w * 0.15, col: '#12993a' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, t.top);
      ctx.lineTo(t.halfW, t.bot);
      ctx.lineTo(t.halfW * 0.45, t.bot - 12);
      ctx.lineTo(0, t.bot + 8);
      ctx.lineTo(-t.halfW * 0.45, t.bot - 12);
      ctx.lineTo(-t.halfW, t.bot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Overview lights & ornaments
    const treeItems = scene.items.filter((i) => i.perch === 'tree' && !i.broken);
    treeItems.forEach((it, idx) => {
      const ox = (it.x - 0.5) * w * 0.34;
      const oy = -h * 0.54 + (it.y - 0.12) * h * 0.65;
      ctx.fillStyle = it.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox, oy, idx === 0 ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    ctx.restore();
  }

  private drawOverviewWindow(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    const wx = w * 0.39;
    const wy = h * 0.14;
    const ww = w * 0.24;
    const wh = h * 0.38;

    // Night sky pane
    ctx.fillStyle = '#0e1945';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeRect(wx, wy, ww, wh);

    // Moon & snow
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(wx + ww * 0.72, wy + wh * 0.28, 18, 0, Math.PI * 2);
    ctx.fill();

    // Window mullions
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 5;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh / 2);
    ctx.lineTo(wx + ww, wy + wh / 2);
    ctx.stroke();

    // Curtains
    ctx.fillStyle = '#9b1fe8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.fillRect(wx - 22, wy - 10, 28, wh + 36);
    ctx.strokeRect(wx - 22, wy - 10, 28, wh + 36);
    ctx.fillRect(wx + ww - 6, wy - 10, 28, wh + 36);
    ctx.strokeRect(wx + ww - 6, wy - 10, 28, wh + 36);

    // String lights across overview window
    const bulbs = scene.items.filter((i) => i.perch === 'window' && i.kind === 'lights' && !i.broken);
    bulbs.forEach((b, idx) => {
      const bx = wx + ((idx + 0.5) / Math.max(1, bulbs.length)) * ww;
      const by = wy + 18 + Math.sin((idx / 6) * Math.PI) * 18;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawOverviewFurniture(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    const fx = w * 0.68;
    const fy = h * 0.44;
    const fw = w * 0.26;
    const fh = h * 0.27;

    // Mantel / Sideboard cabinet
    ctx.fillStyle = '#9e472a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + fw, fy - 8);
    ctx.lineTo(fx + fw - 6, fy + fh);
    ctx.lineTo(fx + 4, fy + fh + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top shelf slab
    ctx.fillStyle = '#d97b29';
    ctx.fillRect(fx - 8, fy - 12, fw + 16, 18);
    ctx.strokeRect(fx - 8, fy - 12, fw + 16, 18);

    // Tiny breakables silhouettes
    const furnItems = scene.items.filter((i) => i.perch === 'furniture' && !i.broken);
    furnItems.forEach((it) => {
      if (it.kind === 'stocking') return;
      const ox = fx + (it.x - 0.1) * fw * 1.1;
      const oy = fy - 24;
      ctx.fillStyle = it.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(ox - 8, oy - 14, 16, 20);
      ctx.strokeRect(ox - 8, oy - 14, 16, 20);
    });
  }

  private drawTreePerch(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    this.drawRoomBackdrop(ctx, scene, w, h);

    // Distant floor far below (vertigo!)
    ctx.save();
    ctx.fillStyle = '#5c2419';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.84);
    ctx.lineTo(w + 40, h * 0.89);
    ctx.lineTo(w + 40, h + 40);
    ctx.lineTo(-40, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Giant swaying close-up Christmas Tree!
    ctx.save();
    ctx.translate(w * 0.5, h * 0.92);
    ctx.rotate(scene.treeAngle);
    ctx.translate(-w * 0.5, -h * 0.92);

    // Thick brown trunk
    ctx.fillStyle = '#5c2c16';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.fillRect(w * 0.45, h * 0.16, w * 0.10, h * 0.80);
    ctx.strokeRect(w * 0.45, h * 0.16, w * 0.10, h * 0.80);

    // 4 huge jagged MTV-cartoon pine bough tiers
    const tiers = [
      { yTop: h * 0.14, yBot: h * 0.36, halfW: w * 0.19, col: '#22e05c' },
      { yTop: h * 0.25, yBot: h * 0.52, halfW: w * 0.29, col: '#1ac24b' },
      { yTop: h * 0.40, yBot: h * 0.70, halfW: w * 0.38, col: '#139c3a' },
      { yTop: h * 0.56, yBot: h * 0.88, halfW: w * 0.47, col: '#0f7d2e' },
    ];

    for (const t of tiers) {
      ctx.fillStyle = t.col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + this.jitter(t.yTop, 2), t.yTop);
      ctx.lineTo(w * 0.5 + t.halfW, t.yBot);
      // Jagged pine needles across bottom
      const teeth = 8;
      for (let i = teeth - 1; i >= 0; i--) {
        const frac = i / teeth;
        const bx = w * 0.5 - t.halfW + frac * t.halfW * 2;
        const spikeY = i % 2 === 0 ? t.yBot + 14 : t.yBot - 14;
        ctx.lineTo(bx, spikeY);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Halftone shadow strip
      if (this.halftonePattern) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = this.halftonePattern;
        ctx.fillRect(w * 0.5, t.yTop, t.halfW, t.yBot - t.yTop + 20);
        ctx.restore();
      }
    }

    // Fairy light cords draped across branches
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const wireYs = [0.33, 0.48, 0.65];
    wireYs.forEach((wy, idx) => {
      const span = 0.16 + idx * 0.08;
      ctx.beginPath();
      ctx.moveTo(w * (0.5 - span), h * wy);
      ctx.quadraticCurveTo(w * 0.5, h * (wy + 0.07), w * (0.5 + span), h * (wy - 0.02));
      ctx.stroke();
    });

    ctx.restore();
  }

  private drawWindowPerch(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    this.drawRoomBackdrop(ctx, scene, w, h);

    const winX = w * 0.16;
    const winY = h * 0.10;
    const winW = w * 0.68;
    const winH = h * 0.64;

    // Snowy MTV cartoon night sky outside
    const skyGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
    skyGrad.addColorStop(0, '#0c143d');
    skyGrad.addColorStop(0.65, '#1e2766');
    skyGrad.addColorStop(1, '#362163');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(winX, winY, winW, winH);

    // Acid-yellow crescent moon with grumpy face vibe
    ctx.save();
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(winX + winW * 0.78, winY + winH * 0.22, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0c143d';
    ctx.beginPath();
    ctx.arc(winX + winW * 0.75, winY + winH * 0.20, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crooked neighbor houses in silhouette
    ctx.fillStyle = '#0c0810';
    const base = winY + winH;
    const houses = [
      [0.05, 0.28, 0.18],
      [0.24, 0.22, 0.20],
      [0.52, 0.30, 0.18],
      [0.74, 0.24, 0.21],
    ];
    houses.forEach(([hx, hh, hw], idx) => {
      const rx = winX + (hx ?? 0) * winW;
      const rw = (hw ?? 0.15) * winW;
      const rh = (hh ?? 0.2) * winH;
      ctx.fillRect(rx, base - rh, rw, rh);
      ctx.beginPath();
      ctx.moveTo(rx - 8, base - rh);
      ctx.lineTo(rx + rw / 2, base - rh - 34);
      ctx.lineTo(rx + rw + 8, base - rh);
      ctx.closePath();
      ctx.fill();
      // Lit neighbor windows
      ctx.fillStyle = idx % 2 === 0 ? GOLD : MAGENTA;
      ctx.fillRect(rx + rw * 0.28, base - rh * 0.65, 16, 20);
      ctx.fillRect(rx + rw * 0.60, base - rh * 0.65, 16, 20);
      ctx.fillStyle = '#0c0810';
    });

    // Swirling snowflakes outside glass
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 28; i++) {
      const sx = winX + ((i * 73 + scene.time * 28) % winW);
      const sy = winY + ((i * 53 + scene.time * (36 + (i % 5) * 9)) % winH);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Dirty cat paw smudges on the window glass!
    for (const sm of scene.smudges) {
      ctx.save();
      ctx.translate(sm.x * w, sm.y * h);
      ctx.rotate(sm.angle);
      ctx.fillStyle = `rgba(210, 235, 255, ${sm.alpha * 0.48})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let t = -1.5; t <= 1.5; t++) {
        ctx.beginPath();
        ctx.arc(t * 7, -13 + Math.abs(t) * 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Window frame & mullions
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 10;
    ctx.strokeRect(winX, winY, winW, winH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(winX - 5, winY - 5, winW + 10, winH + 10);

    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH * 0.52);
    ctx.lineTo(winX + winW, winY + winH * 0.52);
    ctx.stroke();

    // Sagging physics wire for string lights!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(winX + 18, winY + 28);
    ctx.quadraticCurveTo(w * 0.5, winY + 90 + scene.windowWireSag * h, winX + winW - 18, winY + 28);
    ctx.stroke();

    // Wooden windowsill in foreground
    ctx.fillStyle = '#c96f28';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(winX - 45, winY + winH - 4);
    ctx.lineTo(winX + winW + 45, winY + winH - 4);
    ctx.lineTo(winX + winW + 75, h * 0.86);
    ctx.lineTo(winX - 75, h * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawFurniturePerch(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    this.drawRoomBackdrop(ctx, scene, w, h);

    // Framed tacky family/Christmas portrait crooked on wall behind mantel
    ctx.save();
    ctx.translate(w * 0.47, h * 0.18);
    ctx.rotate(-0.06 + Math.sin(scene.time * 2) * 0.005);
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(-90, -54, 180, 108);
    ctx.strokeRect(-90, -54, 180, 108);
    ctx.fillStyle = '#2a1142';
    ctx.fillRect(-74, -40, 148, 80);
    ctx.fillStyle = MAGENTA;
    ctx.font = 'bold 19px "Bangers", "Impact", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIVE LAUGH', 0, -5);
    ctx.fillStyle = LIME;
    ctx.fillText('DESTROY', 0, 21);
    ctx.restore();

    // Fireplace bricks below shelf
    ctx.fillStyle = '#752222';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(w * 0.06, h * 0.60, w * 0.88, h * 0.42);
    ctx.strokeRect(w * 0.06, h * 0.60, w * 0.88, h * 0.42);

    // Brick hearth opening
    ctx.fillStyle = '#120717';
    ctx.fillRect(w * 0.28, h * 0.72, w * 0.44, h * 0.30);
    ctx.strokeRect(w * 0.28, h * 0.72, w * 0.44, h * 0.30);

    // Cartoon flames in hearth
    const flicker = Math.sin(scene.time * 14) * 10;
    ctx.fillStyle = '#ff6a00';
    ctx.beginPath();
    ctx.moveTo(w * 0.38, h * 0.98);
    ctx.lineTo(w * 0.44, h * 0.78 + flicker);
    ctx.lineTo(w * 0.50, h * 0.88);
    ctx.lineTo(w * 0.56, h * 0.76 - flicker);
    ctx.lineTo(w * 0.62, h * 0.98);
    ctx.closePath();
    ctx.fill();

    // Wide Mantel / Sideboard top shelf right where the breakables sit!
    ctx.fillStyle = '#d97b29';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.50);
    ctx.lineTo(w * 0.92, h * 0.50);
    ctx.lineTo(w * 0.97, h * 0.63);
    ctx.lineTo(w * 0.03, h * 0.63);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front lip of mantel
    ctx.fillStyle = '#9e472a';
    ctx.fillRect(w * 0.03, h * 0.61, w * 0.94, h * 0.05);
    ctx.strokeRect(w * 0.03, h * 0.61, w * 0.94, h * 0.05);

    // Spilled eggnog puddle if knocked!
    if (scene.eggnogSpilled) {
      ctx.fillStyle = '#ffe58f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(w * 0.51, h * 0.58, 72, 18, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawItem(ctx: CanvasRenderingContext2D, scene: GameScene, it: DecorationItem, w: number, h: number): void {
    const px = it.x * w;
    let py = it.y * h;
    if (it.perch === 'window' && it.kind === 'lights' && !it.falling) {
      py += scene.windowWireSag * h * 0.8;
    }

    const iw = it.w * w;
    const ih = it.h * h;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(it.angle + it.wobble * 0.14 + (it.teeter > 0 ? Math.sin(scene.time * 16) * 0.08 * it.teeter : 0));

    // Tree sway attachment
    if (it.perch === 'tree' && !it.falling) {
      ctx.rotate(scene.treeAngle * 0.6);
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;

    switch (it.kind) {
      case 'bauble': {
        const r = Math.min(iw, ih) * 0.48;
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Zigzag stripe
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, 0);
        ctx.lineTo(-r * 0.2, -r * 0.25);
        ctx.lineTo(r * 0.2, r * 0.25);
        ctx.lineTo(r * 0.7, 0);
        ctx.stroke();
        // Shine highlight
        ctx.fillStyle = CREAM;
        ctx.beginPath();
        ctx.arc(-r * 0.35, -r * 0.35, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        // Metal cap
        ctx.fillStyle = GOLD;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.fillRect(-7, -r - 7, 14, 9);
        ctx.strokeRect(-7, -r - 7, 14, 9);
        break;
      }
      case 'topper': {
        // Smug Angel / Star topper
        ctx.fillStyle = it.color;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rad = i % 2 === 0 ? iw * 0.48 : iw * 0.22;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Smug face in the center
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-7, -3, 3, 0, Math.PI * 2);
        ctx.arc(7, -3, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 6, 7, 0.1, Math.PI - 0.1);
        ctx.stroke();
        break;
      }
      case 'tinsel': {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.48, -ih * 0.2);
        ctx.quadraticCurveTo(0, ih * 0.65, iw * 0.48, -ih * 0.2);
        ctx.stroke();
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 7;
        ctx.stroke();
        // Sparkly spikes
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 2.5;
        for (let x = -iw * 0.42; x <= iw * 0.42; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 5, -10);
          ctx.moveTo(x, 0);
          ctx.lineTo(x - 4, 10);
          ctx.stroke();
        }
        break;
      }
      case 'lights': {
        const blink = Math.sin(scene.time * 7 + px) > -0.2;
        if (blink) {
          ctx.fillStyle = it.color;
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc(0, 6, iw * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#222';
        ctx.fillRect(-7, -14, 14, 10);
        ctx.strokeRect(-7, -14, 14, 10);
        ctx.fillStyle = blink ? it.color : '#555';
        ctx.beginPath();
        ctx.ellipse(0, 6, iw * 0.26, ih * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'wreath': {
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(0, 0, iw * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#141d52';
        ctx.beginPath();
        ctx.arc(0, 0, iw * 0.20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Big tacky bow
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(0, -iw * 0.32);
        ctx.lineTo(-24, -iw * 0.48);
        ctx.lineTo(-18, -iw * 0.18);
        ctx.closePath();
        ctx.moveTo(0, -iw * 0.32);
        ctx.lineTo(24, -iw * 0.48);
        ctx.lineTo(18, -iw * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'curtain': {
        ctx.fillStyle = it.color;
        ctx.fillRect(-iw * 0.45, -ih * 0.48, iw * 0.9, ih * 0.96);
        ctx.strokeRect(-iw * 0.45, -ih * 0.48, iw * 0.9, ih * 0.96);
        // Folds
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.16, -ih * 0.45);
        ctx.lineTo(-iw * 0.12, ih * 0.45);
        ctx.moveTo(iw * 0.16, -ih * 0.45);
        ctx.lineTo(iw * 0.12, ih * 0.45);
        ctx.stroke();
        // Claw rip scars!
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        for (const rip of scene.curtainRips) {
          if (Math.abs(rip.x - it.x) < 0.12) {
            const ry = (rip.y - it.y) * h;
            ctx.beginPath();
            ctx.moveTo(-12, ry - 18);
            ctx.lineTo(14, ry + 20);
            ctx.moveTo(-2, ry - 20);
            ctx.lineTo(22, ry + 18);
            ctx.stroke();
          }
        }
        break;
      }
      case 'snowglobe': {
        const r = iw * 0.44;
        ctx.fillStyle = 'rgba(42, 245, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(0, -ih * 0.08, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Tiny tree inside globe
        ctx.fillStyle = LIME;
        ctx.beginPath();
        ctx.moveTo(0, -ih * 0.25);
        ctx.lineTo(r * 0.45, ih * 0.05);
        ctx.lineTo(-r * 0.45, ih * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Base
        ctx.fillStyle = it.accent;
        ctx.fillRect(-r * 0.72, ih * 0.14, r * 1.44, ih * 0.24);
        ctx.strokeRect(-r * 0.72, ih * 0.14, r * 1.44, ih * 0.24);
        break;
      }
      case 'nutcracker': {
        // Tall creepy nutcracker
        ctx.fillStyle = '#1b1124';
        ctx.fillRect(-iw * 0.36, -ih * 0.46, iw * 0.72, ih * 0.22);
        ctx.strokeRect(-iw * 0.36, -ih * 0.46, iw * 0.72, ih * 0.22);
        ctx.fillStyle = '#ffe0bd';
        ctx.fillRect(-iw * 0.3, -ih * 0.24, iw * 0.6, ih * 0.24);
        ctx.strokeRect(-iw * 0.3, -ih * 0.24, iw * 0.6, ih * 0.24);
        // Bug eyes
        ctx.fillStyle = CREAM;
        ctx.beginPath();
        ctx.arc(-9, -ih * 0.15, 6, 0, Math.PI * 2);
        ctx.arc(9, -ih * 0.15, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-9, -ih * 0.15, 2.5, 0, Math.PI * 2);
        ctx.arc(9, -ih * 0.15, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Clacking teeth jaw
        ctx.fillStyle = CREAM;
        ctx.fillRect(-12, -ih * 0.07, 24, it.teeter > 0 ? 13 : 7);
        ctx.strokeRect(-12, -ih * 0.07, 24, it.teeter > 0 ? 13 : 7);
        // Red coat
        ctx.fillStyle = it.color;
        ctx.fillRect(-iw * 0.34, 0, iw * 0.68, ih * 0.44);
        ctx.strokeRect(-iw * 0.34, 0, iw * 0.68, ih * 0.44);
        break;
      }
      case 'eggnog': {
        // Punch bowl
        ctx.fillStyle = CYAN;
        ctx.beginPath();
        ctx.arc(0, 0, iw * 0.46, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe58f';
        ctx.beginPath();
        ctx.ellipse(0, 0, iw * 0.43, ih * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Ladle sticking out
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(28, -26);
        ctx.stroke();
        break;
      }
      case 'gingerbread': {
        ctx.fillStyle = it.color;
        ctx.fillRect(-iw * 0.4, -ih * 0.15, iw * 0.8, ih * 0.58);
        ctx.strokeRect(-iw * 0.4, -ih * 0.15, iw * 0.8, ih * 0.58);
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.48, -ih * 0.12);
        ctx.lineTo(0, -ih * 0.48);
        ctx.lineTo(iw * 0.48, -ih * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = MAGENTA;
        ctx.fillRect(-10, ih * 0.12, 20, ih * 0.31);
        ctx.strokeRect(-10, ih * 0.12, 20, ih * 0.31);
        break;
      }
      case 'santa': {
        // Chubby ceramic Santa
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(0, ih * 0.12, iw * 0.42, ih * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Beard & head
        ctx.fillStyle = CREAM;
        ctx.beginPath();
        ctx.arc(0, -ih * 0.18, iw * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Hat
        ctx.fillStyle = RED;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.25, -ih * 0.24);
        ctx.lineTo(4, -ih * 0.48);
        ctx.lineTo(iw * 0.25, -ih * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'candle': {
        ctx.fillStyle = it.color;
        ctx.fillRect(-iw * 0.32, -ih * 0.22, iw * 0.64, ih * 0.66);
        ctx.strokeRect(-iw * 0.32, -ih * 0.22, iw * 0.64, ih * 0.66);
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.ellipse(0, -ih * 0.36 + Math.sin(scene.time * 18) * 2, 7, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'stocking': {
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.28, -ih * 0.42);
        ctx.lineTo(iw * 0.22, -ih * 0.42);
        ctx.lineTo(iw * 0.22, ih * 0.15);
        ctx.lineTo(iw * 0.45, ih * 0.28);
        ctx.lineTo(iw * 0.35, ih * 0.45);
        ctx.lineTo(-iw * 0.28, ih * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = it.accent;
        ctx.fillRect(-iw * 0.32, -ih * 0.46, iw * 0.58, ih * 0.18);
        ctx.strokeRect(-iw * 0.32, -ih * 0.46, iw * 0.58, ih * 0.18);
        break;
      }
      case 'present':
      default: {
        ctx.fillStyle = it.color;
        ctx.fillRect(-iw * 0.44, -ih * 0.38, iw * 0.88, ih * 0.76);
        ctx.strokeRect(-iw * 0.44, -ih * 0.38, iw * 0.88, ih * 0.76);
        ctx.fillStyle = it.accent;
        ctx.fillRect(-iw * 0.1, -ih * 0.38, iw * 0.2, ih * 0.76);
        ctx.fillRect(-iw * 0.44, -ih * 0.1, iw * 0.88, ih * 0.2);
        ctx.strokeRect(-iw * 0.1, -ih * 0.38, iw * 0.2, ih * 0.76);
        break;
      }
    }

    // Comic damage crack / teeter indicator when item has been bapped once
    if (it.hp < it.maxHp && !it.falling) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(2, -2);
      ctx.lineTo(-6, 6);
      ctx.lineTo(10, 16);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    for (const p of scene.particles) {
      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.5));
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;

      if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.8, p.size * 0.6);
        ctx.lineTo(-p.size * 0.7, p.size * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.shape === 'needle') {
        ctx.fillRect(-p.size, -2, p.size * 2, 4);
      } else if (p.shape === 'ribbon') {
        ctx.fillRect(-p.size, -3, p.size * 2.2, 6);
        ctx.strokeRect(-p.size, -3, p.size * 2.2, 6);
      } else if (p.shape === 'spark') {
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBursts(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    for (const b of scene.bursts) {
      ctx.save();
      ctx.translate(b.x * w, b.y * h);
      ctx.rotate(b.angle);
      ctx.scale(b.scale, b.scale);
      ctx.globalAlpha = Math.min(1, b.life / 0.25);

      // Jagged comic starburst polygon
      ctx.fillStyle = b.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const spikes = 12;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const r = i % 2 === 0 ? 54 : 32;
        if (i === 0) ctx.moveTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.85);
        else ctx.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.85);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.font = 'bold 26px "Bangers", "Impact", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, 2, 2);
      ctx.fillStyle = CREAM;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }
  }

  private drawHoverReticle(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    const hit = scene.findHitItem(scene.pointerX, scene.pointerY, 0.04);
    if (!hit) return;
    const x = hit.x * w;
    const y = hit.y * h;
    const r = Math.max(hit.w * w, hit.h * h) * 0.45 + 8;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(scene.time * 1.4);
    ctx.strokeStyle = LIME;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    ctx.save();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 3;
    ctx.globalAlpha = Math.sin(scene.jumpProgress * Math.PI) * 0.7;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r1 = Math.min(w, h) * 0.25;
      const r2 = Math.max(w, h) * 0.75;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1);
      ctx.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draws ONLY the cat's two front legs/paws from first-person perspective.
   * No head, ears, or body are ever visible!
   */
  private drawCatPaws(ctx: CanvasRenderingContext2D, scene: GameScene, w: number, h: number): void {
    this.drawSingleFrontLeg(ctx, scene.leftPaw, w, h);
    this.drawSingleFrontLeg(ctx, scene.rightPaw, w, h);
  }

  private drawSingleFrontLeg(ctx: CanvasRenderingContext2D, paw: PawState, w: number, h: number): void {
    const px = paw.x * w;
    const py = paw.y * h;
    const shoulderX = (paw.side === 'left' ? 0.07 : 0.93) * w;
    const shoulderY = h + 95;

    // Motion smear trail during fast swipe
    if (paw.trail.length > 1) {
      ctx.save();
      for (let i = 0; i < paw.trail.length; i++) {
        const pt = paw.trail[i];
        if (!pt) continue;
        ctx.fillStyle = MAGENTA;
        ctx.globalAlpha = ((i + 1) / paw.trail.length) * 0.28;
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 34 * paw.scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const dx = px - shoulderX;
    const dy = py - shoulderY;
    const angle = Math.atan2(dy, dx) + Math.PI / 2;
    const legLen = Math.hypot(dx, dy);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.scale(paw.scale, paw.scale);

    const legWidth = 44;
    const jx = this.jitter(paw.side === 'left' ? 1 : 2, 1.5);

    // Foreleg extending down off-screen
    ctx.fillStyle = '#ff7b1c'; // Scrappy MTV ginger-tabby orange
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-legWidth + jx, 12);
    ctx.quadraticCurveTo(-legWidth * 1.08, legLen * 0.5, -legWidth * 1.25, legLen + 40);
    ctx.lineTo(legWidth * 1.25, legLen + 40);
    ctx.quadraticCurveTo(legWidth * 1.08, legLen * 0.5, legWidth + jx, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged tabby stripes on front leg
    ctx.fillStyle = '#b8380b';
    for (let sy = 45; sy < legLen; sy += 52) {
      ctx.beginPath();
      ctx.moveTo(-legWidth * 0.95, sy);
      ctx.lineTo(-4, sy + 12);
      ctx.lineTo(-legWidth * 0.9, sy + 24);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(legWidth * 0.95, sy + 16);
      ctx.lineTo(6, sy + 26);
      ctx.lineTo(legWidth * 0.9, sy + 38);
      ctx.closePath();
      ctx.fill();
    }

    // White-cream fuzzy sock on the paw
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, -6, 48, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Toe knuckles (4 chubby cartoon toes)
    const toes = [-28, -10, 10, 28];
    toes.forEach((tx, idx) => {
      const ty = -30 + Math.abs(tx) * 0.25;
      // Razor claws extend when swiping/pouncing!
      if (paw.clawsOut > 0.25) {
        const clawLen = 14 + paw.clawsOut * 24;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(tx - 5, ty - 6);
        ctx.quadraticCurveTo(tx + (idx < 2 ? -5 : 5), ty - clawLen, tx, ty - clawLen - 4);
        ctx.quadraticCurveTo(tx + 7, ty - clawLen * 0.4, tx + 5, ty - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(tx, ty, 13, 16, (idx - 1.5) * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pink toe beans peeking during swat!
      ctx.fillStyle = '#ff69b4';
      ctx.beginPath();
      ctx.ellipse(tx, ty - 2, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Main central pink paw pad
    ctx.fillStyle = '#ff69b4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}
