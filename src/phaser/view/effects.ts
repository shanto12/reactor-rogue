import Phaser from 'phaser';

export type EffectColor = number | string;

export type EffectEvent =
  | {
      type: 'muzzleFlash' | 'muzzle-flash' | 'shot';
      x: number;
      y: number;
      color?: EffectColor;
    }
  | {
      type: 'hitSpark' | 'hit-spark' | 'hit';
      x: number;
      y: number;
      color?: EffectColor;
    }
  | {
      type: 'shockwave' | 'blast';
      x: number;
      y: number;
      radius?: number;
      color?: EffectColor;
    }
  | {
      type: 'damageText' | 'damage-text' | 'damage';
      x: number;
      y: number;
      text?: string | number;
      amount?: string | number;
      color?: EffectColor;
    };

type EffectEventInput = EffectEvent | readonly EffectEvent[] | Iterable<EffectEvent> | null | undefined;

export class EffectsLayer {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Container;
  private destroyed = false;

  constructor(scene: Phaser.Scene, depth = 500) {
    this.scene = scene;
    this.layer = scene.add.container(0, 0).setDepth(depth);
  }

  handleEvents(events: EffectEventInput): void {
    if (!events || this.destroyed) {
      return;
    }

    const list = isIterable(events) ? events : [events];
    for (const event of list) {
      switch (event.type) {
        case 'muzzleFlash':
        case 'muzzle-flash':
        case 'shot':
          this.muzzleFlash(event.x, event.y, event.color);
          break;
        case 'hitSpark':
        case 'hit-spark':
        case 'hit':
          this.hitSpark(event.x, event.y, event.color);
          break;
        case 'shockwave':
        case 'blast':
          this.shockwave(event.x, event.y, event.radius ?? 72, event.color);
          break;
        case 'damageText':
        case 'damage-text':
        case 'damage':
          this.damageText(event.x, event.y, String(event.text ?? event.amount ?? ''), event.color);
          break;
      }
    }
  }

  muzzleFlash(x: number, y: number, color: EffectColor = 0xffc85a): void {
    if (this.destroyed) {
      return;
    }

    const flash = this.scene.add.graphics({ x, y });
    this.layer.add(flash);
    const resolvedColor = resolveColor(color);

    flash.fillStyle(resolvedColor, 0.95);
    flash.fillTriangle(0, 0, 28, -9, 28, 9);
    flash.fillStyle(0xffffff, 0.9);
    flash.fillTriangle(2, 0, 17, -4, 17, 4);
    flash.fillStyle(resolvedColor, 0.32);
    flash.fillCircle(22, 0, 11);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 1.45,
      scaleY: 1.45,
      duration: 120,
      ease: 'Cubic.easeOut',
      onComplete: () => flash.destroy()
    });
  }

  hitSpark(x: number, y: number, color: EffectColor = 0xffc85a): void {
    if (this.destroyed) {
      return;
    }

    const spark = this.scene.add.graphics({ x, y });
    this.layer.add(spark);
    const resolvedColor = resolveColor(color);

    spark.lineStyle(3, resolvedColor, 0.95);
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI * 2 * i) / 8;
      const inner = i % 2 === 0 ? 4 : 2;
      const outer = i % 2 === 0 ? 20 : 13;
      spark.lineBetween(Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer);
    }
    spark.fillStyle(0xffffff, 0.9);
    spark.fillCircle(0, 0, 3);

    this.scene.tweens.add({
      targets: spark,
      alpha: 0,
      angle: 35,
      scale: 1.6,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => spark.destroy()
    });
  }

  shockwave(x: number, y: number, radius: number, color: EffectColor = 0x6ee7ff): void {
    if (this.destroyed) {
      return;
    }

    const wave = this.scene.add.graphics({ x, y });
    this.layer.add(wave);
    const resolvedColor = resolveColor(color);
    const startRadius = Math.max(8, radius * 0.2);

    wave.lineStyle(3, resolvedColor, 0.7);
    wave.strokeCircle(0, 0, startRadius);

    this.scene.tweens.add({
      targets: wave,
      alpha: 0,
      scale: radius / startRadius,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy()
    });
  }

  damageText(x: number, y: number, text: string, color: EffectColor = '#d8f7ff'): void {
    if (this.destroyed || text.length === 0) {
      return;
    }

    const label = this.scene.add
      .text(x, y, text, {
        color: colorToCss(color),
        fontFamily: 'Arial, sans-serif',
        fontSize: '16px',
        fontStyle: '700',
        stroke: '#071018',
        strokeThickness: 4
      })
      .setOrigin(0.5);
    this.layer.add(label);

    this.scene.tweens.add({
      targets: label,
      y: y - 30,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy()
    });
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.scene.tweens.killTweensOf(this.layer.getAll());
    this.layer.destroy(true);
  }
}

function isIterable(value: EffectEventInput): value is Iterable<EffectEvent> {
  return typeof value === 'object' && value !== null && Symbol.iterator in value;
}

function resolveColor(color: EffectColor): number {
  if (typeof color === 'number') {
    return color;
  }

  return Phaser.Display.Color.HexStringToColor(color).color;
}

function colorToCss(color: EffectColor): string {
  if (typeof color === 'string') {
    return color;
  }

  return `#${color.toString(16).padStart(6, '0')}`;
}
