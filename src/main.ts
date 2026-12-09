import './style.css';
import { AudioEngine } from './audio';
import { JokeManager, type JokeCategory } from './jokes';
import { CartoonRenderer } from './renderer';
import { GameScene, type PerchId } from './scene';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <div class="stage">
    <canvas id="havoc-canvas" aria-label="First-person cat chaos view"></canvas>

    <header class="hud-top">
      <div class="mtv-logo">
        <span class="title">FELINE HAVOC</span>
        <span class="sub">CH. 09 // CAT-CAM POV</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Property Damage</span>
        <span class="stat-val" id="damage-val">$0</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Chaos Level <span id="chaos-pct">0%</span></span>
        <div class="chaos-bar-wrap">
          <div class="chaos-bar-fill" id="chaos-fill"></div>
        </div>
      </div>
      <div class="combo-pill" id="combo-pill">COMBO x1!</div>
    </header>

    <aside class="hint-banner">
      <strong>CLICK / TAP:</strong> Swat with paw (or click Tree / Window / Furniture from floor to POUNCE!)<br />
      <strong>SPACE / RIGHT-CLICK:</strong> Double-paw shred · <strong>0–3:</strong> Jump spots
    </aside>

    <div class="speech-wrap" id="speech-wrap" aria-live="polite">
      <div class="speech-bubble" id="speech-text"></div>
    </div>

    <nav class="hud-bottom" aria-label="Cat perches and actions">
      <button type="button" class="mtv-btn active" data-perch="floor"><span class="kbd">0</span> FLOOR</button>
      <button type="button" class="mtv-btn" data-perch="tree"><span class="kbd">1</span> TREE</button>
      <button type="button" class="mtv-btn" data-perch="window"><span class="kbd">2</span> WINDOW</button>
      <button type="button" class="mtv-btn" data-perch="furniture"><span class="kbd">3</span> FURNITURE</button>
      <button type="button" class="mtv-btn action-shred" id="btn-shred"><span class="kbd">SPC</span> SHRED!</button>
      <button type="button" class="mtv-btn action-joke" id="btn-joke"><span class="kbd">J</span> QUIP</button>
      <button type="button" class="mtv-btn" id="btn-sfx">SFX: ON</button>
      <button type="button" class="mtv-btn active" id="btn-riff">90s ROCK: ON</button>
      <button type="button" class="mtv-btn action-reset" id="btn-reset">RESET</button>
    </nav>
  </div>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#havoc-canvas');
if (!canvas) throw new Error('Missing canvas');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D context unavailable');

const damageEl = document.querySelector<HTMLElement>('#damage-val')!;
const chaosPctEl = document.querySelector<HTMLElement>('#chaos-pct')!;
const chaosFillEl = document.querySelector<HTMLElement>('#chaos-fill')!;
const comboEl = document.querySelector<HTMLElement>('#combo-pill')!;
const speechWrap = document.querySelector<HTMLElement>('#speech-wrap')!;
const speechText = document.querySelector<HTMLElement>('#speech-text')!;
const perchButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-perch]'));
const btnShred = document.querySelector<HTMLButtonElement>('#btn-shred')!;
const btnJoke = document.querySelector<HTMLButtonElement>('#btn-joke')!;
const btnSfx = document.querySelector<HTMLButtonElement>('#btn-sfx')!;
const btnRiff = document.querySelector<HTMLButtonElement>('#btn-riff')!;
const btnReset = document.querySelector<HTMLButtonElement>('#btn-reset')!;
const hintBanner = document.querySelector<HTMLElement>('.hint-banner');

function dismissHint(): void {
  if (hintBanner && !hintBanner.classList.contains('faded')) {
    hintBanner.classList.add('faded');
  }
}

const scene = new GameScene();
const renderer = new CartoonRenderer();
const audio = new AudioEngine();
const jokes = new JokeManager();

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let speechTimeout: number | null = null;
let lastInteractionAt = performance.now();
let announced50 = false;
let announced100 = false;

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas!.width = Math.floor(viewW * dpr);
  canvas!.height = Math.floor(viewH * dpr);
  ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function showJoke(category: JokeCategory, force = false): void {
  if (!force && !speechWrap.classList.contains('hidden') && Math.random() < 0.35) {
    return;
  }
  speechText.textContent = jokes.pick(category);
  speechWrap.classList.remove('hidden');
  if (speechTimeout !== null) window.clearTimeout(speechTimeout);
  speechTimeout = window.setTimeout(() => {
    speechWrap.classList.add('hidden');
  }, 5200);
}

function syncHud(): void {
  damageEl.textContent = `$${scene.damageDollars.toLocaleString()}`;
  chaosPctEl.textContent = `${scene.chaosPercent}%`;
  chaosFillEl.style.width = `${scene.chaosPercent}%`;

  if (scene.combo >= 2) {
    comboEl.textContent = `COMBO x${scene.combo}!`;
    comboEl.classList.add('active');
  } else {
    comboEl.classList.remove('active');
  }

  for (const btn of perchButtons) {
    btn.classList.toggle('active', btn.dataset.perch === scene.perch);
  }

  if (scene.chaosPercent >= 50 && !announced50) {
    announced50 = true;
    showJoke('chaos', true);
    audio.playMeow(true);
  }
  if (scene.chaosPercent >= 100 && !announced100) {
    announced100 = true;
    showJoke('chaos', true);
    audio.playMeow(true);
  }
}

