import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/game/content/balance';
import { createGameState } from '../src/game/simulation/state';
import { chooseUpgrade, deployTurret, startRun, triggerPulse, updateGame } from '../src/game/simulation/systems';
import type { EnemyState, GameState } from '../src/game/simulation/types';

function createPlayingState(seed = 1234): GameState {
  const state = createGameState(seed);
  startRun(state);
  return state;
}

function createEnemy(state: GameState, overrides: Partial<EnemyState> = {}): EnemyState {
  const template = BALANCE.enemies.drone;
  return {
    id: `enemy-${state.enemies.length + 1}`,
    type: 'drone',
    position: { ...state.reactor.position },
    velocity: { x: 0, y: 0 },
    radius: template.radius,
    health: template.health,
    maxHealth: template.health,
    speed: template.speed,
    damage: template.damage,
    scoreValue: template.scoreValue,
    attackRange: template.attackRange,
    attackCooldown: template.attackCooldown,
    attackTimer: template.attackCooldown,
    projectileSpeed: template.projectileSpeed,
    spawnAge: 0,
    ...overrides
  };
}

describe('Reactor Rogue simulation', () => {
  it('starts a playable run and spawns the first wave', () => {
    const state = createPlayingState();
    const events = updateGame(state, { move: { x: 0, y: 0 }, aim: { x: 1, y: 0 }, fire: false }, 1 / 60);

    expect(state.mode).toBe('playing');
    expect(state.wave.index).toBe(1);
    expect(events.some((event) => event.type === 'wave-started')).toBe(true);
  });

  it('fires player projectiles when firing is held', () => {
    const state = createPlayingState();
    updateGame(state, { move: { x: 0, y: 0 }, aim: { x: 1, y: 0 }, fire: true }, 1 / 60);

    expect(state.projectiles.some((projectile) => projectile.owner === 'player')).toBe(true);
  });

  it('keeps the player inside arena bounds under a large frame delta', () => {
    const state = createPlayingState();
    updateGame(state, { move: { x: -100, y: -100 }, aim: { x: -1, y: 0 }, fire: false, dash: true }, 5);

    expect(state.player.position.x).toBeGreaterThanOrEqual(0);
    expect(state.player.position.y).toBeGreaterThanOrEqual(0);
  });

  it('deploys the starting turret kit before spending salvage', () => {
    const state = createPlayingState();
    state.player.salvage = BALANCE.turret.salvageCost;
    state.player.turretInventory = 1;

    const events = deployTurret(state);

    expect(events).toContainEqual(expect.objectContaining({ type: 'turret-deployed' }));
    expect(state.turrets).toHaveLength(1);
    expect(state.player.turretInventory).toBe(0);
    expect(state.player.salvage).toBe(BALANCE.turret.salvageCost);
  });

  it('spends salvage for turret deployment only after inventory is empty', () => {
    const state = createPlayingState();
    state.player.salvage = BALANCE.turret.salvageCost;
    state.player.turretInventory = 0;

    const events = deployTurret(state);

    expect(events).toContainEqual(expect.objectContaining({ type: 'turret-deployed' }));
    expect(state.turrets).toHaveLength(1);
    expect(state.player.salvage).toBe(0);
  });

  it('rejects turret deployment without inventory or enough salvage', () => {
    const state = createPlayingState();
    state.player.salvage = BALANCE.turret.salvageCost - 1;
    state.player.turretInventory = 0;

    const events = deployTurret(state);

    expect(events).toContainEqual(expect.objectContaining({ type: 'error' }));
    expect(state.turrets).toHaveLength(0);
    expect(state.player.salvage).toBe(BALANCE.turret.salvageCost - 1);
  });

  it('keeps pulse charge intact when the pulse is not ready', () => {
    const state = createPlayingState();
    state.player.pulseCharge = BALANCE.reactor.pulseChargeCost - 1;

    const unchargedEvents = triggerPulse(state);

    expect(unchargedEvents).toContainEqual(expect.objectContaining({ type: 'error' }));
    expect(state.player.pulseCharge).toBe(BALANCE.reactor.pulseChargeCost - 1);
    expect(state.reactor.pulseCooldownTimer).toBe(0);

    state.player.pulseCharge = BALANCE.reactor.pulseChargeCost;
    state.reactor.pulseCooldownTimer = 0.5;

    const coolingDownEvents = triggerPulse(state);

    expect(coolingDownEvents).toContainEqual(expect.objectContaining({ type: 'error' }));
    expect(state.player.pulseCharge).toBe(BALANCE.reactor.pulseChargeCost);
    expect(state.reactor.pulseCooldownTimer).toBe(0.5);
  });

  it('fires a ready pulse once, damages enemies in range, and starts cooldown', () => {
    const state = createPlayingState();
    const closeEnemy = createEnemy(state, { id: 'close' });
    const farEnemy = createEnemy(state, {
      id: 'far',
      position: {
        x: state.reactor.position.x + BALANCE.reactor.pulseRadius + BALANCE.enemies.drone.radius + 1,
        y: state.reactor.position.y
      }
    });
    state.enemies.push(closeEnemy, farEnemy);
    state.player.pulseCharge = BALANCE.reactor.pulseChargeCost;

    const events = triggerPulse(state);

    expect(events).toContainEqual(expect.objectContaining({ type: 'pulse-fired' }));
    expect(events).toContainEqual(expect.objectContaining({ type: 'enemy-killed', entityId: closeEnemy.id }));
    expect(state.enemies.map((enemy) => enemy.id)).toEqual([farEnemy.id]);
    expect(state.player.pulseCharge).toBe(0);
    expect(state.reactor.pulseCooldownTimer).toBe(BALANCE.reactor.pulseCooldown);
  });

  it('applies upgrade effects and returns to play', () => {
    const state = createPlayingState();
    state.mode = 'upgrade';
    state.upgradeChoices = ['fabricator-kit'];
    const startingInventory = state.player.turretInventory;

    const events = chooseUpgrade(state, 'fabricator-kit');

    expect(events).toContainEqual(expect.objectContaining({ type: 'upgrade-chosen', id: 'fabricator-kit' }));
    expect(events).toContainEqual(expect.objectContaining({ type: 'wave-break-started' }));
    expect(state.mode).toBe('playing');
    expect(state.wave.status).toBe('cleared');
    expect(state.wave.spawnTimer).toBe(BALANCE.waves.waveBreak);
    expect(state.upgradeChoices).toEqual([]);
    expect(state.player.upgrades).toContain('fabricator-kit');
    expect(state.player.turretInventory).toBe(startingInventory + 1);
    expect(state.modifiers.turretRangeMultiplier).toBeCloseTo(1.18);
  });

  it('waits briefly after an upgrade before starting the next wave', () => {
    const state = createPlayingState();
    state.mode = 'upgrade';
    state.wave.index = 1;
    state.upgradeChoices = ['velocity-injectors'];

    chooseUpgrade(state, 'velocity-injectors');
    const earlyEvents = updateGame(state, { move: { x: 0, y: 0 }, aim: { x: 1, y: 0 } }, BALANCE.waves.waveBreak / 2);

    expect(state.wave.status).toBe('cleared');
    expect(state.wave.index).toBe(1);
    expect(earlyEvents.some((event) => event.type === 'wave-started')).toBe(false);

    const laterEvents = Array.from({ length: 4 }).flatMap(() =>
      updateGame(state, { move: { x: 0, y: 0 }, aim: { x: 1, y: 0 } }, BALANCE.maxFrameDt)
    );

    expect(state.wave.status).toBe('spawning');
    expect(state.wave.index).toBe(2);
    expect(laterEvents).toContainEqual(expect.objectContaining({ type: 'wave-started', wave: 2 }));
  });

  it('does not apply upgrades outside the upgrade phase', () => {
    const state = createPlayingState();

    const events = chooseUpgrade(state, 'pulse-capacitor');

    expect(events).toEqual([]);
    expect(state.player.upgrades).toEqual([]);
    expect(state.modifiers.pulseDamageAdd).toBe(0);
    expect(state.player.pulseCharge).toBe(0);
  });
});
