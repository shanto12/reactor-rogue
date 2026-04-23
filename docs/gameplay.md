# Gameplay

Reactor Rogue is a top-down browser roguelite about holding a reactor perimeter through escalating enemy waves.

## Objective

Keep both the pilot and central reactor alive through six waves. The final wave includes a boss. The run ends in victory when the final wave is cleared, and it ends in defeat if pilot armor reaches zero or the reactor is destroyed.

## Core Loop

1. Start a run from the menu.
2. Defend the reactor while enemies spawn around the arena.
3. Collect salvage, repair, and charge pickups from defeated enemies.
4. Deploy turrets and trigger reactor pulses to manage pressure.
5. Clear the wave and choose one field upgrade.
6. Repeat until extraction opens or the reactor goes dark.

## Controls

| Action | Input |
| --- | --- |
| Move | `WASD` or arrow keys |
| Aim | Mouse, trackpad, or pointer direction |
| Fire | Hold primary pointer |
| Dash | `Space` |
| Deploy turret | `E` |
| Reactor pulse | `Q` |
| Pause | `Esc` or `P` |
| Confirm/menu action | `Enter` |

Touch input supports pointer-driven aiming, firing, and movement fallback near the pilot.

## Systems

- Reactor: the protected core. Enemy attacks can damage it directly.
- Pulse: a charged reactor blast. Kills and charge pickups build charge; `Q` fires when fully charged and off cooldown.
- Turrets: temporary sentries. The run starts with one kit; later deployments use kits or salvage.
- Salvage: dropped by enemies and used for turret deployment after kits are spent.
- Repairs: restore pilot armor and reactor integrity.
- Upgrades: chosen between cleared waves to improve weapons, movement, pulse strength, turrets, pickups, or survivability.

## Enemy Pressure

- Drones close quickly and stress positioning.
- Bruisers are slower but heavier.
- Snipers attack from range.
- The boss appears on the final wave with higher health and stronger ranged pressure.

## Player Priorities

- Keep enemies away from the reactor before chasing pickups.
- Save pulse for clustered enemies or boss pressure.
- Place turrets where they can cover the reactor and firing lanes.
- Keep moving; dash is both a repositioning and survival tool.
