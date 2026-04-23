import { BALANCE } from '../content/balance';
import { getUpgrade, rollUpgradeChoices } from '../content/upgrades';
import { randomChance, randomInt, randomRange } from './random';
import { resetRun } from './state';
import type {
  EnemyState,
  EnemyType,
  GameEvent,
  GameState,
  InputState,
  PickupType,
  ProjectileState,
  TurretState,
  Vector
} from './types';

const EPSILON = 0.0001;

function vec(x = 0, y = 0): Vector {
  return { x, y };
}

function length(vector: Vector): number {
  return Math.hypot(vector.x, vector.y);
}

function normalize(vector: Vector, fallback: Vector = { x: 1, y: 0 }): Vector {
  const magnitude = length(vector);
  return magnitude < EPSILON ? { ...fallback } : { x: vector.x / magnitude, y: vector.y / magnitude };
}

function distance(a: Vector, b: Vector): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function addScaled(position: Vector, velocity: Vector, dt: number): Vector {
  return { x: position.x + velocity.x * dt, y: position.y + velocity.y * dt };
}

function nextId(state: GameState, prefix: string): string {
  const id = `${prefix}-${state.nextEntityId}`;
  state.nextEntityId += 1;
  return id;
}

function eventMessage(events: GameEvent[], message: string, type = 'message'): void {
  events.push({ type, message });
}

function makeProjectile(
  state: GameState,
  owner: ProjectileState['owner'],
  sourceId: string,
  position: Vector,
  direction: Vector,
  damage: number,
  speed: number,
  radius: number,
  lifetime: number,
  pierce = 0
): ProjectileState {
  return {
    id: nextId(state, 'shot'),
    owner,
    sourceId,
    position: { ...position },
    velocity: { x: direction.x * speed, y: direction.y * speed },
    radius,
    damage,
    lifetime,
    age: 0,
    pierce
  };
}

function comboMultiplier(state: GameState): number {
  return Math.min(BALANCE.combo.maxMultiplier, 1 + state.stats.combo * BALANCE.combo.scorePerComboStep);
}

function buildWaveQueue(waveIndex: number): EnemyType[] {
  if (waveIndex >= BALANCE.waves.bossWave) {
    return ['boss', 'sniper', 'sniper', 'bruiser', 'bruiser', 'drone', 'drone', 'drone', 'drone', 'drone'];
  }

  const queue: EnemyType[] = [];
  for (let index = 0; index < 7 + waveIndex * 4; index += 1) {
    queue.push('drone');
  }
  for (let index = 0; index < Math.max(0, waveIndex - 1) + Math.floor(waveIndex / 3); index += 1) {
    queue.push('bruiser');
  }
  for (let index = 0; index < Math.max(0, waveIndex - 2); index += 1) {
    queue.push('sniper');
  }
  return queue;
}

