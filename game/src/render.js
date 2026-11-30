// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Every
// sprite is drawn in code: a flapping moth, glowing pollen, winged shadow bats. Text that holds
// a number is rebuilt only when the number changes, so a frame allocates nothing.
import { BAT, COMBO, FIELD, FONT, LIVES, MOTH, ORB, PALETTE } from './config.js';
import { KIND_GOLDEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 140, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 10;
/** A few dark flowers along the bottom edge, placed once and never moving. */
const FLOWERS = [
  { x: 70, h: 46 }, { x: 150, h: 60 }, { x: 250, h: 40 }, { x: 380, h: 56 },
  { x: 520, h: 42 }, { x: 700, h: 58 }, { x: 830, h: 44 }, { x: 960, h: 62 },
  { x: 1090, h: 46 }, { x: 1200, h: 56 },
];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function cachedText(prefix) {
  let value = '';
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedText('COMBO ');
  const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '600') {
    if (!fonts.has(size + weight)) fonts.set(size + weight, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(size + weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glow(x, y, radius, color, alpha) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = alpha;
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawBackground(state) {
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The moon, high on the right, and the stars that twinkle with the world's own clock.
    glow(1120, 96, 120, 'rgba(255, 244, 200, 0.25)', 1);
    context.fillStyle = '#fff6cf';
    context.beginPath();
    context.arc(1120, 96, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f0df9e';
    context.beginPath();
    context.arc(1108, 88, 7, 0, Math.PI * 2);
    context.arc(1132, 106, 5, 0, Math.PI * 2);
    context.fill();
    for (const star of state.stars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(state.time * 1.7 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // A soft glow along the garden floor, and the flowers that grow there.
    const floor = context.createLinearGradient(0, FIELD.height - 110, 0, FIELD.height);
    floor.addColorStop(0, 'rgba(36, 26, 77, 0)');
    floor.addColorStop(1, PALETTE.groundGlow);
    context.fillStyle = floor;
    context.fillRect(0, FIELD.height - 110, FIELD.width, 110);
    context.strokeStyle = '#1d2447';
    context.lineWidth = 3;
    for (const flower of FLOWERS) {
      const top = FIELD.height - flower.h;
      context.beginPath();
      context.moveTo(flower.x, FIELD.height);
      context.lineTo(flower.x, top + 12);
      context.stroke();
      context.fillStyle = '#2c3a7d';
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = (petal / 5) * Math.PI * 2;
        context.beginPath();
        context.arc(flower.x + Math.cos(angle) * 7, top + Math.sin(angle) * 7, 6, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#ffd34d';
      context.beginPath();
      context.arc(flower.x, top, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawOrb(orb) {
    const pulse = 1 + 0.16 * Math.sin(orb.pulse);
    const radius = orb.radius * pulse;
    if (orb.kind === KIND_GOLDEN) {
      glow(orb.x, orb.y, radius * 3.4, PALETTE.goldenGlow, 0.5);
      context.strokeStyle = PALETTE.golden;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(orb.x, orb.y, radius + 7 + 2 * Math.sin(orb.pulse * 0.7), 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.golden;
    } else {
      glow(orb.x, orb.y, radius * 2.8, PALETTE.orbGlow, 0.4);
      context.fillStyle = PALETTE.orb;
    }
    context.beginPath();
    context.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.arc(orb.x - radius * 0.3, orb.y - radius * 0.3, radius * 0.32, 0, Math.PI * 2);
    context.fill();
  }

  function drawBat(bat) {
    const flap = Math.sin(bat.wingPhase);
    const wingSpread = 14 + flap * 9;
    context.fillStyle = PALETTE.batWing;
    context.save();
    context.translate(bat.x, bat.y);
    context.rotate(bat.angle);
    // Two wings, beating: ellipses that flatten as they sweep.
    context.beginPath();
    context.ellipse(-4, -wingSpread * 0.7, 20, 8 + flap * 4, -0.5, 0, Math.PI * 2);
    context.ellipse(-4, wingSpread * 0.7, 20, 8 + flap * 4, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.bat;
    context.beginPath();
    context.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2);
    context.fill();
    // Two small ears, and the red eyes that give the bat away in the dark.
    context.beginPath();
    context.moveTo(-12, -8);
    context.lineTo(-16, -18);
    context.lineTo(-7, -11);
    context.moveTo(12, -8);
    context.lineTo(16, -18);
    context.lineTo(7, -11);
    context.fill();
    context.fillStyle = PALETTE.batEye;
    context.beginPath();
    context.arc(7, -4, 2.6, 0, Math.PI * 2);
    context.arc(7, 4, 2.6, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawMoth(state) {
    const moth = state.moth;
    const flap = Math.sin(moth.wingPhase);
    const blink = moth.invulnerable > 0 && Math.floor(moth.invulnerable * 10) % 2 === 0;
    context.save();
    context.translate(moth.x, moth.y);
    glow(0, 0, 54, 'rgba(255, 201, 77, 0.35)', 1);
    if (!blink) {
      context.rotate(moth.angle + Math.PI / 2);
      // Wings: two big amber ellipses that fold as they beat, dark-edged.
      const wingHeight = 20 + flap * 9;
      context.fillStyle = PALETTE.mothWingDark;
      context.beginPath();
      context.ellipse(-13, -4, 15, wingHeight, -0.45, 0, Math.PI * 2);
      context.ellipse(13, -4, 15, wingHeight, 0.45, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.mothWing;
      context.beginPath();
      context.ellipse(-11, -4, 11, wingHeight - 4, -0.45, 0, Math.PI * 2);
      context.ellipse(11, -4, 11, wingHeight - 4, 0.45, 0, Math.PI * 2);
      context.fill();
      // Body and head, with two pale eyes and long antennae.
      context.fillStyle = PALETTE.mothBody;
      context.beginPath();
      context.ellipse(0, 0, 6.5, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(0, -14, 5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.mothBody;
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(-3, -18);
      context.quadraticCurveTo(-10, -28, -14, -26);
      context.moveTo(3, -18);
      context.quadraticCurveTo(10, -28, 14, -26);
      context.stroke();
      context.fillStyle = '#fff8e0';
      context.beginPath();
      context.arc(-2.4, -15, 1.5, 0, Math.PI * 2);
      context.arc(2.4, -15, 1.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    // The dash cooldown ring: full teal when the dash is ready, filling as it recharges.
    if (state.moth.dashCooldown > 0) {
      const ready = 1 - state.moth.dashCooldown / 1.1;
      context.strokeStyle = 'rgba(77, 227, 194, 0.7)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(moth.x, moth.y, MOTH.radius + 12, -Math.PI / 2, -Math.PI / 2 + ready * Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const floater of state.floaters) {
      if (!floater.active) continue;
      context.globalAlpha = Math.min(1, floater.life);
      // Keep the text on the field: a bonus earned at the edge must not print half off-screen.
      const x = Math.min(FIELD.width - 90, Math.max(90, floater.x));
      text(floater.text, x, floater.y, 20, floater.color, 'center', '700');
    }
    context.globalAlpha = 1;
  }

  function drawLifeIcon(x, y, alive) {
    context.save();
    context.translate(x, y);
    context.fillStyle = alive ? PALETTE.mothWing : '#2a3358';
    context.beginPath();
    context.ellipse(-6, -2, 7, 9, -0.5, 0, Math.PI * 2);
    context.ellipse(6, -2, 7, 9, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = alive ? PALETTE.mothBody : '#232a4a';
    context.beginPath();
    context.ellipse(0, 0, 3, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', '800');
    text(waveLabel(state.wave), FIELD.width / 2, 18, 30, PALETTE.text, 'center', '800');
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 14, 20, 20, PALETTE.muted, 'right', '700');
    for (let life = 0; life < LIVES; life += 1) {
      drawLifeIcon(firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2, 34, life < state.lives);
    }
    // The combo chain, with its remaining time as a draining bar.
    if (state.combo > 1) {
      const multiplier = (1 + Math.min(state.combo - 1, COMBO.maxCombo) * COMBO.step).toFixed(2).replace(/0$/, '');
      text(comboLabel(`x${multiplier}  ·  ${state.combo} CHAIN`), 24, 56, 20, PALETTE.accent, 'left', '700');
      context.fillStyle = '#232a4a';
      context.fillRect(24, 82, 150, 6);
      context.fillStyle = PALETTE.accent;
      context.fillRect(24, 82, 150 * Math.max(0, state.comboTimer / COMBO.window), 6);
    } else {
      text('CHAIN MORE POLLEN FOR x6', 24, 56, 16, PALETTE.muted, 'left', '600');
    }
    // The wave's quota: how much pollen until the next wave.
    text(`POLLEN ${state.gathered}/${state.quota}`, FIELD.width / 2, 56, 16, PALETTE.muted, 'center', '600');
    if (state.bannerTimer > 0) {
      const alpha = Math.min(1, state.bannerTimer);
      context.globalAlpha = alpha;
      text(state.banner, FIELD.width / 2, 250, 54, PALETTE.text, 'center', '800');
      text(state.bannerSub, FIELD.width / 2, 312, 22, PALETTE.accent, 'center', '600');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, accent || PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center', '600');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.orb, 'center', '700');
  }

  const TITLE_LINES = [
    'Guide the moth through the night garden.',
    'Gather glowing pollen — chain it fast for up to x6.',
    'Golden sun-orbs hide near the bats: worth 50, if you dare.',
    'Dodge the shadow bats. Brush past one for a CLOSE! bonus.',
    'Move with WASD or arrows — or steer with the mouse.',
    'SPACE dashes. P pauses. M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The bats will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, isNewBest) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: a deterministic wobble, so screenshots stay repeatable.
    const shakeX = state.shake > 0 ? Math.sin(state.time * 91) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 113) * state.shake * 14 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state);
    for (const orb of state.orbs) if (orb.active) drawOrb(orb);
    for (const bat of state.bats) if (bat.active) drawBat(bat);
    drawMoth(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = best > 0 ? bestLabel(best) : 'A tiny moth. A whole night of light.';
      drawPanel('LUMEN MOTH', TITLE_LINES, 'Press Space or click to fly');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep flying');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `WAVE ${state.wave}  ·  ${bestLabel(best)}`;
      OVER_LINES[2] = isNewBest ? '★ NEW BEST! ★' : 'The night garden keeps its light for next time.';
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to fly again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Canvas pixels to field coordinates, for the mouse steering. */
    toFieldX(px) { return (px * (window.devicePixelRatio || 1) - view.x) / view.scale; },
    toFieldY(py) { return (py * (window.devicePixelRatio || 1) - view.y) / view.scale; },
  };
}
