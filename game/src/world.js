// The game's rules and state, with no drawing and no browser in it: the moth, its flight and
// dash, the pollen and sun-orbs, the shadow bats that hunt it, the waves, the combo chain and
// the score. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, announcements) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import { BAT, COMBO, FIELD, LIVES, MOTH, NEAR_MISS, ORB, POOL_SIZE, WAVE } from './config.js';

export const KIND_POLLEN = 0;
export const KIND_GOLDEN = 1;

export const EVENT_COLLECT = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE = 16;
export const EVENT_NEAR_MISS = 32;
export const EVENT_DASH = 64;

function distanceSquared(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function turnToward(current, target, maxTurn) {
  let difference = target - current;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  if (difference > maxTurn) return current + maxTurn;
  if (difference < -maxTurn) return current - maxTurn;
  return target;
}

export function createWorld(random) {
  const moth = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, wingPhase: 0,
    invulnerable: 0, dashTimer: 0, dashCooldown: 0,
  };
  const orbs = [];
  for (let index = 0; index < POOL_SIZE.orbs; index += 1) {
    orbs.push({ active: false, kind: KIND_POLLEN, x: 0, y: 0, radius: ORB.radius, pulse: 0, seed: 0 });
  }
  const bats = [];
  for (let index = 0; index < POOL_SIZE.bats; index += 1) {
    bats.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 0, wingPhase: 0, nearMiss: false, wander: 0 });
  }
  const particles = [];
  for (let index = 0; index < POOL_SIZE.particles; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const floaters = [];
  for (let index = 0; index < POOL_SIZE.floaters; index += 1) {
    floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });
  }
  const stars = [];
  for (let index = 0; index < POOL_SIZE.stars; index += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, radius: 0.6 + random() * 1.6, phase: random() * Math.PI * 2 });
  }

  const state = {
    moth, orbs, bats, particles, floaters, stars,
    score: 0, combo: 0, comboTimer: 0, lives: LIVES, wave: 1,
    gathered: 0, quota: WAVE.baseQuota + WAVE.quotaPerWave,
    orbTimer: 0.4, goldenTimer: ORB.goldenInterval, batTimer: 1.2,
    banner: '', bannerSub: '', bannerTimer: 0, shake: 0, time: 0,
  };

  function reset() {
    moth.x = FIELD.width / 2;
    moth.y = FIELD.height / 2;
    moth.vx = 0;
    moth.vy = 0;
    moth.angle = -Math.PI / 2;
    moth.wingPhase = 0;
    moth.invulnerable = 0;
    moth.dashTimer = 0;
    moth.dashCooldown = 0;
    for (const orb of orbs) orb.active = false;
    for (const bat of bats) bat.active = false;
    for (const particle of particles) particle.active = false;
    for (const floater of floaters) floater.active = false;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.gathered = 0;
    state.quota = WAVE.baseQuota + WAVE.quotaPerWave;
    state.orbTimer = 0.4;
    state.goldenTimer = ORB.goldenInterval;
    state.batTimer = 1.2;
    state.banner = '';
    state.bannerSub = '';
    state.bannerTimer = 0;
    state.shake = 0;
    state.time = 0;
  }

  function freeOrb() {
    for (let index = 0; index < orbs.length; index += 1) if (!orbs[index].active) return orbs[index];
    return null;
  }

  function freeBat() {
    for (let index = 0; index < bats.length; index += 1) if (!bats[index].active) return bats[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function freeFloater() {
    for (let index = 0; index < floaters.length; index += 1) if (!floaters[index].active) return floaters[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const velocity = speed * (0.3 + random() * 0.7);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * velocity;
      particle.vy = Math.sin(angle) * velocity;
      particle.maxLife = 0.45 + random() * 0.35;
      particle.life = particle.maxLife;
      particle.size = 2 + random() * 3;
      particle.color = color;
    }
  }

  function floatText(x, y, text, color) {
    // Two bonuses landing together (a collect and a wave bonus) would print on top of each
    // other: stack a new floater above any live one near the same spot.
    for (const other of floaters) {
      if (other.active && Math.abs(other.x - x) < 70 && Math.abs(other.y - y) < 30) y = other.y - 26;
    }
    const floater = freeFloater();
    if (floater === null) return;
    floater.active = true;
    floater.x = x;
    floater.y = y;
    floater.text = text;
    floater.life = 1.1;
    floater.color = color;
  }

  /** A spot far from the moth (and, for golden orbs, close to a bat): the risk-reward prize. */
  function spawnSpot(nearBat) {
    if (nearBat) {
      let bat = null;
      for (let index = 0; index < bats.length; index += 1) {
        if (bats[index].active) { bat = bats[index]; break; }
      }
      if (bat !== null) {
        return {
          x: Math.min(FIELD.width - 40, Math.max(40, bat.x + (random() * 2 - 1) * 170)),
          y: Math.min(FIELD.height - 40, Math.max(90, bat.y + (random() * 2 - 1) * 170)),
        };
      }
    }
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const x = 50 + random() * (FIELD.width - 100);
      const y = 90 + random() * (FIELD.height - 150);
      if (distanceSquared(x, y, moth.x, moth.y) > 180 * 180) return { x, y };
    }
    return { x: 50 + random() * (FIELD.width - 100), y: 90 + random() * (FIELD.height - 150) };
  }

  function spawnOrb(kind) {
    const orb = freeOrb();
    if (orb === null) return;
    const spot = spawnSpot(kind === KIND_GOLDEN);
    orb.active = true;
    orb.kind = kind;
    orb.x = spot.x;
    orb.y = spot.y;
    orb.radius = kind === KIND_GOLDEN ? ORB.goldenRadius : ORB.radius;
    orb.pulse = random() * Math.PI * 2;
    orb.seed = random() * Math.PI * 2;
  }

  function countOrbs() {
    let count = 0;
    for (const orb of orbs) if (orb.active) count += 1;
    return count;
  }

  function countBats() {
    let count = 0;
    for (const bat of bats) if (bat.active) count += 1;
    return count;
  }

  function spawnBat() {
    const bat = freeBat();
    if (bat === null) return;
    // Enter from a random edge, away from the moth so the player sees it coming.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { bat.x = -30; bat.y = 90 + random() * (FIELD.height - 180); }
    else if (edge === 1) { bat.x = FIELD.width + 30; bat.y = 90 + random() * (FIELD.height - 180); }
    else if (edge === 2) { bat.x = 60 + random() * (FIELD.width - 120); bat.y = -30; }
    else { bat.x = 60 + random() * (FIELD.width - 120); bat.y = FIELD.height + 30; }
    bat.angle = Math.atan2(moth.y - bat.y, moth.x - bat.x);
    bat.speed = Math.min(BAT.maxSpeed, BAT.baseSpeed + BAT.speedPerWave * (state.wave - 1));
    bat.vx = Math.cos(bat.angle) * bat.speed;
    bat.vy = Math.sin(bat.angle) * bat.speed;
    bat.wingPhase = random() * Math.PI * 2;
    bat.nearMiss = false;
    bat.wander = random() * Math.PI * 2;
    bat.active = true;
  }

  /** The combo multiplier: the first orb of a chain pays x1, then +25% a link, up to x6. */
  function comboMultiplier() {
    return 1 + Math.min(Math.max(state.combo - 1, 0), COMBO.maxCombo) * COMBO.step;
  }

  function collect(orb) {
    orb.active = false;
    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.comboTimer = COMBO.window;
    const multiplier = comboMultiplier();
    const points = Math.round((orb.kind === KIND_GOLDEN ? ORB.goldenPoints : ORB.points) * multiplier);
    state.score += points;
    burst(orb.x, orb.y, orb.kind === KIND_GOLDEN ? '#ffb347' : '#ffe066', orb.kind === KIND_GOLDEN ? 18 : 10, 170);
    floatText(orb.x, orb.y - 14, `+${points}`, orb.kind === KIND_GOLDEN ? '#ffb347' : '#ffe066');
    if (orb.kind === KIND_GOLDEN) return EVENT_GOLDEN;
    state.gathered += 1;
    return EVENT_COLLECT;
  }

  function clearWave() {
    const bonus = WAVE.clearBonus + WAVE.clearBonusPerWave * state.wave;
    state.score += bonus;
    state.wave += 1;
    state.gathered = 0;
    state.quota = WAVE.baseQuota + WAVE.quotaPerWave * state.wave;
    state.banner = `WAVE ${state.wave}`;
    state.bannerSub = `+${bonus} wave bonus — the bats grow bolder`;
    state.bannerTimer = 2.2;
    floatText(moth.x, moth.y - 30, `WAVE BONUS +${bonus}`, '#4de3c2');
    return EVENT_WAVE;
  }

  function hitByBat(bat) {
    bat.active = false;
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    moth.invulnerable = MOTH.invulnerable;
    moth.dashCooldown = 0;
    const angle = Math.atan2(moth.y - bat.y, moth.x - bat.x);
    moth.vx = Math.cos(angle) * MOTH.knockback;
    moth.vy = Math.sin(angle) * MOTH.knockback;
    state.shake = 0.4;
    burst(moth.x, moth.y, '#ff5d73', 18, 260);
    if (state.lives === 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function stepMoth(dt, steer, dash) {
    if (moth.dashTimer > 0) {
      moth.dashTimer -= dt;
    } else {
      moth.vx += steer.x * MOTH.accel * dt;
      moth.vy += steer.y * MOTH.accel * dt;
      const drag = Math.max(0, 1 - MOTH.drag * dt);
      moth.vx *= drag;
      moth.vy *= drag;
      const speed = Math.hypot(moth.vx, moth.vy);
      if (speed > MOTH.maxSpeed) {
        moth.vx = (moth.vx / speed) * MOTH.maxSpeed;
        moth.vy = (moth.vy / speed) * MOTH.maxSpeed;
      }
    }
    if (dash && moth.dashCooldown <= 0 && moth.dashTimer <= 0) {
      const dx = steer.x !== 0 || steer.y !== 0 ? steer.x : Math.cos(moth.angle);
      const dy = steer.x !== 0 || steer.y !== 0 ? steer.y : Math.sin(moth.angle);
      const length = Math.hypot(dx, dy) || 1;
      moth.vx = (dx / length) * MOTH.dashSpeed;
      moth.vy = (dy / length) * MOTH.dashSpeed;
      moth.dashTimer = MOTH.dashTime;
      moth.dashCooldown = MOTH.dashCooldown;
      burst(moth.x, moth.y, '#4de3c2', 8, 120);
      return EVENT_DASH;
    }
    if (moth.dashCooldown > 0) moth.dashCooldown -= dt;
    moth.x += moth.vx * dt;
    moth.y += moth.vy * dt;
    moth.x = Math.min(FIELD.width - MOTH.radius, Math.max(MOTH.radius, moth.x));
    moth.y = Math.min(FIELD.height - MOTH.radius, Math.max(64 + MOTH.radius, moth.y));
    const speed = Math.hypot(moth.vx, moth.vy);
    if (speed > 24) moth.angle = Math.atan2(moth.vy, moth.vx);
    moth.wingPhase += dt * (9 + speed / 34);
    if (moth.invulnerable > 0) moth.invulnerable = Math.max(0, moth.invulnerable - dt);
    return 0;
  }

  function stepBats(dt, harmless) {
    for (let index = 0; index < bats.length; index += 1) {
      const bat = bats[index];
      if (!bat.active) continue;
      bat.wingPhase += dt * 11;
      const wanted = harmless
        ? bat.angle + Math.sin(state.time * 0.7 + bat.wander) * 0.4
        : Math.atan2(moth.y - bat.y, moth.x - bat.x) + Math.sin(state.time * 0.9 + bat.wander) * 0.35;
      bat.angle = turnToward(bat.angle, wanted, BAT.turnRate * dt);
      bat.vx = Math.cos(bat.angle) * bat.speed;
      bat.vy = Math.sin(bat.angle) * bat.speed;
      bat.x += bat.vx * dt;
      bat.y += bat.vy * dt;
      // A bat that flies off the far edge circles back in from another one.
      if (bat.x < -60 || bat.x > FIELD.width + 60 || bat.y < -60 || bat.y > FIELD.height + 60) {
        bat.active = false;
        continue;
      }
      // Bats keep a little room from each other so they do not stack into one threat.
      for (let other = index + 1; other < bats.length; other += 1) {
        const peer = bats[other];
        if (!peer.active) continue;
        const dx = peer.x - bat.x;
        const dy = peer.y - bat.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < 44 * 44) {
          const distance = Math.sqrt(d2);
          const push = (44 - distance) / 2;
          const nx = dx / distance;
          const ny = dy / distance;
          bat.x -= nx * push;
          bat.y -= ny * push;
          peer.x += nx * push;
          peer.y += ny * push;
        }
      }
    }
  }

  function stepParticles(dt) {
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) { particle.active = false; continue; }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
    }
    for (const floater of floaters) {
      if (!floater.active) continue;
      floater.life -= dt;
      if (floater.life <= 0) { floater.active = false; continue; }
      floater.y -= 34 * dt;
    }
  }

  /**
   * One fixed step. `steer` is {x, y} in [-1, 1]. With `harmless` set (the title screen's
   * backdrop) things drift but nothing touches the moth and nothing scores.
   */
  function step(dt, steer, dash, harmless) {
    let events = 0;
    state.time += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    if (harmless) {
      // The title screen's living backdrop: the moth circles the garden on its own.
      const orbit = state.time * 0.5;
      const targetX = FIELD.width / 2 + Math.cos(orbit) * 320;
      const targetY = FIELD.height / 2 + Math.sin(orbit * 1.3) * 150;
      const dx = targetX - moth.x;
      const dy = targetY - moth.y;
      const distance = Math.hypot(dx, dy) || 1;
      events |= stepMoth(dt, { x: (dx / distance) * 0.6, y: (dy / distance) * 0.6 }, false);
    } else {
      events |= stepMoth(dt, steer, dash);
    }

    state.orbTimer -= dt;
    if (state.orbTimer <= 0) {
      if (countOrbs() < ORB.maxOnField) spawnOrb(KIND_POLLEN);
      state.orbTimer += ORB.spawnInterval;
    }
    if (!harmless) {
      state.goldenTimer -= dt;
      if (state.goldenTimer <= 0) {
        spawnOrb(KIND_GOLDEN);
        state.goldenTimer += ORB.goldenInterval;
      }
      state.batTimer -= dt;
      const wantedBats = Math.min(state.wave, BAT.maxOnField);
      if (state.batTimer <= 0) {
        if (countBats() < wantedBats) spawnBat();
        state.batTimer += BAT.spawnInterval;
      }
    }

    for (const orb of orbs) {
      if (!orb.active) continue;
      orb.pulse += dt * 3;
    }

    stepBats(dt, harmless);

    if (!harmless) {
      for (const orb of orbs) {
        if (!orb.active) continue;
        const reach = MOTH.radius + orb.radius + 6;
        if (distanceSquared(orb.x, orb.y, moth.x, moth.y) < reach * reach) {
          events |= collect(orb);
          if (state.gathered >= state.quota) events |= clearWave();
        }
      }
      for (const bat of bats) {
        if (!bat.active) continue;
        const distance = Math.sqrt(distanceSquared(bat.x, bat.y, moth.x, moth.y));
        if (distance < MOTH.radius + BAT.radius - 2) {
          if (moth.invulnerable === 0) {
            events |= hitByBat(bat);
            if (events & EVENT_OVER) break;
          }
        } else if (distance < NEAR_MISS.distance) {
          // A bat that brushes past without touching pays for the nerve: +15, once a pass.
          if (!bat.nearMiss && moth.invulnerable === 0) {
            bat.nearMiss = true;
            state.score += NEAR_MISS.points;
            floatText(moth.x, moth.y - 26, `CLOSE! +${NEAR_MISS.points}`, '#4de3c2');
            events |= EVENT_NEAR_MISS;
          }
        } else if (distance > NEAR_MISS.clearDistance) {
          bat.nearMiss = false;
        }
      }
    }

    stepParticles(dt);
    return events;
  }

  reset();
  return { state, reset, step, comboMultiplier };
}
