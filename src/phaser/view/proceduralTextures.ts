import Phaser from 'phaser';
import { ASSET_KEYS } from '../../game/assets/manifest';

type DrawTexture = (graphics: Phaser.GameObjects.Graphics) => void;
type DrawCanvasTexture = (context: CanvasRenderingContext2D, width: number, height: number) => void;

const COLORS = {
  ink: 0x071018,
  panel: 0x0d2632,
  hull: 0xd8f7ff,
  cyan: 0x6ee7ff,
  blue: 0x2877ff,
  rose: 0xff4f8b,
  amber: 0xffc85a,
  green: 0x55f09d,
  violet: 0xa78bfa,
  white: 0xffffff
} as const;

export function createProceduralTextures(scene: Phaser.Scene): void {
  createCanvasTexture(scene, ASSET_KEYS.background.tile, 256, 256, drawBackgroundTile);
  createCanvasTexture(scene, ASSET_KEYS.background.gridTile, 64, 64, drawGridTile);
  createNebulaParticle(scene, ASSET_KEYS.background.nebulaParticleBlue, '#6ee7ff');
  createNebulaParticle(scene, ASSET_KEYS.background.nebulaParticleRose, '#ff4f8b');
  createNebulaParticle(scene, ASSET_KEYS.background.nebulaParticleGold, '#ffc85a');

  const graphics = scene.add.graphics();
  graphics.setVisible(false);

  bake(graphics, ASSET_KEYS.player.ship, 64, 64, drawPlayerShip);
  bake(graphics, ASSET_KEYS.player.shieldRing, 80, 80, drawShieldRing);
  bake(graphics, ASSET_KEYS.player.dashGhost, 64, 64, drawDashGhost);
  bake(graphics, ASSET_KEYS.reactor.core, 96, 96, drawReactor);

  bake(graphics, ASSET_KEYS.enemies.drone, 52, 52, (g) => drawDrone(g, COLORS.rose));
  bake(graphics, ASSET_KEYS.enemies.bruiser, 72, 72, drawBruiser);
  bake(graphics, ASSET_KEYS.enemies.sniper, 68, 68, drawSniper);
  bake(graphics, ASSET_KEYS.enemies.boss, 128, 128, drawBoss);

  bake(graphics, ASSET_KEYS.projectiles.playerBolt, 28, 12, (g) => drawBolt(g, COLORS.cyan, COLORS.blue));
  bake(graphics, ASSET_KEYS.projectiles.enemyBolt, 28, 12, (g) => drawBolt(g, COLORS.rose, COLORS.amber));
  bake(graphics, ASSET_KEYS.projectiles.sniperShot, 42, 10, drawSniperShot);
  bake(graphics, ASSET_KEYS.projectiles.plasmaOrb, 26, 26, drawPlasmaOrb);

  bake(graphics, ASSET_KEYS.turret.base, 56, 56, drawTurret);
  bake(graphics, ASSET_KEYS.pickups.salvage, 32, 32, drawSalvage);
  bake(graphics, ASSET_KEYS.hazards.mine, 40, 40, drawMine);
  bake(graphics, ASSET_KEYS.hazards.mineTelegraph, 80, 80, drawMineTelegraph);
  bake(graphics, ASSET_KEYS.fx.muzzleFlash, 40, 24, drawMuzzleFlashTexture);
  bake(graphics, ASSET_KEYS.fx.hitSpark, 40, 40, drawHitSparkTexture);
  bake(graphics, ASSET_KEYS.fx.shockwave, 96, 96, drawShockwaveTexture);

  graphics.destroy();
}

function bake(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
  width: number,
  height: number,
  draw: DrawTexture
): void {
  if (graphics.scene.textures.exists(key)) {
    return;
  }

  graphics.clear();
  draw(graphics);
  graphics.generateTexture(key, width, height);
  graphics.clear();
}

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: DrawCanvasTexture
): void {
  if (scene.textures.exists(key)) {
    return;
  }

  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) {
    return;
  }

  const context = texture.getContext();
  context.clearRect(0, 0, width, height);
  draw(context, width, height);
  texture.refresh();
}

function drawBackgroundTile(context: CanvasRenderingContext2D, width: number, height: number): void {
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#071018');
  gradient.addColorStop(0.55, '#0b1d2a');
  gradient.addColorStop(1, '#130f24');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = 'rgba(110, 231, 255, 0.08)';
  context.lineWidth = 1;
  for (let x = 0; x <= width; x += 32) {
    context.beginPath();
    context.moveTo(x + 0.5, 0);
    context.lineTo(x + 0.5, height);
    context.stroke();
  }
  for (let y = 0; y <= height; y += 32) {
    context.beginPath();
    context.moveTo(0, y + 0.5);
    context.lineTo(width, y + 0.5);
    context.stroke();
  }

  drawDust(context, width, height, 42, 'rgba(216, 247, 255, 0.36)');
  drawDust(context, width, height, 18, 'rgba(255, 79, 139, 0.2)');
}

