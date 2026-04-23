import type { InputState } from '../simulation/types';

export type ActionName =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'fire'
  | 'dash'
  | 'deployTurret'
  | 'pulse'
  | 'pause'
  | 'interact';

export type ActionMap = Readonly<Record<ActionName, readonly string[]>>;

export const DEFAULT_BINDINGS = {
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  fire: ['PointerPrimary'],
  dash: ['Space'],
  deployTurret: ['KeyE'],
  pulse: ['KeyQ'],
  pause: ['KeyP', 'Escape'],
  interact: ['Enter']
} as const satisfies ActionMap;

export function emptyInputState(): InputState {
  return {
    move: { x: 0, y: 0 },
    aim: { x: 1, y: 0 },
    fire: false,
    dash: false,
    deployTurret: false,
    pulse: false,
    pause: false
  };
}

export type { InputState } from '../simulation/types';
