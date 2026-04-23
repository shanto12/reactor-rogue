import { nextRandom } from '../simulation/random';
import type { GameState, Upgrade } from '../simulation/types';

export const UPGRADES: Upgrade[] = [
  {
    id: 'velocity-injectors',
    name: 'Velocity Injectors',
    description: 'Move 14% faster and extend pickup reach.',
    tier: 'common',
    weight: 12,
    maxStacks: 4,
    effects: {
      playerSpeedMultiplier: 1.14,
      pickupRangeAdd: 8
    }
  },
  {
    id: 'overcharge-rounds',
    name: 'Overcharge Rounds',
    description: 'Player shots deal 24% more damage.',
    tier: 'common',
    weight: 12,
    maxStacks: 5,
    effects: {
      playerDamageMultiplier: 1.24
    }
  },
  {
    id: 'mag-accelerator',
    name: 'Mag Accelerator',
    description: 'Fire 13% faster and launch shots harder.',
    tier: 'common',
    weight: 10,
    maxStacks: 4,
    effects: {
      fireCooldownMultiplier: 0.87,
      projectileSpeedMultiplier: 1.08
    }
  },
  {
    id: 'reactor-plating',
    name: 'Reactor Plating',
    description: 'Increase reactor integrity and repair it now.',
    tier: 'common',
    weight: 9,
    maxStacks: 3,
    effects: {
      reactorMaxHealthAdd: 55
    }
  },
  {
    id: 'nanite-graft',
    name: 'Nanite Graft',
    description: 'Increase pilot health and patch armor immediately.',
    tier: 'common',
    weight: 9,
    maxStacks: 3,
    effects: {
      playerMaxHealthAdd: 24
    }
  },
  {
    id: 'dash-gyros',
    name: 'Dash Gyros',
    description: 'Dash cooldown is reduced by 18%.',
    tier: 'rare',
    weight: 7,
    maxStacks: 3,
    effects: {
      dashCooldownMultiplier: 0.82
    }
  },
  {
    id: 'pulse-capacitor',
    name: 'Pulse Capacitor',
    description: 'Reactor pulse hits harder and starts partly charged.',
    tier: 'rare',
    weight: 7,
    maxStacks: 3,
    effects: {
      pulseDamageAdd: 34,
      pulseChargeAdd: 30
    }
  },
  {
    id: 'fabricator-kit',
    name: 'Fabricator Kit',
    description: 'Gain a turret kit and improve turret tracking range.',
    tier: 'rare',
    weight: 7,
    maxStacks: 3,
    effects: {
      turretInventoryAdd: 1,
      turretRangeMultiplier: 1.18
    }
  },
  {
    id: 'coil-sentries',
    name: 'Coil Sentries',
    description: 'Turrets fire 30% stronger bolts.',
    tier: 'rare',
    weight: 6,
    maxStacks: 3,
    effects: {
      turretDamageMultiplier: 1.3
    }
  },
  {
    id: 'salvage-magnet',
    name: 'Salvage Magnet',
    description: 'Collect more salvage and vacuum pickups farther away.',
    tier: 'rare',
    weight: 6,
    maxStacks: 2,
    effects: {
      salvageMultiplierAdd: 0.2,
      pickupRangeAdd: 22
    }
  },
  {
    id: 'storm-core',
    name: 'Storm Core',
    description: 'Major pulse damage increase and faster weapon cycling.',
    tier: 'epic',
    weight: 3,
    maxStacks: 2,
    effects: {
      pulseDamageAdd: 70,
      fireCooldownMultiplier: 0.78
    }
  },
  {
    id: 'rogue-protocol',
    name: 'Rogue Protocol',
    description: 'Massive shot damage at the cost of relying on aim discipline.',
    tier: 'epic',
    weight: 2,
    maxStacks: 2,
    effects: {
      playerDamageMultiplier: 1.42,
      projectileSpeedMultiplier: 0.94
    }
  }
];

export function getUpgrade(id: string): Upgrade | undefined {
  return UPGRADES.find((upgrade) => upgrade.id === id);
}

function stackCount(state: GameState, upgradeId: string): number {
  return state.player.upgrades.filter((id) => id === upgradeId).length;
}

export function rollUpgradeChoices(state: GameState, count = 3): Upgrade[] {
  const choices: Upgrade[] = [];
  const available = UPGRADES.filter((upgrade) => stackCount(state, upgrade.id) < upgrade.maxStacks);

  while (choices.length < count && choices.length < available.length) {
    const candidates = available.filter((upgrade) => !choices.some((choice) => choice.id === upgrade.id));
    const totalWeight = candidates.reduce((sum, upgrade) => sum + upgrade.weight, 0);
    let roll = nextRandom(state) * totalWeight;
    let selected = candidates[candidates.length - 1];

    for (const upgrade of candidates) {
      roll -= upgrade.weight;
      if (roll <= 0) {
        selected = upgrade;
        break;
      }
    }

    choices.push(selected);
  }

  return choices;
}