function jumpToPerch(target: PerchId): void {
  audio.unlock();
  dismissHint();
  if (!scene.jumpTo(target)) return;
  lastInteractionAt = performance.now();
  audio.playBoing();
  window.setTimeout(() => audio.playThud(), 240);
  syncHud();
  showJoke(target === 'floor' ? 'floor' : Math.random() < 0.45 ? 'jump' : target, true);
}

function performSwipe(nx: number, ny: number, doublePaw: boolean): void {
  audio.unlock();
  dismissHint();
  lastInteractionAt = performance.now();

  // From floor, clicking directly on Tree / Window / Furniture makes the cat pounce there!
  if (scene.perch === 'floor' && !doublePaw) {
    const floorItem = scene.findHitItem(nx, ny, 0.03);
    if (!floorItem) {
      const spot = scene.findFloorHotspot(nx, ny);
      if (spot) {
        jumpToPerch(spot.target);
        return;
      }
    }
  }

  const feedback = scene.triggerSwipe(nx, ny, doublePaw);
  switch (feedback.sound) {
    case 'shatter':
      audio.playShatter();
      break;
    case 'zap':
      audio.playZap();
      break;
    case 'thud':
      audio.playThud();
      break;
    case 'shred':
      audio.playShred();
      break;
    case 'splash':
      audio.playSplash();
      break;
    default:
      audio.playSwipe();
      break;
  }

  if (feedback.jokeCategory) {
    showJoke(feedback.jokeCategory, feedback.damageAdded > 0);
  }
  syncHud();
}

function normCoords(clientX: number, clientY: number): [number, number] {
  const rect = canvas!.getBoundingClientRect();
  const nx = Math.max(0.02, Math.min(0.98, (clientX - rect.left) / Math.max(1, rect.width)));
  const ny = Math.max(0.02, Math.min(0.96, (clientY - rect.top) / Math.max(1, rect.height)));
  return [nx, ny];
}

canvas.addEventListener('pointermove', (e) => {
  const [nx, ny] = normCoords(e.clientX, e.clientY);
  scene.pointerX = nx;
  scene.pointerY = ny;
});

canvas.addEventListener('pointerdown', (e) => {
  const [nx, ny] = normCoords(e.clientX, e.clientY);
  const doublePaw = e.button === 2;
  performSwipe(nx, ny, doublePaw);
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

for (const btn of perchButtons) {
  btn.addEventListener('click', () => {
    const p = btn.dataset.perch as PerchId | undefined;
    if (p) jumpToPerch(p);
  });
}

btnShred.addEventListener('click', () => {
  performSwipe(scene.pointerX, Math.min(0.75, scene.pointerY), true);
});

btnJoke.addEventListener('click', () => {
  audio.unlock();
  audio.playMeow(true);
  showJoke(scene.perch, true);
});

btnSfx.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.sfxEnabled;
  audio.setSfxEnabled(next);
  btnSfx.textContent = next ? 'SFX: ON' : 'SFX: OFF';
});

btnRiff.addEventListener('click', () => {
  const on = audio.toggleMusic();
  btnRiff.textContent = on ? '90s ROCK: ON' : '90s ROCK: OFF';
  btnRiff.classList.toggle('active', on);
});

btnReset.addEventListener('click', () => {
  audio.unlock();
  scene.reset();
  announced50 = false;
  announced100 = false;
  audio.playMeow(false);
  syncHud();
  showJoke('floor', true);
});

window.addEventListener('keydown', (e) => {
  if (e.key === '0') jumpToPerch('floor');
  else if (e.key === '1') jumpToPerch('tree');
  else if (e.key === '2') jumpToPerch('window');
  else if (e.key === '3') jumpToPerch('furniture');
  else if (e.key === ' ') {
    e.preventDefault();
    performSwipe(scene.pointerX, Math.min(0.78, scene.pointerY), true);
  } else if (e.key.toLowerCase() === 'j') {
    audio.unlock();
    audio.playMeow(true);
    showJoke(scene.perch, true);
  } else if (e.key.toLowerCase() === 'r') {
    btnReset.click();
  }
});

// Initial cheeky opener
showJoke('floor', true);
syncHud();

let lastTs = performance.now();
function frame(ts: number): void {
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;

  scene.update(dt);
  renderer.render(ctx!, scene, viewW, viewH);

  // Sync combo fade if timer expired
  if (scene.combo === 0 && comboEl.classList.contains('active')) {
    comboEl.classList.remove('active');
  }

  // Idle inappropriate cat quip every ~8s of inactivity
  if (ts - lastInteractionAt > 8000) {
    lastInteractionAt = ts;
    showJoke('idle', true);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
