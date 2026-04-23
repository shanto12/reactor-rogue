export const BALANCE = {
  arena: {
    width: 1280,
    height: 800,
    padding: 28
  },
  fixedStep: 1 / 60,
  maxFrameDt: 0.2,
  player: {
    radius: 18,
    maxHealth: 100,
    speed: 270,
    damage: 22,
    fireCooldown: 0.18,
    projectileSpeed: 760,
    projectileLifetime: 1.25,
    dashCooldown: 1.35,
    dashDuration: 0.16,
    dashSpeed: 760,
    dashInvulnerability: 0.26,
    startingSalvage: 0,
    startingTurrets: 1,
    pickupRange: 34
  },
  reactor: {
    radius: 42,
    maxHealth: 280,
    pulseCooldown: 8,
    pulseDamage: 92,
    pulseRadius: 290,
    pulseChargeCost: 100,
    pulseChargeOnKill: 13,
    pulseChargeOnPickup: 9
  },
  turret: {
    radius: 14,
    maxHealth: 70,
    range: 260,
    fireCooldown: 0.42,
    damage: 14,
    projectileSpeed: 620,
    projectileLifetime: 0.9,
    lifetime: 24,
    salvageCost: 18
  },
  projectile: {
    playerRadius: 5,
    enemyRadius: 6,
    turretRadius: 4
  },
  pickup: {
    radius: 12,
    lifetime: 13,
    salvageDropChance: 0.82,
    repairDropChance: 0.11,
    chargeDropChance: 0.08,
    salvageValueMin: 4,
    salvageValueMax: 9,
    repairValue: 14,
    chargeValue: 20
  },
  combo: {
    timeout: 3,
    scorePerComboStep: 0.08,
    maxMultiplier: 3
  },
  enemies: {
    drone: {
      radius: 15,
      health: 34,
      speed: 132,
      damage: 11,
      scoreValue: 35,
      attackRange: 24,
      attackCooldown: 0.72,
      projectileSpeed: 0
    },
    bruiser: {
      radius: 24,
      health: 105,
      speed: 78,
      damage: 24,
      scoreValue: 85,
      attackRange: 34,
      attackCooldown: 1,
      projectileSpeed: 0
    },
    sniper: {
      radius: 16,
      health: 42,
      speed: 96,
      damage: 16,
      scoreValue: 75,
      attackRange: 430,
      attackCooldown: 1.65,
      projectileSpeed: 420
    },
    boss: {
      radius: 46,
      health: 720,
      speed: 58,
      damage: 32,
      scoreValue: 900,
      attackRange: 520,
      attackCooldown: 1.15,
      projectileSpeed: 360
    }
  },
  waves: {
    maxWaves: 6,
    bossWave: 6,
    baseSpawnInterval: 0.82,
    minSpawnInterval: 0.28,
    waveBreak: 0.65
  }
} as const;
