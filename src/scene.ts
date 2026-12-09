import type { JokeCategory } from './jokes';

export type PerchId = 'floor' | 'tree' | 'window' | 'furniture';

export type ItemKind =
  | 'bauble'
  | 'tinsel'
  | 'topper'
  | 'lights'
  | 'wreath'
  | 'curtain'
  | 'snowglobe'
  | 'nutcracker'
  | 'eggnog'
  | 'reindeer'
  | 'santa'
  | 'gingerbread'
  | 'candle'
  | 'stocking'
  | 'present';

export interface DecorationItem {
  id: string;
  perch: PerchId;
  kind: ItemKind;
  label: string;
  x: number; // 0..1 normalized
  y: number;
  w: number;
  h: number;
  color: string;
  accent: string;
  value: number; // property damage $
  hp: number;
  maxHp: number;
  broken: boolean;
  falling: boolean;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  wobble: number;
  wobbleVel: number;
  teeter: number; // 0 = stable, 1 = teetering on edge
  jokeCategory: JokeCategory;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  angVel: number;
  life: number;
  maxLife: number;
  shape: 'shard' | 'needle' | 'spark' | 'drop' | 'ribbon' | 'puff';
}

export interface ComicBurst {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  angle: number;
}

export interface PawSmudge {
  x: number;
  y: number;
  angle: number;
  alpha: number;
}

export interface CurtainRip {
  x: number;
  y: number;
  len: number;
  angle: number;
}

export interface PawState {
  side: 'left' | 'right';
  // Current tip position in normalized screen space
  x: number;
  y: number;
  restX: number;
  restY: number;
  targetX: number;
  targetY: number;
  swipeTimer: number; // > 0 when actively lunging
  swipeDuration: number;
  clawsOut: number; // 0..1
  scale: number;
  trail: Array<{ x: number; y: number }>;
}

export interface HitFeedback {
  sound: 'swipe' | 'shatter' | 'zap' | 'thud' | 'shred' | 'splash';
  burstText: string;
  burstColor: string;
  jokeCategory?: JokeCategory;
  damageAdded: number;
}

export interface JumpHotspot {
  target: PerchId;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FLOOR_HOTSPOTS: JumpHotspot[] = [
  { target: 'tree', label: 'JUMP ON TREE', x: 0.21, y: 0.44, w: 0.30, h: 0.62 },
  { target: 'window', label: 'JUMP ON WINDOW', x: 0.51, y: 0.35, w: 0.26, h: 0.46 },
  { target: 'furniture', label: 'JUMP ON FURNITURE', x: 0.81, y: 0.48, w: 0.28, h: 0.50 },
];

export class GameScene {
  public perch: PerchId = 'floor';
  public jumpProgress = 1; // 1 = landed, < 1 = mid-leap
  public jumpFrom: PerchId = 'floor';
  public items: DecorationItem[] = [];
  public particles: Particle[] = [];
  public bursts: ComicBurst[] = [];
  public smudges: PawSmudge[] = [];
  public curtainRips: CurtainRip[] = [];

  public pointerX = 0.5;
  public pointerY = 0.5;
  public leftPaw: PawState;
  public rightPaw: PawState;
  private nextPaw: 'left' | 'right' = 'right';

  public shake = 0;
  public flash = 0;
  public electricFlicker = 0;
  public treeAngle = 0;
  public treeVel = 0;
  public treeToppled = false;
  public windowWireSag = 0;
  public windowWireVel = 0;
  public eggnogSpilled = false;
  public shredHoldTimer = 0;
  public isShredding = false;

  public damageDollars = 0;
  public combo = 0;
  public comboTimer = 0;
  public itemsWrecked = 0;
  public totalItems = 0;
  public chaosPercent = 0;
  public time = 0;

  constructor() {
    this.leftPaw = this.makePaw('left');
    this.rightPaw = this.makePaw('right');
    this.reset();
  }

