export interface Vector {
  x: number;
  y: number;
}

export type GameMode = 'menu' | 'playing' | 'paused' | 'upgrade' | 'won' | 'lost';

export interface InputState {
  move?: Vector;
  aim?: Vector;
  fire?: boolean;
  dash?: boolean;
  deployTurret?: boolean;
  pulse?: boolean;
  pause?: boolean;
}

export interface GameEvent {
  type: string;
  id?: string;
  entityId?: string;
  position?: Vector;
  velocity?: Vector;
  amount?: number;
  score?: number;
  combo?: number;
  wave?: number;
  upgradeIds?: string[];
  message?: string;
  data?: Record<string, number | string | boolean | null>;
}

export interface PlayerState {
  id: string;
  position: Vector;
  velocity: Vector;
  aim: Vector;
  dashDirection: Vector;
  radius: number;
  health: number;
  maxHealth: number;
  baseSpeed: number;
  baseDamage: number;
  baseFireCooldown: number;
  projectileSpeed: number;
  projectileLifetime: number;
  fireTimer: number;
  dashCooldown: number;
  dashCooldownTimer: number;
  dashDuration: number;
  dashTimer: number;
  dashSpeed: number;
  invulnerableTimer: number;
  salvage: number;
  turretInventory: number;
  pulseCharge: number;
  upgrades: string[];
}

export type EnemyType = 'drone' | 'bruiser' | 'sniper' | 'boss';

export interface EnemyState {
  id: string;
  type: EnemyType;
  position: Vector;
  velocity: Vector;
  radius: number;
  health: number;
  maxHealth: number;
  speed: number;
  damage: number;
  scoreValue: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  projectileSpeed: number;
  spawnAge: number;
}

export interface ProjectileState {
  id: string;
  owner: 'player' | 'enemy' | 'turret';
  sourceId: string;
  position: Vector;
  velocity: Vector;
  radius: number;
  damage: number;
  lifetime: number;
  age: number;
  pierce: number;
}

export type PickupType = 'salvage' | 'repair' | 'charge';

export interface PickupState {
  id: string;
  type: PickupType;
  position: Vector;
  radius: number;
  value: number;
  age: number;
  lifetime: number;
}

export interface TurretState {
  id: string;
  position: Vector;
  radius: number;
  health: number;
  maxHealth: number;
  range: number;
  fireCooldown: number;
  fireTimer: number;
  damage: number;
  lifetime: number;
  age: number;
}

export interface UpgradeEffect {
  playerSpeedMultiplier?: number;
  playerDamageMultiplier?: number;
  fireCooldownMultiplier?: number;
  projectileSpeedMultiplier?: number;
  playerMaxHealthAdd?: number;
  reactorMaxHealthAdd?: number;
  pulseDamageAdd?: number;
  pulseChargeAdd?: number;
  turretInventoryAdd?: number;
  turretDamageMultiplier?: number;
  turretRangeMultiplier?: number;
  dashCooldownMultiplier?: number;
  salvageMultiplierAdd?: number;
  pickupRangeAdd?: number;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  tier: 'common' | 'rare' | 'epic';
  weight: number;
  maxStacks: number;
  effects: UpgradeEffect;
}

export interface ReactorState {
  id: string;
  position: Vector;
  radius: number;
  health: number;
  maxHealth: number;
  pulseCooldown: number;
  pulseCooldownTimer: number;
}

export interface WaveState {
  index: number;
  maxWaves: number;
  bossWave: number;
  status: 'idle' | 'spawning' | 'cleared';
  spawnTimer: number;
  spawnInterval: number;
  spawnQueue: EnemyType[];
  spawnedThisWave: number;
}

export interface GameModifiers {
  playerSpeedMultiplier: number;
  playerDamageMultiplier: number;
  fireCooldownMultiplier: number;
  projectileSpeedMultiplier: number;
  pulseDamageAdd: number;
  turretDamageMultiplier: number;
  turretRangeMultiplier: number;
  dashCooldownMultiplier: number;
  salvageMultiplier: number;
  pickupRangeAdd: number;
}

export interface GameStats {
  score: number;
  combo: number;
  comboTimer: number;
  kills: number;
  wavesCleared: number;
  elapsed: number;
}

export interface InputLatchState {
  dash: boolean;
  deployTurret: boolean;
  pulse: boolean;
  pause: boolean;
}

export interface GameState {
  mode: GameMode;
  previousMode: GameMode;
  seed: number;
  rngState: number;
  time: number;
  nextEntityId: number;
  arena: {
    width: number;
    height: number;
  };
  player: PlayerState;
  reactor: ReactorState;
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  pickups: PickupState[];
  turrets: TurretState[];
  wave: WaveState;
  upgradeChoices: string[];
  modifiers: GameModifiers;
  stats: GameStats;
  inputLatch: InputLatchState;
}