function shuffleQueue(state: GameState, queue: EnemyType[]): EnemyType[] {
  const shuffled = [...queue];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(state, 0, index);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function spawnPosition(state: GameState): Vector {
  const edge = randomInt(state, 0, 3);
  const padding = BALANCE.arena.padding;
  if (edge === 0) {
    return { x: randomRange(state, padding, state.arena.width - padding), y: padding };
  }
  if (edge === 1) {
    return { x: state.arena.width - padding, y: randomRange(state, padding, state.arena.height - padding) };
  }
  if (edge === 2) {
    return { x: randomRange(state, padding, state.arena.width - padding), y: state.arena.height - padding };
  }
  return { x: padding, y: randomRange(state, padding, state.arena.height - padding) };
}

function spawnEnemy(state: GameState, type: EnemyType, events: GameEvent[]): void {
  const template = BALANCE.enemies[type];
  const waveScale = 1 + Math.max(0, state.wave.index - 1) * 0.12;
  const enemy: EnemyState = {
    id: nextId(state, type),
    type,
    position: spawnPosition(state),
    velocity: vec(),
    radius: template.radius,
    health: Math.round(template.health * waveScale),
    maxHealth: Math.round(template.health * waveScale),
    speed: template.speed * (1 + Math.max(0, state.wave.index - 1) * 0.025),
    damage: Math.round(template.damage * (1 + Math.max(0, state.wave.index - 1) * 0.08)),
    scoreValue: template.scoreValue,
    attackRange: template.attackRange,
    attackCooldown: template.attackCooldown,
    attackTimer: randomRange(state, 0.1, template.attackCooldown),
    projectileSpeed: template.projectileSpeed,
    spawnAge: 0
  };
  state.enemies.push(enemy);
  events.push({ type: 'enemy-spawned', entityId: enemy.id, position: { ...enemy.position } });
}

function startNextWave(state: GameState, events: GameEvent[]): void {
  state.wave.index += 1;
  state.wave.status = 'spawning';
  state.wave.spawnTimer = 0;
  state.wave.spawnInterval = Math.max(
    BALANCE.waves.minSpawnInterval,
    BALANCE.waves.baseSpawnInterval - state.wave.index * 0.075
  );
  state.wave.spawnQueue = shuffleQueue(state, buildWaveQueue(state.wave.index));
  state.wave.spawnedThisWave = 0;
  events.push({ type: 'wave-started', wave: state.wave.index });
  eventMessage(
    events,
    state.wave.index === state.wave.bossWave ? 'Boss signal inbound. Hold the reactor.' : `Wave ${state.wave.index} incoming.`
  );
}

function removeEnemy(state: GameState, id: string): void {
  state.enemies = state.enemies.filter((enemy) => enemy.id !== id);
}

function dropPickup(state: GameState, position: Vector, enemyType: EnemyType, events: GameEvent[]): void {
  const boss = enemyType === 'boss';
  const shouldDrop = boss || randomChance(state, BALANCE.pickup.salvageDropChance);
  if (!shouldDrop) {
    return;
  }

  let type: PickupType = 'salvage';
  if (!boss && randomChance(state, BALANCE.pickup.repairDropChance)) {
    type = 'repair';
  } else if (!boss && randomChance(state, BALANCE.pickup.chargeDropChance)) {
    type = 'charge';
  }

  const value =
    type === 'salvage'
      ? randomInt(state, BALANCE.pickup.salvageValueMin, BALANCE.pickup.salvageValueMax) * (boss ? 8 : 1)
      : type === 'repair'
        ? BALANCE.pickup.repairValue
        : BALANCE.pickup.chargeValue;

  const pickup = {
    id: nextId(state, type),
    type,
    position: {
      x: clamp(position.x + randomRange(state, -16, 16), BALANCE.arena.padding, state.arena.width - BALANCE.arena.padding),
      y: clamp(position.y + randomRange(state, -16, 16), BALANCE.arena.padding, state.arena.height - BALANCE.arena.padding)
    },
    radius: BALANCE.pickup.radius,
    value,
    age: 0,
    lifetime: BALANCE.pickup.lifetime + (boss ? 8 : 0)
  };
  state.pickups.push(pickup);
  events.push({ type: 'pickup-dropped', entityId: pickup.id, position: { ...pickup.position } });
}

function killEnemy(state: GameState, enemy: EnemyState, events: GameEvent[], source = 'hit'): void {
  removeEnemy(state, enemy.id);
  state.stats.kills += 1;
  state.stats.combo += 1;
  state.stats.comboTimer = BALANCE.combo.timeout;
  const score = Math.round(enemy.scoreValue * comboMultiplier(state));
  state.stats.score += score;
  if (source !== 'pulse') {
    state.player.pulseCharge = clamp(state.player.pulseCharge + BALANCE.reactor.pulseChargeOnKill, 0, BALANCE.reactor.pulseChargeCost);
  }
  dropPickup(state, enemy.position, enemy.type, events);
  events.push({ type: 'enemy-killed', entityId: enemy.id, position: { ...enemy.position }, score, combo: state.stats.combo });
}

function damageEnemy(state: GameState, enemy: EnemyState, amount: number, events: GameEvent[], source = 'hit'): void {
  enemy.health -= amount;
  events.push({ type: 'enemy-hit', entityId: enemy.id, position: { ...enemy.position }, amount, data: { source } });
  if (enemy.health <= 0) {
    killEnemy(state, enemy, events, source);
  }
}

function damagePlayer(state: GameState, amount: number, events: GameEvent[], position: Vector): void {
  if (state.player.invulnerableTimer > 0 || state.mode !== 'playing') {
    return;
  }
  state.player.health = clamp(state.player.health - amount, 0, state.player.maxHealth);
  state.player.invulnerableTimer = 0.35;
  events.push({ type: 'player-hit', amount, position: { ...position } });
  if (state.player.health <= 0) {
    state.mode = 'lost';
    events.push({ type: 'run-lost', message: 'Pilot armor collapsed.' });
  }
}

function damageReactor(state: GameState, amount: number, events: GameEvent[], position: Vector): void {
  if (state.mode !== 'playing') {
    return;
  }
  state.reactor.health = clamp(state.reactor.health - amount, 0, state.reactor.maxHealth);
  events.push({ type: 'reactor-hit', amount, position: { ...position } });
  if (state.reactor.health <= 0) {
    state.mode = 'lost';
    events.push({ type: 'run-lost', message: 'The reactor went dark.' });
  }
}

function updatePlayer(state: GameState, input: InputState, dt: number, events: GameEvent[]): void {
  const player = state.player;
  const move = normalize(input.move ?? vec(), vec());
  if (input.aim && length(input.aim) > EPSILON) {
    player.aim = normalize(input.aim, player.aim);
  } else if (!input.fire && length(move) > EPSILON) {
    player.aim = move;
  }

  player.fireTimer = Math.max(0, player.fireTimer - dt);
  player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);
  player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);

  if (input.dash && !state.inputLatch.dash && player.dashCooldownTimer <= 0) {
    player.dashDirection = normalize(length(move) > EPSILON ? move : player.aim, player.aim);
    player.dashTimer = player.dashDuration;
    player.dashCooldownTimer = player.dashCooldown * state.modifiers.dashCooldownMultiplier;
    player.invulnerableTimer = Math.max(player.invulnerableTimer, BALANCE.player.dashInvulnerability);
    events.push({ type: 'dash', position: { ...player.position } });
  }
  state.inputLatch.dash = Boolean(input.dash);

  const dashing = player.dashTimer > 0;
  const speed = dashing ? player.dashSpeed : player.baseSpeed * state.modifiers.playerSpeedMultiplier;
  const direction = dashing ? player.dashDirection : move;
  player.velocity = { x: direction.x * speed, y: direction.y * speed };
  player.position = addScaled(player.position, player.velocity, dt);
  player.position.x = clamp(player.position.x, BALANCE.arena.padding, state.arena.width - BALANCE.arena.padding);
  player.position.y = clamp(player.position.y, BALANCE.arena.padding, state.arena.height - BALANCE.arena.padding);

  if (input.fire && player.fireTimer <= 0) {
    const direction = normalize(player.aim, { x: 1, y: 0 });
    const spawn = {
      x: player.position.x + direction.x * (player.radius + 12),
      y: player.position.y + direction.y * (player.radius + 12)
    };
    state.projectiles.push(
      makeProjectile(
        state,
        'player',
        player.id,
        spawn,
        direction,
        player.baseDamage * state.modifiers.playerDamageMultiplier,
        player.projectileSpeed * state.modifiers.projectileSpeedMultiplier,
        BALANCE.projectile.playerRadius,
        player.projectileLifetime,
        state.player.upgrades.includes('rogue-protocol') ? 1 : 0
      )
    );
    player.fireTimer = Math.max(0.055, player.baseFireCooldown * state.modifiers.fireCooldownMultiplier);
    events.push({ type: 'shot-fired', position: spawn, velocity: direction });
  }
}