  private makePaw(side: 'left' | 'right'): PawState {
    const restX = side === 'left' ? 0.16 : 0.84;
    return {
      side,
      x: restX,
      y: 0.83,
      restX,
      restY: 0.83,
      targetX: restX,
      targetY: 0.83,
      swipeTimer: 0,
      swipeDuration: 0.24,
      clawsOut: 0.2,
      scale: 1,
      trail: [],
    };
  }

  public reset(): void {
    this.perch = 'floor';
    this.jumpProgress = 1;
    this.jumpFrom = 'floor';
    this.particles = [];
    this.bursts = [];
    this.smudges = [];
    this.curtainRips = [];
    this.shake = 0;
    this.flash = 0;
    this.electricFlicker = 0;
    this.treeAngle = 0;
    this.treeVel = 0;
    this.treeToppled = false;
    this.windowWireSag = 0;
    this.windowWireVel = 0;
    this.eggnogSpilled = false;
    this.damageDollars = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.itemsWrecked = 0;
    this.chaosPercent = 0;
    this.items = this.buildItems();
    this.totalItems = this.items.length;
  }

  private buildItems(): DecorationItem[] {
    const list: DecorationItem[] = [];
    const add = (item: Omit<DecorationItem, 'broken' | 'falling' | 'vx' | 'vy' | 'angle' | 'angVel' | 'wobble' | 'wobbleVel' | 'teeter'>) => {
      list.push({
        ...item,
        broken: false,
        falling: false,
        vx: 0,
        vy: 0,
        angle: 0,
        angVel: 0,
        wobble: 0,
        wobbleVel: 0,
        teeter: 0,
      });
    };

    // FLOOR ITEMS (low presents & stray bauble positioned clear of center HUD)
    add({
      id: 'floor-present-1',
      perch: 'floor',
      kind: 'present',
      label: 'Suspicious Box',
      x: 0.11,
      y: 0.74,
      w: 0.11,
      h: 0.12,
      color: '#ff2a85',
      accent: '#b8ff2a',
      value: 85,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'present',
    });
    add({
      id: 'floor-present-2',
      perch: 'floor',
      kind: 'present',
      label: 'Expensive Sweater Box',
      x: 0.26,
      y: 0.77,
      w: 0.11,
      h: 0.11,
      color: '#2af5ff',
      accent: '#ffcf24',
      value: 140,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'present',
    });
    add({
      id: 'floor-present-3',
      perch: 'floor',
      kind: 'present',
      label: 'Fruitcake Tin',
      x: 0.82,
      y: 0.76,
      w: 0.10,
      h: 0.10,
      color: '#ffcf24',
      accent: '#ff3333',
      value: 45,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'present',
    });
    add({
      id: 'floor-bauble',
      perch: 'floor',
      kind: 'bauble',
      label: 'Stray Glass Ball',
      x: 0.69,
      y: 0.74,
      w: 0.06,
      h: 0.08,
      color: '#b8ff2a',
      accent: '#ff2a85',
      value: 35,
      hp: 1,
      maxHp: 1,
      jokeCategory: 'bauble',
    });

    // CHRISTMAS TREE PERCH
    add({
      id: 'tree-topper',
      perch: 'tree',
      kind: 'topper',
      label: 'Smug Tree Angel',
      x: 0.50,
      y: 0.15,
      w: 0.14,
      h: 0.16,
      color: '#ffcf24',
      accent: '#fff6d6',
      value: 280,
      hp: 3,
      maxHp: 3,
      jokeCategory: 'topper',
    });

    const baubleSpecs: Array<[number, number, string, string, number]> = [
      [0.41, 0.31, '#ff2a85', '#ffcf24', 55],
      [0.59, 0.34, '#2af5ff', '#fff6d6', 65],
      [0.33, 0.47, '#b8ff2a', '#ff2a85', 75],
      [0.51, 0.45, '#ff3333', '#ffcf24', 120],
      [0.67, 0.49, '#ffcf24', '#2af5ff', 90],
      [0.27, 0.63, '#ff2a85', '#2af5ff', 80],
      [0.46, 0.62, '#2af5ff', '#b8ff2a', 110],
      [0.69, 0.65, '#ff3333', '#fff6d6', 95],
    ];
    baubleSpecs.forEach(([bx, by, col, acc, val], idx) => {
      add({
        id: `tree-bauble-${idx}`,
        perch: 'tree',
        kind: 'bauble',
        label: 'Heirloom Bauble',
        x: bx,
        y: by,
        w: 0.08,
        h: 0.10,
        color: col,
        accent: acc,
        value: val,
        hp: 1,
        maxHp: 1,
        jokeCategory: 'bauble',
      });
    });

    const tinselSpecs: Array<[number, number, string]> = [
      [0.50, 0.38, '#2af5ff'],
      [0.48, 0.54, '#ff2a85'],
      [0.52, 0.70, '#b8ff2a'],
    ];
    tinselSpecs.forEach(([tx, ty, col], idx) => {
      add({
        id: `tree-tinsel-${idx}`,
        perch: 'tree',
        kind: 'tinsel',
        label: 'Sparkly Tinsel',
        x: tx,
        y: ty,
        w: 0.34 + idx * 0.08,
        h: 0.07,
        color: col,
        accent: '#fff6d6',
        value: 40,
        hp: 2,
        maxHp: 2,
        jokeCategory: 'tinsel',
      });
    });

    add({
      id: 'tree-lights-1',
      perch: 'tree',
      kind: 'lights',
      label: 'Tree Fairy Lights',
      x: 0.38,
      y: 0.55,
      w: 0.11,
      h: 0.09,
      color: '#ffcf24',
      accent: '#ff2a85',
      value: 115,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'lights',
    });
    add({
      id: 'tree-lights-2',
      perch: 'tree',
      kind: 'lights',
      label: 'Tree Fairy Lights',
      x: 0.60,
      y: 0.57,
      w: 0.11,
      h: 0.09,
      color: '#b8ff2a',
      accent: '#2af5ff',
      value: 115,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'lights',
    });

    // DECORATED WINDOW PERCH
    const bulbColors = ['#ff2a85', '#b8ff2a', '#2af5ff', '#ffcf24', '#ff3333', '#b8ff2a', '#ff2a85'];
    bulbColors.forEach((col, i) => {
      const t = i / (bulbColors.length - 1);
      const bx = 0.22 + t * 0.56;
      const sag = Math.sin(t * Math.PI) * 0.08;
      add({
        id: `win-bulb-${i}`,
        perch: 'window',
        kind: 'lights',
        label: 'Window String Bulb',
        x: bx,
        y: 0.19 + sag,
        w: 0.06,
        h: 0.09,
        color: col,
        accent: '#fff6d6',
        value: 45,
        hp: 1,
        maxHp: 1,
        jokeCategory: 'lights',
      });
    });

    add({
      id: 'win-wreath',
      perch: 'window',
      kind: 'wreath',
      label: 'Tacky Window Wreath',
      x: 0.50,
      y: 0.42,
      w: 0.20,
      h: 0.24,
      color: '#2ee65a',
      accent: '#ff2a85',
      value: 130,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'window',
    });

    add({
      id: 'win-star-left',
      perch: 'window',
      kind: 'bauble',
      label: 'Hanging Foil Star',
      x: 0.31,
      y: 0.39,
      w: 0.09,
      h: 0.11,
      color: '#ffcf24',
      accent: '#ff2a85',
      value: 75,
      hp: 1,
      maxHp: 1,
      jokeCategory: 'window',
    });
    add({
      id: 'win-star-right',
      perch: 'window',
      kind: 'bauble',
      label: 'Hanging Icicle Ornament',
      x: 0.69,
      y: 0.37,
      w: 0.09,
      h: 0.12,
      color: '#2af5ff',
      accent: '#fff6d6',
      value: 75,
      hp: 1,
      maxHp: 1,
      jokeCategory: 'window',
    });

    add({
      id: 'win-curtain-left',
      perch: 'window',
      kind: 'curtain',
      label: 'Velvet Curtain',
      x: 0.10,
      y: 0.46,
      w: 0.14,
      h: 0.64,
      color: '#9b1fe8',
      accent: '#ff2a85',
      value: 180,
      hp: 3,
      maxHp: 3,
      jokeCategory: 'curtain',
    });
    add({
      id: 'win-curtain-right',
      perch: 'window',
      kind: 'curtain',
      label: 'Velvet Curtain',
      x: 0.90,
      y: 0.46,
      w: 0.14,
      h: 0.64,
      color: '#9b1fe8',
      accent: '#ff2a85',
      value: 180,
      hp: 3,
      maxHp: 3,
      jokeCategory: 'curtain',
    });

    add({
      id: 'win-sill-globe',
      perch: 'window',
      kind: 'snowglobe',
      label: 'Sill Snow Globe',
      x: 0.34,
      y: 0.69,
      w: 0.09,
      h: 0.13,
      color: '#2af5ff',
      accent: '#ff3333',
      value: 95,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'snowglobe',
    });
    add({
      id: 'win-sill-candle',
      perch: 'window',
      kind: 'candle',
      label: 'Electric Window Candle',
      x: 0.66,
      y: 0.68,
      w: 0.08,
      h: 0.15,
      color: '#fff6d6',
      accent: '#ffcf24',
      value: 60,
      hp: 1,
      maxHp: 1,
      jokeCategory: 'lights',
    });

    // FURNITURE / MANTEL & SIDEBOARD PERCH
    add({
      id: 'furn-snowglobe',
      perch: 'furniture',
      kind: 'snowglobe',
      label: 'Collector Snow Globe',
      x: 0.19,
      y: 0.49,
      w: 0.11,
      h: 0.16,
      color: '#2af5ff',
      accent: '#ff2a85',
      value: 175,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'snowglobe',
    });
    add({
      id: 'furn-nutcracker',
      perch: 'furniture',
      kind: 'nutcracker',
      label: 'Creepy Nutcracker',
      x: 0.34,
      y: 0.45,
      w: 0.10,
      h: 0.24,
      color: '#ff3333',
      accent: '#ffcf24',
      value: 210,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'nutcracker',
    });
    add({
      id: 'furn-eggnog',
      perch: 'furniture',
      kind: 'eggnog',
      label: 'Spiked Eggnog Bowl',
      x: 0.50,
      y: 0.50,
      w: 0.14,
      h: 0.15,
      color: '#ffcf24',
      accent: '#b8ff2a',
      value: 135,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'eggnog',
    });
    add({
      id: 'furn-gingerbread',
      perch: 'furniture',
      kind: 'gingerbread',
      label: 'Gingerbread Mansion',
      x: 0.67,
      y: 0.48,
      w: 0.14,
      h: 0.18,
      color: '#d97b29',
      accent: '#fff6d6',
      value: 160,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'furniture',
    });
    add({
      id: 'furn-santa',
      perch: 'furniture',
      kind: 'santa',
      label: 'Porcelain Santa',
      x: 0.83,
      y: 0.46,
      w: 0.10,
      h: 0.21,
      color: '#ff3333',
      accent: '#fff6d6',
      value: 240,
      hp: 2,
      maxHp: 2,
      jokeCategory: 'furniture',
    });
    add({
      id: 'furn-candle',
      perch: 'furniture',
      kind: 'candle',
      label: 'Scented Pine Candle',
      x: 0.75,
      y: 0.36,
      w: 0.07,
      h: 0.14,
      color: '#b8ff2a',
      accent: '#ffcf24',
      value: 55,
      hp: 1,
      maxHp: 1,
      jokeCategory: 'furniture',
    });

    const stockingCols = ['#ff2a85', '#2af5ff', '#b8ff2a'];
    stockingCols.forEach((col, i) => {
      add({
        id: `furn-stocking-${i}`,
        perch: 'furniture',
        kind: 'stocking',
        label: 'Stuffed Stocking',
        x: 0.25 + i * 0.25,
        y: 0.72,
        w: 0.10,
        h: 0.17,
        color: col,
        accent: '#fff6d6',
        value: 70,
        hp: 1,
        maxHp: 1,
        jokeCategory: 'present',
      });
    });

    return list;
  }

