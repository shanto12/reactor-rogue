import { describe, expect, it } from 'vitest';

type SimulationModule = Record<string, unknown>;
type SimulationState = Record<string, unknown>;
type SimulationInput = Record<string, unknown>;
type CreateSimulation = (seedOrOptions?: number | string | { seed: number | string }) => unknown;
type StepSimulation = (
  state: unknown,
  inputOrDelta?: SimulationInput | number,
  deltaOrInput?: SimulationInput | number
) => unknown;

const modules = import.meta.glob<SimulationModule>(['./*.ts', '!./*.test.ts'], {
  eager: true
});

const exportedApi = Object.assign({}, ...Object.values(modules)) as SimulationModule;
const createSimulation = firstFunction<CreateSimulation>([
  exportedApi.createSimulation,
  exportedApi.createWorld,
  exportedApi.createInitialWorld,
  exportedApi.createGameState,
  exportedApi.initSimulation
]);
const stepSimulation = firstFunction<StepSimulation>([
  exportedApi.updateGame,
  exportedApi.stepSimulation,
  exportedApi.stepWorld,
  exportedApi.tickSimulation,
  exportedApi.updateSimulation,
  exportedApi.advanceSimulation
]);
const startSimulation = firstFunction<(state: unknown) => unknown>([
  exportedApi.startRun,
  exportedApi.startSimulation,
  exportedApi.startWorld
]);

const invariantIt = createSimulation && stepSimulation ? it : it.skip;

describe('simulation invariants', () => {
  invariantIt('advances deterministically from the same seed and input sequence', () => {
    const left = runInputSequence(createInitialState());
    const right = runInputSequence(createInitialState());

    expect(stableSnapshot(left)).toEqual(stableSnapshot(right));
  });

  invariantIt('keeps numeric state finite during repeated neutral ticks', () => {
    let state = createInitialState();

    for (let tick = 0; tick < 180; tick += 1) {
      state = step(state, neutralInput(tick));
    }

    expectFiniteNumbers(state);
  });
});

function firstFunction<TFunction extends (...args: never[]) => unknown>(
  candidates: unknown[]
) {
  return candidates.find((candidate): candidate is TFunction => {
    return typeof candidate === 'function';
  });
}

function createInitialState() {
  if (!createSimulation) {
    throw new Error('No simulation factory export was found.');
  }

  const state = tryCalls(createSimulation, [
    [{ seed: 1337 }],
    [1337],
    ['1337'],
    []
  ]);
  if (startSimulation) {
    startSimulation(state);
  }
  return state;
}

function runInputSequence(initialState: unknown) {
  return [
    { moveX: 1, moveY: 0, aimX: 1, aimY: 0, fire: false, dash: false },
    { moveX: 0, moveY: -1, aimX: 1, aimY: -1, fire: true, dash: false },
    { moveX: -1, moveY: 0, aimX: -1, aimY: 0, fire: false, dash: true },
    { moveX: 0, moveY: 1, aimX: 0, aimY: 1, fire: true, dash: false }
  ].reduce((state, input) => step(state, input), initialState);
}

function step(state: unknown, input: SimulationInput) {
  if (!stepSimulation) {
    throw new Error('No simulation step export was found.');
  }

  return tryCalls(stepSimulation, [
    [state, input, 1 / 60],
    [state, 1 / 60, input],
    [state, input],
    [state, 1 / 60],
    [{ state, input, deltaSeconds: 1 / 60 }]
  ]);
}

function neutralInput(tick: number) {
  return {
    tick,
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    fire: false,
    dash: false
  };
}

function tryCalls<TFunction extends (...args: never[]) => unknown>(
  fn: TFunction,
  argumentLists: unknown[][]
) {
  let lastError: unknown;

  for (const args of argumentLists) {
    try {
      return fn(...(args as never[]));
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

function stableSnapshot(value: unknown) {
  return JSON.parse(JSON.stringify(value, replacer));
}

function replacer(_key: string, value: unknown) {
  if (typeof value === 'number') {
    return Number(value.toFixed(6));
  }

  return value;
}

function expectFiniteNumbers(value: unknown) {
  visit(value, new Set(), (entry, path) => {
    if (typeof entry === 'number') {
      expect(Number.isFinite(entry), path.join('.') || '<root>').toBe(true);
    }
  });
}

function visit(
  value: unknown,
  seen: Set<unknown>,
  visitor: (entry: unknown, path: string[]) => void,
  path: string[] = []
) {
  visitor(value, path);

  if (!value || typeof value !== 'object' || seen.has(value)) {
    return;
  }

  seen.add(value);

  for (const [key, child] of Object.entries(value as SimulationState)) {
    visit(child, seen, visitor, [...path, key]);
  }
}
