export type HudMode = 'start' | 'playing' | 'paused' | 'upgrade' | 'gameOver' | 'victory';

export type CooldownSnapshot = {
  ready: boolean;
  remaining: number;
  duration: number;
};

export type HealthSnapshot = {
  current: number;
  max: number;
};

export type UpgradeChoiceSnapshot = {
  id: string;
  title: string;
  description: string;
  rarity?: 'common' | 'uncommon' | 'rare' | 'epic';
  tag?: string;
};

export type MiniMapDot = {
  id: string;
  x: number;
  y: number;
  type: 'player' | 'reactor' | 'enemy' | 'turret' | 'objective' | 'hazard';
  alert?: boolean;
};

export type HudSnapshot = {
  mode: HudMode;
  wave: number;
  score: number;
  combo: number;
  salvage: number;
  playerHp: HealthSnapshot;
  reactorHp: HealthSnapshot;
  dashCooldown: CooldownSnapshot;
  pulseCooldown: CooldownSnapshot;
  turretCooldown: CooldownSnapshot;
  upgrades: string[];
  upgradeChoices: UpgradeChoiceSnapshot[];
  objectiveText: string;
  bestRun: number;
  muted: boolean;
  volume: number;
  minimapDots: MiniMapDot[];
};