  public jumpTo(target: PerchId): boolean {
    if (this.perch === target) return false;
    this.jumpFrom = this.perch;
    this.perch = target;
    this.jumpProgress = 0;
    this.shake = 0.45;
    if (target === 'tree') {
      this.treeVel += (Math.random() > 0.5 ? 1 : -1) * 0.35;
    } else if (target === 'window') {
      this.windowWireVel += 0.25;
    }
    return true;
  }

  public getPerchItems(): DecorationItem[] {
    return this.items.filter((it) => it.perch === this.perch && !it.broken);
  }

  public findHitItem(nx: number, ny: number, radius = 0.06): DecorationItem | null {
    const candidates = this.getPerchItems().filter((it) => !it.falling);
    // Reverse order so top-drawn items get priority
    for (let i = candidates.length - 1; i >= 0; i--) {
      const it = candidates[i];
      if (!it) continue;
      const halfW = it.w * 0.55 + radius;
      const halfH = it.h * 0.55 + radius;
      if (Math.abs(nx - it.x) <= halfW && Math.abs(ny - it.y) <= halfH) {
        return it;
      }
    }
    return null;
  }

  public findFloorHotspot(nx: number, ny: number): JumpHotspot | null {
    if (this.perch !== 'floor') return null;
    for (const spot of FLOOR_HOTSPOTS) {
      if (Math.abs(nx - spot.x) <= spot.w * 0.5 && Math.abs(ny - spot.y) <= spot.h * 0.5) {
        return spot;
      }
    }
    return null;
  }

