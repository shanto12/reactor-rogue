export const ASSET_KEYS = {
  player: {
    ship: 'rr.player.ship',
    shieldRing: 'rr.player.shield-ring',
    dashGhost: 'rr.player.dash-ghost'
  },
  reactor: {
    core: 'rr.reactor.core'
  },
  enemies: {
    drone: 'rr.enemy.drone',
    bruiser: 'rr.enemy.bruiser',
    sniper: 'rr.enemy.sniper',
    boss: 'rr.enemy.boss'
  },
  projectiles: {
    playerBolt: 'rr.projectile.player-bolt',
    enemyBolt: 'rr.projectile.enemy-bolt',
    sniperShot: 'rr.projectile.sniper-shot',
    plasmaOrb: 'rr.projectile.plasma-orb'
  },
  turret: {
    base: 'rr.turret.base'
  },
  pickups: {
    salvage: 'rr.pickup.salvage'
  },
  hazards: {
    mine: 'rr.hazard.mine',
    mineTelegraph: 'rr.hazard.mine-telegraph'
  },
  background: {
    tile: 'rr.background.tile',
    gridTile: 'rr.background.grid-tile',
    nebulaParticleBlue: 'rr.background.nebula-particle-blue',
    nebulaParticleRose: 'rr.background.nebula-particle-rose',
    nebulaParticleGold: 'rr.background.nebula-particle-gold'
  },
  fx: {
    muzzleFlash: 'rr.fx.muzzle-flash',
    hitSpark: 'rr.fx.hit-spark',
    shockwave: 'rr.fx.shockwave'
  }
} as const;

export type AssetKeys = typeof ASSET_KEYS;