function targetForEnemy(state: GameState, enemy: EnemyState): Vector {
  const playerDistance = distance(enemy.position, state.player.position);
  const reactorDistance = distance(enemy.position, state.reactor.position);
  if (enemy.type === 'sniper' || enemy.type === 'boss') {
    return playerDistance < reactorDistance + 120 ? state.player.position : state.reactor.position;
  }
  return playerDistance < 280 ? state.player.position : state.reactor.position;
}

function fireEnemyProjectile(state: GameState, enemy: EnemyState, target: Vector, events: GameEvent[]): void {
  const direction = normalize({ x: target.x - enemy.position.x, y: target.y - enemy.position.y });
  const spawn = { x: enemy.position.x + direction.x * (enemy.radius + 8), y: enemy.position.y + direction.y * (enemy.radius + 8) };
  state.projectiles.push(
    makeProjectile(state, 'enemy', enemy.id, spawn, direction, enemy.damage, enemy.projectileSpeed, BALANCE.projectile.enemyRadius, enemy.type === 'boss' ? 2.6 : 2.1)
  );
  events.push({ type: 'enemy-shot', entityId: enemy.id, position: spawn, velocity: direction });
}

function updateEnemies(state: GameState, dt: number, events: GameEvent[]): void {
  for (const enemy of [...state.enemies]) {
    enemy.spawnAge += dt;
    enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);
    const target = targetForEnemy(state, enemy);
    const toTarget = { x: target.x - enemy.position.x, y: target.y - enemy.position.y };
    const targetDistance = length(toTarget);
    let desired = normalize(toTarget);

    if (enemy.type === 'sniper') {
      if (targetDistance < 250) {
        desired = { x: -desired.x, y: -desired.y };
      } else if (targetDistance < 355) {
        desired = { x: -desired.y * 0.35, y: desired.x * 0.35 };
      }
    }
    if (enemy.type === 'boss' && targetDistance < 190) {
      desired = { x: -desired.y * 0.4, y: desired.x * 0.4 };
    }

    enemy.velocity = { x: desired.x * enemy.speed, y: desired.y * enemy.speed };
    enemy.position = addScaled(enemy.position, enemy.velocity, dt);
    enemy.position.x = clamp(enemy.position.x, BALANCE.arena.padding, state.arena.width - BALANCE.arena.padding);
    enemy.position.y = clamp(enemy.position.y, BALANCE.arena.padding, state.arena.height - BALANCE.arena.padding);

    const playerDistance = distance(enemy.position, state.player.position);
    const reactorDistance = distance(enemy.position, state.reactor.position);

    if ((enemy.type === 'sniper' || enemy.type === 'boss') && targetDistance <= enemy.attackRange) {
      if (enemy.attackTimer <= 0) {
        fireEnemyProjectile(state, enemy, target, events);
        enemy.attackTimer = enemy.attackCooldown;
        if (enemy.type === 'boss') {
          const side = { x: -desired.y, y: desired.x };
          fireEnemyProjectile(state, enemy, { x: target.x + side.x * 90, y: target.y + side.y * 90 }, events);
          fireEnemyProjectile(state, enemy, { x: target.x - side.x * 90, y: target.y - side.y * 90 }, events);
        }
      }
      continue;
    }

    if (enemy.attackTimer <= 0 && playerDistance <= enemy.attackRange + state.player.radius) {
      damagePlayer(state, enemy.damage, events, enemy.position);
      enemy.attackTimer = enemy.attackCooldown;
    } else if (enemy.attackTimer <= 0 && reactorDistance <= enemy.attackRange + state.reactor.radius) {
      damageReactor(state, enemy.damage, events, enemy.position);
      enemy.attackTimer = enemy.attackCooldown;
    }
  }
}