function drawGridTile(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.clearRect(0, 0, width, height);
  context.strokeStyle = 'rgba(110, 231, 255, 0.18)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0.5, 0);
  context.lineTo(0.5, height);
  context.moveTo(0, 0.5);
  context.lineTo(width, 0.5);
  context.stroke();

  context.strokeStyle = 'rgba(255, 200, 90, 0.12)';
  context.strokeRect(0.5, 0.5, width - 1, height - 1);
}

function createNebulaParticle(scene: Phaser.Scene, key: string, color: string): void {
  createCanvasTexture(scene, key, 48, 48, (context, width, height) => {
    const gradient = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.42, colorToRgba(color, 0.24));
    gradient.addColorStop(1, colorToRgba(color, 0));
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  });
}

function drawDust(context: CanvasRenderingContext2D, width: number, height: number, count: number, color: string): void {
  context.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const x = (i * 67 + 23) % width;
    const y = (i * 37 + 41) % height;
    const radius = i % 7 === 0 ? 1.4 : 0.8;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function colorToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawPlayerShip(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.cyan, 0.24);
  g.fillTriangle(32, 4, 10, 58, 32, 48);
  g.fillTriangle(32, 4, 54, 58, 32, 48);
  g.fillStyle(COLORS.hull, 1);
  g.fillTriangle(32, 5, 18, 48, 46, 48);
  g.fillStyle(COLORS.panel, 1);
  g.fillTriangle(32, 14, 25, 37, 39, 37);
  g.fillStyle(COLORS.blue, 0.9);
  g.fillCircle(32, 30, 6);
  g.lineStyle(2, COLORS.cyan, 0.95);
  g.strokeTriangle(32, 5, 18, 48, 46, 48);
  g.lineStyle(3, COLORS.amber, 0.8);
  g.lineBetween(24, 51, 20, 61);
  g.lineBetween(40, 51, 44, 61);
}

function drawDashGhost(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.cyan, 0.18);
  g.fillTriangle(32, 5, 18, 48, 46, 48);
  g.lineStyle(2, COLORS.cyan, 0.34);
  g.strokeTriangle(32, 5, 18, 48, 46, 48);
}

function drawShieldRing(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(4, COLORS.cyan, 0.68);
  g.strokeCircle(40, 40, 32);
  g.lineStyle(2, COLORS.white, 0.4);
  g.beginPath();
  g.arc(40, 40, 35, Phaser.Math.DegToRad(205), Phaser.Math.DegToRad(330));
  g.strokePath();
  g.lineStyle(2, COLORS.blue, 0.32);
  g.strokeCircle(40, 40, 24);
}

function drawReactor(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.cyan, 0.08);
  g.fillCircle(48, 48, 44);
  g.lineStyle(4, COLORS.cyan, 0.42);
  g.strokeCircle(48, 48, 38);
  g.lineStyle(2, COLORS.amber, 0.85);
  g.strokeCircle(48, 48, 26);
  g.fillStyle(COLORS.blue, 0.55);
  g.fillCircle(48, 48, 20);
  g.fillStyle(COLORS.white, 0.9);
  g.fillCircle(48, 48, 9);
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI * 2 * i) / 6;
    const x = 48 + Math.cos(angle) * 34;
    const y = 48 + Math.sin(angle) * 34;
    g.fillStyle(COLORS.amber, 0.95);
    g.fillCircle(x, y, 4);
  }
}

function drawDrone(g: Phaser.GameObjects.Graphics, accent: number): void {
  g.fillStyle(COLORS.ink, 0.95);
  g.fillCircle(26, 26, 18);
  g.fillStyle(accent, 0.92);
  g.fillTriangle(26, 5, 43, 34, 9, 34);
  g.fillStyle(COLORS.panel, 1);
  g.fillCircle(26, 27, 11);
  g.lineStyle(2, accent, 0.9);
  g.strokeCircle(26, 26, 19);
  g.fillStyle(COLORS.white, 0.8);
  g.fillCircle(26, 26, 4);
}

function drawBruiser(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.rose, 0.18);
  g.fillCircle(36, 36, 31);
  g.fillStyle(0x26111d, 1);
  g.fillRect(14, 18, 44, 36);
  g.fillStyle(COLORS.rose, 0.95);
  g.fillTriangle(14, 18, 4, 36, 14, 54);
  g.fillTriangle(58, 18, 68, 36, 58, 54);
  g.lineStyle(3, COLORS.rose, 0.9);
  g.strokeRect(14, 18, 44, 36);
  g.fillStyle(COLORS.amber, 0.9);
  g.fillCircle(36, 36, 8);
}

