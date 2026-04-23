import Phaser from 'phaser';
import { SoundDirector } from '../../game/audio/SoundDirector';
import { ASSET_KEYS } from '../../game/assets/manifest';
import { BALANCE } from '../../game/content/balance';
import { getUpgrade } from '../../game/content/upgrades';
import { InputController } from '../../game/input/InputController';
import { loadBestRun, loadSettings, saveBestRun, saveSettings } from '../../game/save/storage';
import { createGameState } from '../../game/simulation/state';
import {
  chooseUpgrade,
  deployTurret,
  startRun,
  togglePause,
  triggerPulse,
  updateGame
} from '../../game/simulation/systems';
import type {
  EnemyState,
  GameEvent,
  GameMode,
  GameState,
  PickupState,
  ProjectileState,
  TurretState
} from '../../game/simulation/types';
import { HudController } from '../../ui/HudController';
import type { HudMode, HudSnapshot, MiniMapDot } from '../../ui/hudTypes';
import { ArenaRenderer } from '../view/arenaRenderer';
import { EffectsLayer, type EffectEvent } from '../view/effects';
import { createProceduralTextures } from '../view/proceduralTextures';

export class GameScene extends Phaser.Scene {
  private state!: GameState;
  private inputController!: InputController;
  private hud!: HudController;
  private soundDirector!: SoundDirector;
  private effects!: EffectsLayer;
  private arena?: ArenaRenderer;
  private settings = loadSettings();
  private resultSaved = false;
  private queuedDash = false;

  private playerSprite?: Phaser.GameObjects.Sprite;
  private reactorSprite?: Phaser.GameObjects.Sprite;
  private shieldSprite?: Phaser.GameObjects.Sprite;
  private healthGraphics?: Phaser.GameObjects.Graphics;

  private readonly enemies = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly projectiles = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly pickups = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly turrets = new Map<string, Phaser.GameObjects.Sprite>();

  constructor() {
    super('GameScene');
  }

  preload(): void {
    createProceduralTextures(this);
  }

  create(): void {
    this.state = createGameState(Date.now());
    this.cameras.main.setBackgroundColor('#07090d');
    this.cameras.main.setBounds(0, 0, this.state.arena.width, this.state.arena.height);
    this.arena = new ArenaRenderer(this, {
      x: 0,
      y: 0,
      width: this.state.arena.width,
      height: this.state.arena.height,
      cellSize: 64,
      showBounds: true
    });

    this.effects = new EffectsLayer(this);
    this.soundDirector = new SoundDirector();
    this.soundDirector.setMuted(this.settings.muted);
    this.soundDirector.setVolume(this.settings.volume);
    this.inputController = new InputController(this);
    this.healthGraphics = this.add.graphics().setDepth(120);
    this.createCoreSprites();
    this.createHud();
    this.syncView();
    this.refreshHud();
    this.input.once('pointerdown', () => this.soundDirector.unlock());
    document.body.dataset.gameReady = 'true';
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.state) {
      return;
    }

    const input = this.inputController.update(this.state.player.position);

    if (this.inputController.consumePausePress()) {
      togglePause(this.state);
      this.soundDirector.playUi('click');
    }

    if (this.state.mode === 'playing') {
      if (this.queuedDash) {
        input.dash = true;
        this.queuedDash = false;
      }
      const events: GameEvent[] = [];
      if (this.inputController.consumeDeployPress()) {
        events.push(...deployTurret(this.state));
      }
      if (this.inputController.consumePulsePress()) {
        events.push(...triggerPulse(this.state));
      }
      input.deployTurret = false;
      input.pulse = false;
      events.push(...updateGame(this.state, input, deltaMs / 1000));
      this.dispatchEvents(events);
    }