  public triggerSwipe(nx: number, ny: number, doublePaw = false): HitFeedback {
    this.pointerX = nx;
    this.pointerY = ny;

    if (doublePaw) {
      this.launchPaw(this.leftPaw, Math.max(0.08, nx - 0.07), ny, 0.22);
      this.launchPaw(this.rightPaw, Math.min(0.92, nx + 0.07), ny, 0.22);
    } else {
      const paw = nx < 0.44 ? this.leftPaw : nx > 0.56 ? this.rightPaw : this.nextPaw === 'left' ? this.leftPaw : this.rightPaw;
      this.nextPaw = paw.side === 'left' ? 'right' : 'left';
      this.launchPaw(paw, nx, ny, 0.23);
    }

    const hitRadius = doublePaw ? 0.10 : 0.05;
    const hitItem = this.findHitItem(nx, ny, hitRadius);

    if (!hitItem) {
      // Missed an item — still interact with the environment!
      if (this.perch === 'tree') {
        this.treeVel += (nx - 0.5) * 0.45;
        this.spawnBurst(nx, ny, 'RUSTLE!', '#b8ff2a');
        this.spawnParticles(nx, ny, 8, '#2ee65a', 'needle');
        return { sound: 'swipe', burstText: 'RUSTLE!', burstColor: '#b8ff2a', damageAdded: 0 };
      }
      if (this.perch === 'window' && nx > 0.18 && nx < 0.82 && ny > 0.14 && ny < 0.66) {
        this.smudges.push({ x: nx, y: ny, angle: (Math.random() - 0.5) * 0.5, alpha: 0.78 });
        if (this.smudges.length > 24) this.smudges.shift();
        this.spawnBurst(nx, ny, 'SMUDGE!', '#2af5ff');
        return { sound: 'thud', burstText: 'SMUDGE!', burstColor: '#2af5ff', damageAdded: 0 };
      }
      if (this.perch === 'furniture') {
        this.shake = Math.max(this.shake, 0.18);
        this.spawnBurst(nx, ny, 'CLACK!', '#ffcf24');
        return { sound: 'thud', burstText: 'CLACK!', burstColor: '#ffcf24', damageAdded: 0 };
      }
      this.spawnBurst(nx, ny, 'SWIPE!', '#ff2a85');
      return { sound: 'swipe', burstText: 'SWIPE!', burstColor: '#ff2a85', damageAdded: 0 };
    }

    // Hit an interactive decoration!
    const dmg = doublePaw ? 2 : 1;
    hitItem.hp -= dmg;
    hitItem.wobbleVel += (nx < hitItem.x ? 1 : -1) * (doublePaw ? 18 : 11);

    if (this.perch === 'tree') {
      this.treeVel += (nx - 0.5) * 0.55;
    }

    if (hitItem.kind === 'curtain') {
      this.curtainRips.push({
        x: hitItem.x + (Math.random() - 0.5) * 0.05,
        y: ny,
        len: 0.09 + Math.random() * 0.08,
        angle: (Math.random() - 0.5) * 0.35,
      });
    }

    // If still has HP left, teeter / crack / spark without falling yet
    if (hitItem.hp > 0) {
      hitItem.teeter = Math.min(1, hitItem.teeter + 0.55);
      this.shake = Math.max(this.shake, 0.25);

      if (hitItem.kind === 'lights') {
        this.electricFlicker = 0.45;
        this.windowWireVel += 0.4;
        this.spawnParticles(hitItem.x, hitItem.y, 12, '#ffcf24', 'spark');
        this.spawnBurst(hitItem.x, hitItem.y, 'ZAP!', '#ffcf24');
        return {
          sound: 'zap',
          burstText: 'ZAP!',
          burstColor: '#ffcf24',
          jokeCategory: hitItem.jokeCategory,
          damageAdded: 0,
        };
      }

      if (hitItem.kind === 'tinsel' || hitItem.kind === 'curtain' || hitItem.kind === 'present') {
        this.spawnParticles(hitItem.x, hitItem.y, 10, hitItem.color, 'ribbon');
        this.spawnBurst(hitItem.x, hitItem.y, 'SHRED!', hitItem.color);
        return {
          sound: 'shred',
          burstText: 'SHRED!',
          burstColor: hitItem.color,
          jokeCategory: hitItem.jokeCategory,
          damageAdded: 0,
        };
      }

      this.spawnBurst(hitItem.x, hitItem.y, 'BAP!', '#ffcf24');
      return {
        sound: 'thud',
        burstText: 'BAP!',
        burstColor: '#ffcf24',
        jokeCategory: hitItem.jokeCategory,
        damageAdded: 0,
      };
    }

    // Destroyed / knocked off!
    this.combo += 1;
    this.comboTimer = 3.2;
    this.itemsWrecked += 1;
    const multiplier = Math.min(5, 1 + Math.floor((this.combo - 1) / 2));
    const gained = hitItem.value * multiplier;
    this.damageDollars += gained;
    this.chaosPercent = Math.min(100, Math.round((this.itemsWrecked / this.totalItems) * 100));
    this.shake = Math.max(this.shake, 0.55);

    if (hitItem.kind === 'lights') {
      hitItem.broken = true;
      this.electricFlicker = 0.85;
      this.flash = 0.6;
      this.windowWireSag = Math.min(0.18, this.windowWireSag + 0.035);
      this.windowWireVel += 0.6;
      this.spawnParticles(hitItem.x, hitItem.y, 18, hitItem.color, 'spark');
      this.spawnBurst(hitItem.x, hitItem.y, 'BZZZT!', '#ffcf24');
      return {
        sound: 'zap',
        burstText: 'BZZZT!',
        burstColor: '#ffcf24',
        jokeCategory: hitItem.jokeCategory,
        damageAdded: gained,
      };
    }

    if (hitItem.kind === 'curtain' || hitItem.kind === 'tinsel' || hitItem.kind === 'present') {
      hitItem.broken = true;
      this.spawnParticles(hitItem.x, hitItem.y, 20, hitItem.color, 'ribbon');
      this.spawnParticles(hitItem.x, hitItem.y, 10, hitItem.accent, 'ribbon');
      this.spawnBurst(hitItem.x, hitItem.y, 'RIPPED!', '#ff2a85');
      return {
        sound: 'shred',
        burstText: 'RIPPED!',
        burstColor: '#ff2a85',
        jokeCategory: hitItem.jokeCategory,
        damageAdded: gained,
      };
    }

    if (hitItem.kind === 'eggnog') {
      hitItem.falling = true;
      hitItem.vx = (hitItem.x - nx) * 0.55 + (Math.random() - 0.5) * 0.25;
      hitItem.vy = -0.22;
      hitItem.angVel = 6;
      this.eggnogSpilled = true;
      this.spawnParticles(hitItem.x, hitItem.y, 24, '#ffcf24', 'drop');
      this.spawnBurst(hitItem.x, hitItem.y, 'SPLASH!', '#b8ff2a');
      return {
        sound: 'splash',
        burstText: 'SPLASH!',
        burstColor: '#b8ff2a',
        jokeCategory: hitItem.jokeCategory,
        damageAdded: gained,
      };
    }

    // Launch item tumbling off screen!
    hitItem.falling = true;
    hitItem.vx = (hitItem.x - nx) * 0.8 + (Math.random() - 0.5) * 0.45;
    hitItem.vy = -0.35 - Math.random() * 0.2;
    hitItem.angVel = (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 6);

    if (hitItem.kind === 'topper') {
      this.treeToppled = true;
      this.treeVel += 1.4;
      this.spawnBurst(hitItem.x, hitItem.y, 'TIMBER!!', '#ff3333');
      this.spawnParticles(hitItem.x, hitItem.y, 24, '#ffcf24', 'shard');
      return {
        sound: 'shatter',
        burstText: 'TIMBER!!',
        burstColor: '#ff3333',
        jokeCategory: hitItem.jokeCategory,
        damageAdded: gained,
      };
    }

    const isGlass = hitItem.kind === 'bauble' || hitItem.kind === 'snowglobe' || hitItem.kind === 'reindeer' || hitItem.kind === 'santa';
    const word = isGlass ? 'SMASH!' : 'CRASH!';
    const burstColor = isGlass ? '#2af5ff' : '#ff2a85';
    this.spawnParticles(hitItem.x, hitItem.y, 18, hitItem.color, 'shard');
    this.spawnBurst(hitItem.x, hitItem.y, word, burstColor);
    return {
      sound: isGlass ? 'shatter' : 'thud',
      burstText: word,
      burstColor,
      jokeCategory: hitItem.jokeCategory,
      damageAdded: gained,
    };
  }

