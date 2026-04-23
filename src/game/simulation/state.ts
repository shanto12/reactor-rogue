import { BALANCE } from '../content/balance';
import { normalizeSeed } from './random';
import type { GameState } from './types';

function createBaseState(seed: number, mode: GameState['mode']): GameState {
  const normalizedSeed = normalizeSeed(seed);
  const center = {
    x: BALANCE.arena.width / 2,
    y: BALANCE.arena.height / 2
  };

  return {
    mode,
    previousMode: 'menu',
    seed: normalizedSeed,
    rngState: normalizedSeed,
    time: 0,
    nextEntityId: 1,
    arena: {
      width: BALANCE.arena.width,
      height: BALANCE.arena.height
    },
    player: {
      id: 'player',
      position: {
        x: center.x,
        y: center.y + 118
      },
      velocity: { x: 0, y: 0 },
      aim: { x: 1, y: 0 },
      dashDirection: { x: 1, y: 0 },
      radius: BALANCE.player.radius,
      health: BALANCE.player.maxHealth,
      maxHealth: BALANCE.player.maxHealth,
      baseSpeed: BALANCE.player.speed,
      baseDamage: BALANCE.player.damage,
      baseFireCooldown: BALANCE.player.fireCooldown,
      projectileSpeed: BALANCE.player.projectileSpeed,
      projectileLifetime: BALANCE.player.projectileLifetime,
      fireTimer: 0,
      dashCooldown: BALANCE.player.dashCooldown,
      dashCooldownTimer: 0,
      dashDuration: BALANCE.player.dashDuration,
      dashTimer: 0,
      dashSpeed: BALANCE.player.dashSpeed,
      invulnerableTimer: 0,
      salvage: BALANCE.player.startingSalvage,
      turretInventory: BALANCE.player.startingTurrets,
      pulseCharge: 0,
      upgrades: []
    },
    reactor: {
      id: 'reactor',
      position: center,
      radius: BALANCE.reactor.radius,
      health: BALANCE.reactor.maxHealth,
      maxHealth: BALANCE.reactor.maxHealth,
      pulseCooldown: BALANCE.reactor.pulseCooldown,
      pulseCooldownTimer: 0
    },
    enemies: [],
    projectiles: [],
    pickups: [],
    turrets: [],
    wave: {
      index: 0,
      maxWaves: BALANCE.waves.maxWaves,
      bossWave: BALANCE.waves.bossWave,
      status: 'idle',
      spawnTimer: 0,
      spawnInterval: BALANCE.waves.baseSpawnInterval,
      spawnQueue: [],
      spawnedThisWave: 0
    },
    upgradeChoices: [],
    modifiers: {
      playerSpeedMultiplier: 1,
      playerDamageMultiplier: 1,
      fireCooldownMultiplier: 1,
      projectileSpeedMultiplier: 1,
      pulseDamageAdd: 0,
      turretDamageMultiplier: 1,
      turretRangeMultiplier: 1,
      dashCooldownMultiplier: 1,
      salvageMultiplier: 1,
      pickupRangeAdd: 0
    },
    stats: {
      score: 0,
      combo: 0,
      comboTimer: 0,
      kills: 0,
      wavesCleared: 0,
      elapsed: 0
    },
    inputLatch: {
      dash: false,
      deployTurret: false,
      pulse: false,
      pause: false
    }
  };
}

export function createGameState(seed = 0x5eed5eed): GameState {
  return createBaseState(seed, 'menu');
}

export function resetRun(state?: GameState): GameState {
  const seed = state?.seed ?? 0x5eed5eed;
  return createBaseState(seed, 'playing');
}
