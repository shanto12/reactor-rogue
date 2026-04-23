import Phaser from 'phaser';
import { ASSET_KEYS } from '../../game/assets/manifest';

export interface ArenaBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArenaRendererConfig extends ArenaBounds {
  cellSize?: number;
  depth?: number;
  showBounds?: boolean;
}

export interface MinimapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PointLike {
  x: number;
  y: number;
}

export class ArenaRenderer {
  private readonly scene: Phaser.Scene;
  private readonly bounds: ArenaBounds;
  private readonly cellSize: number;
  private readonly background: Phaser.GameObjects.TileSprite;
  private readonly grid: Phaser.GameObjects.Graphics;
  private readonly boundsVisible: boolean;

  constructor(scene: Phaser.Scene, config: ArenaRendererConfig) {
    this.scene = scene;
    this.bounds = {
      x: config.x,
      y: config.y,
      width: config.width,
      height: config.height
    };
    this.cellSize = config.cellSize ?? 64;
    this.boundsVisible = config.showBounds ?? true;

    const depth = config.depth ?? -100;
    this.background = scene.add
      .tileSprite(
        this.bounds.x + this.bounds.width / 2,
        this.bounds.y + this.bounds.height / 2,
        this.bounds.width,
        this.bounds.height,
        ASSET_KEYS.background.tile
      )
      .setDepth(depth)
      .setOrigin(0.5);

    this.grid = scene.add.graphics().setDepth(depth + 1);
    this.redraw();
  }

  redraw(): void {
    this.grid.clear();
    this.grid.lineStyle(1, 0x6ee7ff, 0.12);

    const startX = alignToStep(this.bounds.x, this.cellSize);
    const endX = this.bounds.x + this.bounds.width;
    for (let x = startX; x <= endX; x += this.cellSize) {
      this.grid.lineBetween(x, this.bounds.y, x, this.bounds.y + this.bounds.height);
    }

    const startY = alignToStep(this.bounds.y, this.cellSize);
    const endY = this.bounds.y + this.bounds.height;
    for (let y = startY; y <= endY; y += this.cellSize) {
      this.grid.lineBetween(this.bounds.x, y, this.bounds.x + this.bounds.width, y);
    }

    if (this.boundsVisible) {
      this.grid.lineStyle(3, 0xffc85a, 0.38);
      this.grid.strokeRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height);
    }
  }

  updateParallax(camera: Phaser.Cameras.Scene2D.Camera, factor = 0.08): void {
    this.background.tilePositionX = camera.scrollX * factor;
    this.background.tilePositionY = camera.scrollY * factor;
  }

  setVisible(visible: boolean): void {
    this.background.setVisible(visible);
    this.grid.setVisible(visible);
  }

  destroy(): void {
    this.background.destroy();
    this.grid.destroy();
  }
}

export class MinimapProjector {
  constructor(
    private readonly world: ArenaBounds,
    private readonly minimap: MinimapRect
  ) {}

  project(point: PointLike): PointLike {
    return projectWorldToMinimap(point, this.world, this.minimap);
  }

  projectClamped(point: PointLike): PointLike {
    const projected = this.project(point);
    return {
      x: Phaser.Math.Clamp(projected.x, this.minimap.x, this.minimap.x + this.minimap.width),
      y: Phaser.Math.Clamp(projected.y, this.minimap.y, this.minimap.y + this.minimap.height)
    };
  }

  projectRadius(radius: number): number {
    return projectRadiusToMinimap(radius, this.world, this.minimap);
  }

  contains(point: PointLike): boolean {
    return (
      point.x >= this.world.x &&
      point.x <= this.world.x + this.world.width &&
      point.y >= this.world.y &&
      point.y <= this.world.y + this.world.height
    );
  }
}

export function createArenaRenderer(scene: Phaser.Scene, config: ArenaRendererConfig): ArenaRenderer {
  return new ArenaRenderer(scene, config);
}

export function projectWorldToMinimap(point: PointLike, world: ArenaBounds, minimap: MinimapRect): PointLike {
  const normalizedX = (point.x - world.x) / world.width;
  const normalizedY = (point.y - world.y) / world.height;
  return {
    x: minimap.x + normalizedX * minimap.width,
    y: minimap.y + normalizedY * minimap.height
  };
}

export function projectRadiusToMinimap(radius: number, world: ArenaBounds, minimap: MinimapRect): number {
  const scale = Math.min(minimap.width / world.width, minimap.height / world.height);
  return radius * scale;
}

export function drawMinimapFrame(
  graphics: Phaser.GameObjects.Graphics,
  minimap: MinimapRect,
  color = 0x6ee7ff
): void {
  graphics.lineStyle(1, color, 0.38);
  graphics.strokeRect(minimap.x, minimap.y, minimap.width, minimap.height);
  graphics.fillStyle(color, 0.06);
  graphics.fillRect(minimap.x, minimap.y, minimap.width, minimap.height);
}

function alignToStep(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}