  private launchPaw(paw: PawState, tx: number, ty: number, duration: number): void {
    paw.targetX = tx;
    paw.targetY = ty;
    paw.swipeTimer = duration;
    paw.swipeDuration = duration;
    paw.clawsOut = 1;
    paw.trail = [];
  }

  public spawnBurst(x: number, y: number, text: string, color: string): void {
    this.bursts.push({
      x,
      y,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
      scale: 0.4,
      angle: (Math.random() - 0.5) * 0.35,
    });
  }

  public spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: Particle['shape'],
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.65;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.28,
        size: 4 + Math.random() * 7,
        color,
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 14,
        life: 0.7 + Math.random() * 0.6,
        maxLife: 1.3,
        shape,
      });
    }
  }

  public update(dt: number): void {
    const clampedDt = Math.min(0.05, dt);
    this.time += clampedDt;

    if (this.jumpProgress < 1) {
      this.jumpProgress = Math.min(1, this.jumpProgress + clampedDt / 0.42);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.shake = Math.max(0, this.shake - clampedDt * 1.8);
    this.flash = Math.max(0, this.flash - clampedDt * 2.5);
    this.electricFlicker = Math.max(0, this.electricFlicker - clampedDt * 1.6);

    // Tree spring sway
    const treeRest = this.treeToppled ? 0.12 : 0;
    const treeAccel = (treeRest - this.treeAngle) * 18 - this.treeVel * 3.2;
    this.treeVel += treeAccel * clampedDt;
    this.treeAngle += this.treeVel * clampedDt;

    // Window wire spring sag
    const wireAccel = -this.windowWireSag * 0.5 - this.windowWireVel * 2.4;
    this.windowWireVel += wireAccel * clampedDt;
    this.windowWireSag = Math.max(0, Math.min(0.24, this.windowWireSag + this.windowWireVel * clampedDt));

    // Update items
    for (const item of this.items) {
      if (item.broken) continue;
      if (item.falling) {
        item.vy += 1.9 * clampedDt;
        item.x += item.vx * clampedDt;
        item.y += item.vy * clampedDt;
        item.angle += item.angVel * clampedDt;
        if (item.y > 1.06) {
          item.broken = true;
          this.spawnParticles(Math.max(0.1, Math.min(0.9, item.x)), 0.96, 14, item.color, 'shard');
        }
      } else {
        const wAcc = -item.wobble * 34 - item.wobbleVel * 4.5;
        item.wobbleVel += wAcc * clampedDt;
        item.wobble += item.wobbleVel * clampedDt;
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.life -= clampedDt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 1.3 * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.angle += p.angVel * clampedDt;
    }

    // Update comic bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (!b) continue;
      b.life -= clampedDt;
      if (b.life <= 0) {
        this.bursts.splice(i, 1);
        continue;
      }
      const p = 1 - b.life / b.maxLife;
      b.scale = p < 0.2 ? 0.5 + (p / 0.2) * 0.7 : 1.2 - (p - 0.2) * 0.2;
    }

    // Update paws
    this.updatePaw(this.leftPaw, clampedDt);
    this.updatePaw(this.rightPaw, clampedDt);
  }

  private updatePaw(paw: PawState, dt: number): void {
    const idleOffsetX = (this.pointerX - 0.5) * 0.08;
    const idleOffsetY = (this.pointerY - 0.5) * 0.04 + Math.sin(this.time * 3.1 + (paw.side === 'left' ? 0 : 1.8)) * 0.012;
    const restX = paw.restX + idleOffsetX;
    const restY = paw.restY + idleOffsetY;

    if (this.jumpProgress < 1) {
      // Both paws reach up symmetrically during a pounce!
      const arc = Math.sin(this.jumpProgress * Math.PI);
      const leapX = paw.side === 'left' ? 0.36 : 0.64;
      const leapY = 0.62 - arc * 0.18;
      paw.x += (leapX - paw.x) * Math.min(1, dt * 18);
      paw.y += (leapY - paw.y) * Math.min(1, dt * 18);
      paw.clawsOut = 1;
      paw.scale = 1.15;
      return;
    }

    if (paw.swipeTimer > 0) {
      paw.swipeTimer = Math.max(0, paw.swipeTimer - dt);
      const t = 1 - paw.swipeTimer / paw.swipeDuration;
      // Fast snap out (0..0.42), brief impact hold, spring back
      const curve = t < 0.42 ? t / 0.42 : t < 0.58 ? 1 : 1 - (t - 0.58) / 0.42;
      const eased = Math.sin(curve * Math.PI * 0.5);
      paw.x = restX + (paw.targetX - restX) * eased;
      paw.y = restY + (paw.targetY - restY) * eased;
      paw.clawsOut = eased;
      paw.scale = 1 - eased * 0.14;
      paw.trail.push({ x: paw.x, y: paw.y });
      if (paw.trail.length > 6) paw.trail.shift();
    } else {
      paw.x += (restX - paw.x) * Math.min(1, dt * 14);
      paw.y += (restY - paw.y) * Math.min(1, dt * 14);
      paw.clawsOut += (0.12 - paw.clawsOut) * Math.min(1, dt * 10);
      paw.scale += (1 - paw.scale) * Math.min(1, dt * 10);
      if (paw.trail.length > 0) paw.trail.shift();
    }
  }
}