function updateTurrets(state: GameState, dt: number, events: GameEvent[]): void {
  for (const turret of [...state.turrets]) {
    turret.age += dt;
    turret.fireTimer = Math.max(0, turret.fireTimer - dt);
    if (turret.age >= turret.lifetime || turret.health <= 0) {
      state.turrets = state.turrets.filter((entry) => entry.id !== turret.id);
      events.push({ type: 'turret-expired', entityId: turret.id, position: { ...turret.position } });
      continue;
    }

    let target: EnemyState | undefined;
    let targetDistance = Number.POSITIVE_INFINITY;
    const range = turret.range * state.modifiers.turretRangeMultiplier;
    for (const enemy of state.enemies) {
      const candidateDistance = distance(turret.position, enemy.position);
      if (candidateDistance < targetDistance && candidateDistance <= range) {
        target = enemy;
        targetDistance = candidateDistance;
      }
    }

    if (target && turret.fireTimer <= 0) {
      const direction = normalize({ x: target.position.x - turret.position.x, y: target.position.y - turret.position.y });
      state.projectiles.push(
        makeProjectile(
          state,
          'turret',
          turret.id,
          { x: turret.position.x + direction.x * (turret.radius + 8), y: turret.position.y + direction.y * (turret.radius + 8) },
          direction,
          turret.damage * state.modifiers.turretDamageMultiplier,
          BALANCE.turret.projectileSpeed,
          BALANCE.projectile.turretRadius,
          BALANCE.turret.projectileLifetime
        )
      );
      turret.fireTimer = turret.fireCooldown;
      events.push({ type: 'turret-shot', entityId: turret.id, position: { ...turret.position } });
    }
  }
}