    this.syncView();
    this.refreshHud();
    this.arena?.updateParallax(this.cameras.main);
  }

  private createCoreSprites(): void {
    this.reactorSprite = this.add
      .sprite(this.state.reactor.position.x, this.state.reactor.position.y, ASSET_KEYS.reactor.core)
      .setDepth(20)
      .setDisplaySize(this.state.reactor.radius * 2.45, this.state.reactor.radius * 2.45);

    this.shieldSprite = this.add
      .sprite(this.state.reactor.position.x, this.state.reactor.position.y, ASSET_KEYS.player.shieldRing)
      .setDepth(19)
      .setDisplaySize(this.state.reactor.radius * 3.35, this.state.reactor.radius * 3.35)
      .setAlpha(0.55);

    this.playerSprite = this.add
      .sprite(this.state.player.position.x, this.state.player.position.y, ASSET_KEYS.player.ship)
      .setDepth(80)
      .setDisplaySize(this.state.player.radius * 2.75, this.state.player.radius * 2.75);

    this.cameras.main.startFollow(this.playerSprite, true, 0.08, 0.08);
  }

  private createHud(): void {
    const root = document.getElementById('ui-root');
    if (!root) {
      throw new Error('Missing #ui-root');
    }

    this.hud = new HudController(root, {
      onStart: () => this.beginRun(),
      onResume: () => {
        if (this.state.mode === 'paused') {
          togglePause(this.state);
        }
      },
      onRestart: () => this.beginRun(),
      onPause: () => togglePause(this.state),
      onChooseUpgrade: (id) => this.dispatchEvents(chooseUpgrade(this.state, id)),
      onDeployTurret: () => this.dispatchEvents(deployTurret(this.state)),
      onPulse: () => this.dispatchEvents(triggerPulse(this.state)),
      onDash: () => {
        this.queuedDash = true;
      },
      onToggleMute: () => {
        this.settings.muted = !this.settings.muted;
        this.soundDirector.setMuted(this.settings.muted);
        saveSettings(this.settings);
      },
      onVolume: (value) => {
        this.settings.volume = value;
        this.soundDirector.setVolume(value);
        saveSettings(this.settings);
      },
      onCloseOverlay: () => {
        if (this.state.mode === 'paused') {
          togglePause(this.state);
        }
      }
    });
  }

  private beginRun(): void {
    this.soundDirector.unlock();
    startRun(this.state);
    this.resultSaved = false;
    this.clearEntitySprites();
    this.dispatchEvents([{ type: 'run-started', message: 'Defend the reactor.' }]);
  }

  private dispatchEvents(events: GameEvent[]): void {
    if (events.length === 0) {
      return;
    }

    this.effects.handleEvents(this.toEffectEvents(events));
    this.soundDirector.handleEvents(events);

    for (const event of events) {
      if (event.message) {
        this.hud.showToast(event.message);
      }
      if (event.type === 'error') {
        this.soundDirector.playUi('deny');
      }
      if ((event.type === 'run-lost' || event.type === 'run-won') && !this.resultSaved) {
        this.resultSaved = true;
        saveBestRun({
          score: this.state.stats.score,
          wavesCleared: this.state.stats.wavesCleared,
          elapsed: this.state.stats.elapsed,
          kills: this.state.stats.kills,
          seed: this.state.seed,
          won: event.type === 'run-won',
          completedAt: Date.now()
        });
      }
      if (event.type === 'player-hit' || event.type === 'reactor-hit') {
        this.cameras.main.shake(110, 0.004);
      }
      if (event.type === 'dash' && this.playerSprite) {
        const ghost = this.add
          .sprite(this.state.player.position.x, this.state.player.position.y, ASSET_KEYS.player.dashGhost)
          .setRotation(this.playerSprite.rotation)
          .setDepth(76)
          .setAlpha(0.62)
          .setDisplaySize(this.state.player.radius * 2.75, this.state.player.radius * 2.75);
        this.tweens.add({
          targets: ghost,
          alpha: 0,
          duration: 220,
          onComplete: () => ghost.destroy()
        });
      }
    }
  }

  private toEffectEvents(events: GameEvent[]): EffectEvent[] {
    const mapped: EffectEvent[] = [];
    for (const event of events) {
      if (!event.position) {
        continue;
      }
      if (event.type === 'shot-fired' || event.type === 'turret-shot' || event.type === 'enemy-shot') {
        mapped.push({
          type: 'muzzleFlash',
          x: event.position.x,
          y: event.position.y,
          color: event.type === 'enemy-shot' ? 0xff5b6c : 0x61e6ff
        });
      } else if (event.type === 'enemy-hit' || event.type === 'projectile-impact') {
        mapped.push({ type: 'hitSpark', x: event.position.x, y: event.position.y, color: 0xffca62 });
        if (event.amount) {
          mapped.push({
            type: 'damageText',
            x: event.position.x,
            y: event.position.y - 12,
            text: Math.round(event.amount),
            color: '#ffca62'
          });
        }
      } else if (event.type === 'enemy-killed') {
        mapped.push({ type: 'shockwave', x: event.position.x, y: event.position.y, radius: 42, color: 0xffca62 });
      } else if (event.type === 'pulse-fired') {
        mapped.push({
          type: 'shockwave',
          x: event.position.x,
          y: event.position.y,
          radius: event.amount ?? BALANCE.reactor.pulseRadius,
          color: 0x61e6ff
        });
      } else if (event.type === 'player-hit' || event.type === 'reactor-hit') {
        mapped.push({ type: 'shockwave', x: event.position.x, y: event.position.y, radius: 34, color: 0xff5b6c });
      } else if (event.type === 'turret-deployed') {
        mapped.push({ type: 'shockwave', x: event.position.x, y: event.position.y, radius: 48, color: 0x7dffb2 });
      } else if (event.type === 'enemy-spawned') {
        mapped.push({ type: 'shockwave', x: event.position.x, y: event.position.y, radius: 28, color: 0xff5b6c });
      }
    }
    return mapped;
  }

  private syncView(): void {
    if (!this.playerSprite || !this.reactorSprite || !this.shieldSprite) {
      return;
    }

    const player = this.state.player;
    this.playerSprite
      .setPosition(player.position.x, player.position.y)
      .setRotation(Math.atan2(player.aim.y, player.aim.x) + Math.PI / 2)
      .setAlpha(player.invulnerableTimer > 0 ? 0.72 : 1);

    const reactorHealth = this.state.reactor.health / this.state.reactor.maxHealth;
    this.reactorSprite.setTint(reactorHealth < 0.3 ? 0xff8a8a : 0xffffff);
    this.shieldSprite.rotation += 0.003;
    this.shieldSprite.setAlpha(0.18 + reactorHealth * 0.36);

    this.syncEnemies();
    this.syncProjectiles();
    this.syncPickups();
    this.syncTurrets();
    this.drawHealthBars();
  }

  private syncEnemies(): void {
    this.reconcile(this.enemies, this.state.enemies, (enemy) =>
      this.add
        .sprite(enemy.position.x, enemy.position.y, this.enemyTexture(enemy))
        .setDepth(50)
        .setDisplaySize(enemy.radius * 2.35, enemy.radius * 2.35)
    );
    for (const enemy of this.state.enemies) {
      const sprite = this.enemies.get(enemy.id);
      if (!sprite) {
        continue;
      }
      sprite
        .setPosition(enemy.position.x, enemy.position.y)
        .setRotation(Math.atan2(enemy.velocity.y, enemy.velocity.x) + Math.PI / 2)
        .setAlpha(Math.min(1, enemy.spawnAge * 3));
      if (enemy.type === 'boss') {
        sprite.rotation += this.time.now * 0.0004;
      }
    }
  }

  private syncProjectiles(): void {
    this.reconcile(this.projectiles, this.state.projectiles, (projectile) =>
      this.add.sprite(projectile.position.x, projectile.position.y, this.projectileTexture(projectile)).setDepth(70)
    );
    for (const projectile of this.state.projectiles) {
      const sprite = this.projectiles.get(projectile.id);
      if (!sprite) {
        continue;
      }
      sprite
        .setPosition(projectile.position.x, projectile.position.y)
        .setRotation(Math.atan2(projectile.velocity.y, projectile.velocity.x));
    }
  }

  private syncPickups(): void {
    this.reconcile(this.pickups, this.state.pickups, (pickup) =>
      this.add
        .sprite(pickup.position.x, pickup.position.y, ASSET_KEYS.pickups.salvage)
        .setDepth(40)
        .setTint(this.pickupTint(pickup))
    );
    for (const pickup of this.state.pickups) {
      const sprite = this.pickups.get(pickup.id);
      if (!sprite) {
        continue;
      }
      sprite
        .setPosition(pickup.position.x, pickup.position.y + Math.sin(this.time.now * 0.005 + pickup.age) * 3)
        .setRotation(this.time.now * 0.002)
        .setTint(this.pickupTint(pickup));
    }
  }

  private syncTurrets(): void {
    this.reconcile(this.turrets, this.state.turrets, (turret) =>
      this.add
        .sprite(turret.position.x, turret.position.y, ASSET_KEYS.turret.base)
        .setDepth(45)
        .setDisplaySize(turret.radius * 2.6, turret.radius * 2.6)
    );
    for (const turret of this.state.turrets) {
      const sprite = this.turrets.get(turret.id);
      if (!sprite) {
        continue;
      }
      const target = this.closestEnemy(turret);
      const angle = target
        ? Math.atan2(target.position.y - turret.position.y, target.position.x - turret.position.x)
        : sprite.rotation + 0.01;
      sprite.setPosition(turret.position.x, turret.position.y).setRotation(angle);
    }
  }

  private reconcile<T extends { id: string }>(
    map: Map<string, Phaser.GameObjects.Sprite>,
    models: T[],
    create: (model: T) => Phaser.GameObjects.Sprite
  ): void {
    const live = new Set(models.map((model) => model.id));
    for (const [id, sprite] of map) {
      if (!live.has(id)) {
        sprite.destroy();
        map.delete(id);
      }
    }
    for (const model of models) {
      if (!map.has(model.id)) {
        map.set(model.id, create(model));
      }
    }
  }

  private drawHealthBars(): void {
    const graphics = this.healthGraphics;
    if (!graphics) {
      return;
    }
    graphics.clear();
    for (const enemy of this.state.enemies) {
      if (enemy.health < enemy.maxHealth) {
        this.drawBar(enemy.position.x, enemy.position.y - enemy.radius - 12, enemy.health / enemy.maxHealth, 0xff5b6c);
      }
    }
    for (const turret of this.state.turrets) {
      this.drawBar(turret.position.x, turret.position.y - turret.radius - 10, turret.health / turret.maxHealth, 0x7dffb2);
    }
  }

  private drawBar(x: number, y: number, ratio: number, color: number): void {
    const graphics = this.healthGraphics;
    if (!graphics) {
      return;
    }
    const width = 34;
    graphics.fillStyle(0x02040a, 0.72);
    graphics.fillRect(x - width / 2, y, width, 4);
    graphics.fillStyle(color, 0.9);
    graphics.fillRect(x - width / 2, y, width * Phaser.Math.Clamp(ratio, 0, 1), 4);
  }

  private refreshHud(): void {
    this.hud.update(this.makeHudSnapshot());
  }

  private makeHudSnapshot(): HudSnapshot {
    const best = loadBestRun();
    const dashDuration = this.state.player.dashCooldown * this.state.modifiers.dashCooldownMultiplier;
    const pulseChargeMissing = Math.max(0, BALANCE.reactor.pulseChargeCost - this.state.player.pulseCharge);
    const pulseRemaining = this.state.reactor.pulseCooldownTimer > 0 ? this.state.reactor.pulseCooldownTimer : pulseChargeMissing;
    const turretAffordable = this.state.player.turretInventory > 0 || this.state.player.salvage >= BALANCE.turret.salvageCost;

    return {
      mode: this.hudMode(this.state.mode),
      wave: this.state.wave.index,
      score: this.state.stats.score,
      combo: Math.max(1, 1 + this.state.stats.combo * BALANCE.combo.scorePerComboStep),
      salvage: this.state.player.salvage,
      playerHp: { current: this.state.player.health, max: this.state.player.maxHealth },
      reactorHp: { current: this.state.reactor.health, max: this.state.reactor.maxHealth },
      dashCooldown: {
        ready: this.state.player.dashCooldownTimer <= 0,
        remaining: this.state.player.dashCooldownTimer,
        duration: dashDuration
      },
      pulseCooldown: {
        ready: this.state.player.pulseCharge >= BALANCE.reactor.pulseChargeCost && this.state.reactor.pulseCooldownTimer <= 0,
        remaining: pulseRemaining,
        duration: this.state.reactor.pulseCooldownTimer > 0 ? this.state.reactor.pulseCooldown : BALANCE.reactor.pulseChargeCost
      },
      turretCooldown: {
        ready: turretAffordable,
        remaining: turretAffordable ? 0 : BALANCE.turret.salvageCost - this.state.player.salvage,
        duration: BALANCE.turret.salvageCost
      },
      upgrades: this.state.player.upgrades.map((id) => getUpgrade(id)?.name ?? id),
      upgradeChoices: this.state.upgradeChoices
        .map((id) => getUpgrade(id))
        .filter((upgrade): upgrade is NonNullable<typeof upgrade> => Boolean(upgrade))
        .map((upgrade) => ({
          id: upgrade.id,
          title: upgrade.name,
          description: upgrade.description,
          rarity: upgrade.tier,
          tag: upgrade.tier
        })),
      objectiveText: this.objectiveText(),
      bestRun: best?.score ?? 0,
      muted: this.settings.muted,
      volume: this.settings.volume,
      minimapDots: this.minimapDots()
    };
  }

  private hudMode(mode: GameMode): HudMode {
    if (mode === 'menu') return 'start';
    if (mode === 'lost') return 'gameOver';
    if (mode === 'won') return 'victory';
    return mode;
  }

  private objectiveText(): string {
    if (this.state.mode === 'playing') {
      if (this.state.wave.status === 'cleared' && this.state.wave.spawnTimer > 0) {
        return `Next wave in ${Math.ceil(this.state.wave.spawnTimer)}. Reposition, collect salvage, reload your line.`;
      }
      if (this.state.wave.index === 0) {
        return 'Defend the reactor. First wave is entering the grid.';
      }
      if (this.state.wave.index === this.state.wave.bossWave) {
        return 'Boss wave: keep moving and trigger the pulse at full charge.';
      }
      return 'Clear hostiles, collect salvage, and keep the core online.';
    }
    if (this.state.mode === 'upgrade') {
      return 'Pick one modification to continue the run.';
    }
    if (this.state.mode === 'paused') {
      return 'Paused';
    }
    return 'Ready';
  }

  private minimapDots(): MiniMapDot[] {
    const dots: MiniMapDot[] = [];
    const add = (id: string, type: MiniMapDot['type'], position: { x: number; y: number }, alert = false) => {
      dots.push({
        id,
        type,
        x: Phaser.Math.Clamp(position.x / this.state.arena.width, 0, 1),
        y: Phaser.Math.Clamp(position.y / this.state.arena.height, 0, 1),
        alert
      });
    };
    add('reactor', 'reactor', this.state.reactor.position, this.state.reactor.health < this.state.reactor.maxHealth * 0.35);
    add('player', 'player', this.state.player.position);
    for (const enemy of this.state.enemies.slice(0, 30)) {
      add(enemy.id, enemy.type === 'boss' ? 'hazard' : 'enemy', enemy.position, enemy.type === 'boss');
    }
    for (const pickup of this.state.pickups.slice(0, 12)) {
      add(pickup.id, 'objective', pickup.position);
    }
    for (const turret of this.state.turrets) {
      add(turret.id, 'turret', turret.position);
    }
    return dots;
  }

  private enemyTexture(enemy: EnemyState): string {
    if (enemy.type === 'bruiser') return ASSET_KEYS.enemies.bruiser;
    if (enemy.type === 'sniper') return ASSET_KEYS.enemies.sniper;
    if (enemy.type === 'boss') return ASSET_KEYS.enemies.boss;
    return ASSET_KEYS.enemies.drone;
  }

  private projectileTexture(projectile: ProjectileState): string {
    if (projectile.owner === 'enemy') return ASSET_KEYS.projectiles.enemyBolt;
    if (projectile.owner === 'turret') return ASSET_KEYS.projectiles.plasmaOrb;
    return ASSET_KEYS.projectiles.playerBolt;
  }

  private pickupTint(pickup: PickupState): number {
    if (pickup.type === 'repair') return 0x7dffb2;
    if (pickup.type === 'charge') return 0xb5a0ff;
    return 0xffca62;
  }

  private closestEnemy(turret: TurretState): EnemyState | undefined {
    let best: EnemyState | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const enemy of this.state.enemies) {
      const candidate = Phaser.Math.Distance.Between(turret.position.x, turret.position.y, enemy.position.x, enemy.position.y);
      if (candidate < bestDistance) {
        bestDistance = candidate;
        best = enemy;
      }
    }
    return best;
  }

  private clearEntitySprites(): void {
    for (const map of [this.enemies, this.projectiles, this.pickups, this.turrets]) {
      for (const sprite of map.values()) {
        sprite.destroy();
      }
      map.clear();
    }
  }
}
