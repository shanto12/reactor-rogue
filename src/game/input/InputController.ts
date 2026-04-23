import Phaser from 'phaser';
import { DEFAULT_BINDINGS, emptyInputState, type ActionName } from './actions';
import type { InputState, Vector } from '../simulation/types';

type KeyLookup = Partial<Record<ActionName, Phaser.Input.Keyboard.Key[]>>;

const CODE_TO_PHASER_KEY: Readonly<Record<string, number>> = {
  ArrowUp: Phaser.Input.Keyboard.KeyCodes.UP,
  ArrowDown: Phaser.Input.Keyboard.KeyCodes.DOWN,
  ArrowLeft: Phaser.Input.Keyboard.KeyCodes.LEFT,
  ArrowRight: Phaser.Input.Keyboard.KeyCodes.RIGHT,
  Enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
  Escape: Phaser.Input.Keyboard.KeyCodes.ESC,
  KeyA: Phaser.Input.Keyboard.KeyCodes.A,
  KeyD: Phaser.Input.Keyboard.KeyCodes.D,
  KeyE: Phaser.Input.Keyboard.KeyCodes.E,
  KeyP: Phaser.Input.Keyboard.KeyCodes.P,
  KeyQ: Phaser.Input.Keyboard.KeyCodes.Q,
  KeyS: Phaser.Input.Keyboard.KeyCodes.S,
  KeyW: Phaser.Input.Keyboard.KeyCodes.W,
  Space: Phaser.Input.Keyboard.KeyCodes.SPACE
};

const MOBILE_MOVE_DEADZONE = 38;
const MOBILE_MOVE_MAX_DISTANCE = 180;

function normalizeVector(x: number, y: number): Vector {
  const length = Math.hypot(x, y);
  if (length <= 0.0001) {
    return { x: 0, y: 0 };
  }

  return { x: x / length, y: y / length };
}

function cloneVector(vector: Vector): Vector {
  return { x: vector.x, y: vector.y };
}