function updateProjectiles(state: GameState, dt: number, events: GameEvent[]): void {
  for (const projectile of [...state.projectiles]) {
    projectile.age += dt;
    projectile.position = addScaled(projectile.position, projectile.velocity, dt);

    const expired =
      projectile.age >= projectile.lifetime ||
      projectile.position.x < -80 ||
      projectile.position.y < -80 ||
      projectile.position.x > state.arena.width + 80 ||
      projectile.position.y > state.arena.height + 80;

    if (expired) {
      state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
      continue;
    }

    if (projectile.owner === 'player' || projectile.owner === 'turret') {
      for (const enemy of [...state.enemies]) {
        if (!state.projectiles.some((entry) => entry.id === projectile.id)) {
          break;
        }
        if (distance(projectile.position, enemy.position) <= projectile.radius + enemy.radius) {
          damageEnemy(state, enemy, projectile.damage, events, projectile.owner);
          projectile.pierce -= 1;
          events.push({ type: 'projectile-impact', position: { ...projectile.position } });
          if (projectile.pierce < 0) {
            state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
          }
        }
      }
      continue;
    }

    if (distance(projectile.position, state.player.position) <= projectile.radius + state.player.radius) {
      damagePlayer(state, projectile.damage, events, projectile.position);
      state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
    } else if (distance(projectile.position, state.reactor.position) <= projectile.radius + state.reactor.radius) {
      damageReactor(state, projectile.damage, events, projectile.position);
      state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
    } else {
      for (const turret of [...state.turrets]) {
        if (distance(projectile.position, turret.position) <= projectile.radius + turret.radius) {
          turret.health -= projectile.damage;
          events.push({ type: 'turret-hit', entityId: turret.id, position: { ...turret.position } });
          state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
          break;
        }
      }
    }
  }
}

function updatePickups(state: GameState, dt: number, events: GameEvent[]): void {
  const pickupRange = BALANCE.player.pickupRange + state.modifiers.pickupRangeAdd;
  for (const pickup of [...state.pickups]) {
    pickup.age += dt;
    const toPlayer = { x: state.player.position.x - pickup.position.x, y: state.player.position.y - pickup.position.y };
    const playerDistance = length(toPlayer);
    if (playerDistance < pickupRange + 80) {
      const direction = normalize(toPlayer);
      const pull = playerDistance < pickupRange ? 460 : 160;
      pickup.position = addScaled(pickup.position, { x: direction.x * pull, y: direction.y * pull }, dt);
    }

    if (playerDistance <= pickup.radius + pickupRange) {
      if (pickup.type === 'salvage') {
        state.player.salvage += Math.ceil(pickup.value * state.modifiers.salvageMultiplier);
      } else if (pickup.type === 'repair') {
        state.player.health = clamp(state.player.health + pickup.value, 0, state.player.maxHealth);
        state.reactor.health = clamp(state.reactor.health + Math.round(pickup.value * 0.7), 0, state.reactor.maxHealth);
      } else {
        state.player.pulseCharge = clamp(state.player.pulseCharge + pickup.value + BALANCE.reactor.pulseChargeOnPickup, 0, BALANCE.reactor.pulseChargeCost);
      }
      state.pickups = state.pickups.filter((entry) => entry.id !== pickup.id);
      events.push({ type: 'pickup-collected', entityId: pickup.id, position: { ...pickup.position }, amount: pickup.value, data: { pickupType: pickup.type } });
    } else if (pickup.age >= pickup.lifetime) {
      state.pickups = state.pickups.filter((entry) => entry.id !== pickup.id);
    }
  }
}