function drawSniper(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x10172a, 1);
  g.fillTriangle(34, 5, 10, 56, 58, 56);
  g.fillStyle(COLORS.violet, 0.9);
  g.fillTriangle(34, 10, 27, 49, 41, 49);
  g.lineStyle(2, COLORS.violet, 0.95);
  g.strokeTriangle(34, 5, 10, 56, 58, 56);
  g.lineStyle(3, COLORS.rose, 0.85);
  g.lineBetween(34, 8, 34, 0);
  g.fillStyle(COLORS.white, 0.85);
  g.fillCircle(34, 33, 5);
}

function drawBoss(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.rose, 0.15);
  g.fillCircle(64, 64, 60);
  g.fillStyle(0x1b1025, 1);
  g.fillTriangle(64, 8, 15, 50, 113, 50);
  g.fillTriangle(64, 120, 15, 78, 113, 78);
  g.fillStyle(0x281535, 1);
  g.fillCircle(64, 64, 34);
  g.lineStyle(4, COLORS.rose, 0.9);
  g.strokeCircle(64, 64, 44);
  g.lineStyle(2, COLORS.amber, 0.8);
  g.strokeCircle(64, 64, 24);
  g.fillStyle(COLORS.white, 0.95);
  g.fillCircle(64, 64, 9);
  g.fillStyle(COLORS.rose, 1);
  g.fillCircle(34, 64, 5);
  g.fillCircle(94, 64, 5);
}

function drawBolt(g: Phaser.GameObjects.Graphics, core: number, edge: number): void {
  g.fillStyle(edge, 0.28);
  g.fillRoundedRect(0, 2, 28, 8, 4);
  g.fillStyle(core, 0.92);
  g.fillRoundedRect(5, 4, 18, 4, 2);
  g.fillStyle(COLORS.white, 0.9);
  g.fillCircle(22, 6, 2);
}

function drawSniperShot(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, COLORS.rose, 0.85);
  g.lineBetween(2, 5, 40, 5);
  g.lineStyle(1, COLORS.white, 1);
  g.lineBetween(10, 5, 36, 5);
}

function drawPlasmaOrb(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.violet, 0.25);
  g.fillCircle(13, 13, 12);
  g.fillStyle(COLORS.rose, 0.72);
  g.fillCircle(13, 13, 8);
  g.fillStyle(COLORS.white, 0.95);
  g.fillCircle(10, 10, 3);
}

function drawTurret(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.panel, 1);
  g.fillCircle(28, 28, 20);
  g.fillStyle(COLORS.ink, 1);
  g.fillRect(23, 4, 10, 28);
  g.fillStyle(COLORS.cyan, 0.88);
  g.fillCircle(28, 28, 10);
  g.lineStyle(3, COLORS.cyan, 0.75);
  g.strokeCircle(28, 28, 21);
  g.lineStyle(2, COLORS.amber, 0.8);
  g.lineBetween(28, 6, 28, 28);
}

function drawSalvage(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.amber, 0.2);
  g.fillCircle(16, 16, 15);
  g.fillStyle(COLORS.amber, 0.95);
  g.fillTriangle(16, 3, 29, 16, 16, 29);
  g.fillStyle(COLORS.green, 0.95);
  g.fillTriangle(16, 3, 3, 16, 16, 29);
  g.lineStyle(2, COLORS.white, 0.75);
  g.strokeCircle(16, 16, 10);
}

function drawMine(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x180b12, 1);
  g.fillCircle(20, 20, 14);
  g.lineStyle(3, COLORS.rose, 0.9);
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    g.lineBetween(20, 20, 20 + Math.cos(angle) * 19, 20 + Math.sin(angle) * 19);
  }
  g.fillStyle(COLORS.rose, 0.95);
  g.fillCircle(20, 20, 7);
  g.fillStyle(COLORS.white, 0.9);
  g.fillCircle(17, 17, 2);
}

function drawMineTelegraph(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, COLORS.rose, 0.32);
  g.strokeCircle(40, 40, 34);
  g.lineStyle(2, COLORS.rose, 0.48);
  g.strokeCircle(40, 40, 22);
  g.lineStyle(2, COLORS.white, 0.25);
  g.lineBetween(40, 4, 40, 76);
  g.lineBetween(4, 40, 76, 40);
}

function drawMuzzleFlashTexture(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(COLORS.amber, 0.85);
  g.fillTriangle(2, 12, 25, 2, 25, 22);
  g.fillStyle(COLORS.white, 0.95);
  g.fillTriangle(4, 12, 18, 7, 18, 17);
  g.fillStyle(COLORS.rose, 0.45);
  g.fillCircle(28, 12, 10);
}

function drawHitSparkTexture(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, COLORS.amber, 0.9);
  g.lineBetween(20, 2, 20, 38);
  g.lineBetween(2, 20, 38, 20);
  g.lineStyle(2, COLORS.white, 0.8);
  g.lineBetween(7, 7, 33, 33);
  g.lineBetween(33, 7, 7, 33);
}

function drawShockwaveTexture(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(4, COLORS.cyan, 0.42);
  g.strokeCircle(48, 48, 40);
  g.lineStyle(2, COLORS.white, 0.2);
  g.strokeCircle(48, 48, 32);
}