export class InputController {
  private readonly scene: Phaser.Scene;
  private readonly keys: KeyLookup = {};
  private readonly hasTouchInput: boolean;
  private readonly actionDown: Record<ActionName, boolean>;
  private readonly actionPressed: Record<ActionName, boolean>;
  private lastAim: Vector = { x: 1, y: 0 };
  private lastPointerScreen: Vector | null = null;
  private lastPointerMoveAt = Number.NEGATIVE_INFINITY;
  private destroyed = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.hasTouchInput = Boolean(scene.sys.game.device.input.touch);
    this.actionDown = this.createActionState(false);
    this.actionPressed = this.createActionState(false);
    this.bindKeyboard();
  }

  update(playerWorld: { x: number; y: number }): InputState {
    if (this.destroyed) {
      return emptyInputState();
    }

    const previousDown = { ...this.actionDown };
    this.refreshActionDown(playerWorld);

    for (const action of Object.keys(this.actionDown) as ActionName[]) {
      this.actionPressed[action] = this.actionDown[action] && !previousDown[action];
    }

    const movement = this.readMovement(playerWorld);
    const aim = this.readAim(playerWorld, movement);

    if (aim.x !== 0 || aim.y !== 0) {
      this.lastAim = cloneVector(aim);
    }

    return {
      move: movement,
      aim: cloneVector(this.lastAim),
      fire: this.actionDown.fire,
      dash: this.actionPressed.dash,
      deployTurret: this.actionPressed.deployTurret,
      pulse: this.actionPressed.pulse,
      pause: this.actionPressed.pause
    };
  }

  consumePausePress(): boolean {
    return this.consumePress('pause');
  }

  consumeDeployPress(): boolean {
    return this.consumePress('deployTurret');
  }

  consumePulsePress(): boolean {
    return this.consumePress('pulse');
  }

  consumeInteractPress(): boolean {
    return this.consumePress('interact');
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    for (const keyList of Object.values(this.keys)) {
      for (const key of keyList ?? []) {
        key.destroy();
      }
    }

    this.destroyed = true;
  }

  private bindKeyboard(): void {
    const keyboard = this.scene.input.keyboard;
    if (!keyboard) {
      return;
    }

    for (const action of Object.keys(DEFAULT_BINDINGS) as ActionName[]) {
      const boundKeys: Phaser.Input.Keyboard.Key[] = [];
      for (const code of DEFAULT_BINDINGS[action]) {
        const phaserCode = CODE_TO_PHASER_KEY[code];
        if (phaserCode !== undefined) {
          boundKeys.push(keyboard.addKey(phaserCode, true, false));
        }
      }
      this.keys[action] = boundKeys;
    }
  }

  private refreshActionDown(playerWorld: { x: number; y: number }): void {
    for (const action of Object.keys(this.actionDown) as ActionName[]) {
      this.actionDown[action] = this.isKeyboardActionDown(action);
    }

    const pointer = this.scene.input.activePointer;
    if (pointer?.isDown) {
      this.actionDown.fire = true;
      this.applyTouchMovementFallback(pointer, playerWorld);
    }
  }

  private readMovement(playerWorld: { x: number; y: number }): Vector {
    let x = 0;
    let y = 0;

    if (this.actionDown.moveLeft) {
      x -= 1;
    }
    if (this.actionDown.moveRight) {
      x += 1;
    }
    if (this.actionDown.moveUp) {
      y -= 1;
    }
    if (this.actionDown.moveDown) {
      y += 1;
    }

    if (x === 0 && y === 0) {
      const pointer = this.scene.input.activePointer;
      if (pointer?.isDown && this.hasTouchInput) {
        const pointerWorld = this.getPointerWorld(pointer);
        if (pointerWorld) {
          const dx = pointerWorld.x - playerWorld.x;
          const dy = pointerWorld.y - playerWorld.y;
          const distance = Math.hypot(dx, dy);
          if (distance > MOBILE_MOVE_DEADZONE && distance <= MOBILE_MOVE_MAX_DISTANCE) {
            return normalizeVector(dx, dy);
          }
        }
      }
    }

    return normalizeVector(x, y);
  }

  private readAim(playerWorld: { x: number; y: number }, movement: Vector): Vector {
    const pointer = this.scene.input.activePointer;
    this.trackPointerMovement(pointer);

    if (pointer?.isDown || this.pointerMovedRecently()) {
      const pointerWorld = this.getPointerWorld(pointer);
      if (pointerWorld) {
        const aim = normalizeVector(pointerWorld.x - playerWorld.x, pointerWorld.y - playerWorld.y);
        if (aim.x !== 0 || aim.y !== 0) {
          return aim;
        }
      }
    }

    if (movement.x !== 0 || movement.y !== 0) {
      return cloneVector(movement);
    }

    return cloneVector(this.lastAim);
  }

  private applyTouchMovementFallback(
    pointer: Phaser.Input.Pointer,
    playerWorld: { x: number; y: number }
  ): void {
    if (!this.hasTouchInput) {
      return;
    }

    const pointerWorld = this.getPointerWorld(pointer);
    if (!pointerWorld) {
      return;
    }

    const dx = pointerWorld.x - playerWorld.x;
    const dy = pointerWorld.y - playerWorld.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= MOBILE_MOVE_DEADZONE || distance > MOBILE_MOVE_MAX_DISTANCE) {
      return;
    }

    this.actionDown.moveLeft = dx < -MOBILE_MOVE_DEADZONE;
    this.actionDown.moveRight = dx > MOBILE_MOVE_DEADZONE;
    this.actionDown.moveUp = dy < -MOBILE_MOVE_DEADZONE;
    this.actionDown.moveDown = dy > MOBILE_MOVE_DEADZONE;
  }

  private getPointerWorld(pointer: Phaser.Input.Pointer | undefined): Vector | null {
    if (!pointer) {
      return null;
    }

    const camera = this.scene.cameras.main;
    pointer.updateWorldPoint(camera);
    return { x: pointer.worldX, y: pointer.worldY };
  }

  private trackPointerMovement(pointer: Phaser.Input.Pointer | undefined): void {
    if (!pointer) {
      return;
    }

    const current = { x: pointer.x, y: pointer.y };
    if (!this.lastPointerScreen) {
      this.lastPointerScreen = current;
      return;
    }

    if (Math.hypot(current.x - this.lastPointerScreen.x, current.y - this.lastPointerScreen.y) > 2) {
      this.lastPointerMoveAt = this.scene.time.now;
      this.lastPointerScreen = current;
    }
  }

  private pointerMovedRecently(): boolean {
    return this.scene.time.now - this.lastPointerMoveAt < 1200;
  }

  private isKeyboardActionDown(action: ActionName): boolean {
    return (this.keys[action] ?? []).some((key) => key.isDown);
  }

  private consumePress(action: ActionName): boolean {
    const wasPressed = this.actionPressed[action];
    this.actionPressed[action] = false;
    return wasPressed;
  }

  private createActionState(value: boolean): Record<ActionName, boolean> {
    return {
      moveUp: value,
      moveDown: value,
      moveLeft: value,
      moveRight: value,
      fire: value,
      dash: value,
      deployTurret: value,
      pulse: value,
      pause: value,
      interact: value
    };
  }
}