function updateWave(state: GameState, dt: number, events: GameEvent[]): void {
  if (state.wave.status === 'cleared') {
    state.wave.spawnTimer = Math.max(0, state.wave.spawnTimer - dt);
    if (state.wave.spawnTimer > 0) {
      return;
    }
    state.wave.status = 'idle';
  }

  if (state.wave.status === 'idle') {
    startNextWave(state, events);
  }

  if (state.wave.status === 'spawning') {
    state.wave.spawnTimer -= dt;
    while (state.wave.spawnTimer <= 0 && state.wave.spawnQueue.length > 0) {
      const next = state.wave.spawnQueue.shift();
      if (next) {
        spawnEnemy(state, next, events);
        state.wave.spawnedThisWave += 1;
      }
      state.wave.spawnTimer += state.wave.spawnInterval;
    }
  }

  if (state.wave.status === 'spawning' && state.wave.spawnQueue.length === 0 && state.enemies.length === 0 && state.mode === 'playing') {
    state.wave.status = 'cleared';
    state.stats.wavesCleared = state.wave.index;
    events.push({ type: 'wave-cleared', wave: state.wave.index });
    if (state.wave.index >= state.wave.maxWaves) {
      state.mode = 'won';
      state.stats.score += Math.round(state.reactor.health * 2 + state.player.health * 5);
      events.push({ type: 'run-won', message: 'Reactor stabilized. Extraction window open.' });
    } else {
      state.mode = 'upgrade';
      state.upgradeChoices = rollUpgradeChoices(state).map((upgrade) => upgrade.id);
      events.push({ type: 'upgrade-offered', wave: state.wave.index, upgradeIds: [...state.upgradeChoices], message: 'Choose a field modification.' });
    }
  }
}

function applyUpgrade(state: GameState, upgradeId: string, events: GameEvent[]): void {
  const upgrade = getUpgrade(upgradeId);
  if (!upgrade) {
    return;
  }

  const stacks = state.player.upgrades.filter((id) => id === upgradeId).length;
  if (stacks >= upgrade.maxStacks) {
    return;
  }

  state.player.upgrades.push(upgradeId);
  const effect = upgrade.effects;
  if (effect.playerSpeedMultiplier) state.modifiers.playerSpeedMultiplier *= effect.playerSpeedMultiplier;
  if (effect.playerDamageMultiplier) state.modifiers.playerDamageMultiplier *= effect.playerDamageMultiplier;
  if (effect.fireCooldownMultiplier) state.modifiers.fireCooldownMultiplier *= effect.fireCooldownMultiplier;
  if (effect.projectileSpeedMultiplier) state.modifiers.projectileSpeedMultiplier *= effect.projectileSpeedMultiplier;
  if (effect.pulseDamageAdd) state.modifiers.pulseDamageAdd += effect.pulseDamageAdd;
  if (effect.turretDamageMultiplier) state.modifiers.turretDamageMultiplier *= effect.turretDamageMultiplier;
  if (effect.turretRangeMultiplier) state.modifiers.turretRangeMultiplier *= effect.turretRangeMultiplier;
  if (effect.dashCooldownMultiplier) state.modifiers.dashCooldownMultiplier *= effect.dashCooldownMultiplier;
  if (effect.salvageMultiplierAdd) state.modifiers.salvageMultiplier += effect.salvageMultiplierAdd;
  if (effect.pickupRangeAdd) state.modifiers.pickupRangeAdd += effect.pickupRangeAdd;
  if (effect.playerMaxHealthAdd) {
    state.player.maxHealth += effect.playerMaxHealthAdd;
    state.player.health = clamp(state.player.health + effect.playerMaxHealthAdd, 0, state.player.maxHealth);
  }
  if (effect.reactorMaxHealthAdd) {
    state.reactor.maxHealth += effect.reactorMaxHealthAdd;
    state.reactor.health = clamp(state.reactor.health + effect.reactorMaxHealthAdd, 0, state.reactor.maxHealth);
  }
  if (effect.pulseChargeAdd) {
    state.player.pulseCharge = clamp(state.player.pulseCharge + effect.pulseChargeAdd, 0, BALANCE.reactor.pulseChargeCost);
  }
  if (effect.turretInventoryAdd) {
    state.player.turretInventory += effect.turretInventoryAdd;
  }
  events.push({ type: 'upgrade-chosen', id: upgrade.id, message: upgrade.name });
}

export function startRun(state: GameState): void {
  Object.assign(state, resetRun(state));
  state.mode = 'playing';
}

export function togglePause(state: GameState): void {
  if (state.mode === 'playing') {
    state.previousMode = state.mode;
    state.mode = 'paused';
  } else if (state.mode === 'paused') {
    state.mode = state.previousMode === 'upgrade' ? 'upgrade' : 'playing';
  }
}

export function chooseUpgrade(state: GameState, upgradeId: string): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.mode !== 'upgrade') {
    return events;
  }
  applyUpgrade(state, upgradeId, events);
  state.upgradeChoices = [];
  state.wave.status = 'cleared';
  state.wave.spawnTimer = BALANCE.waves.waveBreak;
  state.mode = 'playing';
  events.push({ type: 'wave-break-started', amount: BALANCE.waves.waveBreak, message: 'Next wave entering soon.' });
  return events;
}

export function deployTurret(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.mode !== 'playing') {
    return events;
  }
  if (state.player.turretInventory <= 0 && state.player.salvage < BALANCE.turret.salvageCost) {
    events.push({ type: 'error', message: 'Need a turret kit or more salvage.' });
    return events;
  }
  if (state.player.turretInventory > 0) {
    state.player.turretInventory -= 1;
  } else {
    state.player.salvage -= BALANCE.turret.salvageCost;
  }

  const offset = normalize(state.player.aim, { x: 1, y: 0 });
  const position = {
    x: clamp(state.player.position.x - offset.x * 34, 52, state.arena.width - 52),
    y: clamp(state.player.position.y - offset.y * 34, 52, state.arena.height - 52)
  };
  const turret: TurretState = {
    id: nextId(state, 'turret'),
    position,
    radius: BALANCE.turret.radius,
    health: BALANCE.turret.maxHealth,
    maxHealth: BALANCE.turret.maxHealth,
    range: BALANCE.turret.range,
    fireCooldown: BALANCE.turret.fireCooldown,
    fireTimer: 0,
    damage: BALANCE.turret.damage,
    lifetime: BALANCE.turret.lifetime,
    age: 0
  };
  state.turrets.push(turret);
  events.push({ type: 'turret-deployed', entityId: turret.id, position: { ...position } });
  return events;
}

export function triggerPulse(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.mode !== 'playing') {
    return events;
  }
  if (state.player.pulseCharge < BALANCE.reactor.pulseChargeCost || state.reactor.pulseCooldownTimer > 0) {
    events.push({ type: 'error', message: 'Pulse core is not ready.' });
    return events;
  }

  const damage = BALANCE.reactor.pulseDamage + state.modifiers.pulseDamageAdd;
  state.player.pulseCharge = 0;
  state.reactor.pulseCooldownTimer = state.reactor.pulseCooldown;
  events.push({ type: 'pulse-fired', position: { ...state.reactor.position }, amount: BALANCE.reactor.pulseRadius });
  for (const enemy of [...state.enemies]) {
    if (distance(enemy.position, state.reactor.position) <= BALANCE.reactor.pulseRadius + enemy.radius) {
      damageEnemy(state, enemy, damage, events, 'pulse');
    }
  }
  return events;
}

export function updateGame(state: GameState, input: InputState, dtSeconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.mode !== 'playing') {
    return events;
  }

  const dt = clamp(dtSeconds, 0, BALANCE.maxFrameDt);
  state.time += dt;
  state.stats.elapsed += dt;
  state.stats.comboTimer = Math.max(0, state.stats.comboTimer - dt);
  if (state.stats.comboTimer <= 0) {
    state.stats.combo = 0;
  }
  state.reactor.pulseCooldownTimer = Math.max(0, state.reactor.pulseCooldownTimer - dt);

  if (input.deployTurret && !state.inputLatch.deployTurret) {
    events.push(...deployTurret(state));
  }
  if (input.pulse && !state.inputLatch.pulse) {
    events.push(...triggerPulse(state));
  }
  state.inputLatch.deployTurret = Boolean(input.deployTurret);
  state.inputLatch.pulse = Boolean(input.pulse);

  updatePlayer(state, input, dt, events);
  updateWave(state, dt, events);
  updateEnemies(state, dt, events);
  updateTurrets(state, dt, events);
  updateProjectiles(state, dt, events);
  updatePickups(state, dt, events);

  return events;
}
