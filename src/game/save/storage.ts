const BEST_RUN_KEY = 'reactor-rogue:best-run:v1';
const SETTINGS_KEY = 'reactor-rogue:settings:v1';

export interface BestRunRecord {
  score: number;
  wavesCleared: number;
  elapsed: number;
  kills: number;
  seed?: number;
  won?: boolean;
  completedAt: number;
}

export interface GameSettings {
  muted: boolean;
  volume: number;
  reducedMotion: boolean;
  highContrast: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  volume: 0.85,
  reducedMotion: false,
  highContrast: false
};

export function loadBestRun(): BestRunRecord | null {
  const value = readJson(BEST_RUN_KEY);
  return isBestRunRecord(value) ? value : null;
}

export function saveBestRun(record: BestRunRecord): void {
  if (!isBestRunRecord(record)) {
    return;
  }

  const current = loadBestRun();
  if (current && compareRuns(current, record) >= 0) {
    return;
  }

  writeJson(BEST_RUN_KEY, normalizeBestRun(record));
}

export function loadSettings(): GameSettings {
  const value = readJson(SETTINGS_KEY);
  if (!isRecord(value)) {
    return { ...DEFAULT_SETTINGS };
  }

  return normalizeSettings(value);
}

export function saveSettings(settings: Partial<GameSettings>): void {
  const normalized = normalizeSettings({ ...loadSettings(), ...settings });
  writeJson(SETTINGS_KEY, normalized);
}

export function clearSave(): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(BEST_RUN_KEY);
    storage.removeItem(SETTINGS_KEY);
  } catch {
    // Storage may be blocked or quota-limited; callers can continue with defaults.
  }
}

function compareRuns(left: BestRunRecord, right: BestRunRecord): number {
  if (left.score !== right.score) {
    return left.score - right.score;
  }
  if (left.wavesCleared !== right.wavesCleared) {
    return left.wavesCleared - right.wavesCleared;
  }
  if (left.kills !== right.kills) {
    return left.kills - right.kills;
  }
  return right.elapsed - left.elapsed;
}

function normalizeBestRun(record: BestRunRecord): BestRunRecord {
  return {
    score: finiteNonNegative(record.score),
    wavesCleared: finiteNonNegative(record.wavesCleared),
    elapsed: finiteNonNegative(record.elapsed),
    kills: finiteNonNegative(record.kills),
    seed: typeof record.seed === 'number' && Number.isFinite(record.seed) ? record.seed : undefined,
    won: Boolean(record.won),
    completedAt:
      typeof record.completedAt === 'number' && Number.isFinite(record.completedAt)
        ? record.completedAt
        : Date.now()
  };
}

function normalizeSettings(value: Record<string, unknown>): GameSettings {
  return {
    muted: typeof value.muted === 'boolean' ? value.muted : DEFAULT_SETTINGS.muted,
    volume:
      typeof value.volume === 'number' && Number.isFinite(value.volume)
        ? clamp(value.volume, 0, 1)
        : DEFAULT_SETTINGS.volume,
    reducedMotion:
      typeof value.reducedMotion === 'boolean'
        ? value.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    highContrast:
      typeof value.highContrast === 'boolean' ? value.highContrast : DEFAULT_SETTINGS.highContrast
  };
}

function isBestRunRecord(value: unknown): value is BestRunRecord {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isFiniteNumber(value.score) &&
    isFiniteNumber(value.wavesCleared) &&
    isFiniteNumber(value.elapsed) &&
    isFiniteNumber(value.kills) &&
    isFiniteNumber(value.completedAt)
  );
}

function readJson(key: string): unknown {
  const storage = getStorage();
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore failed persistence so private browsing and locked-down embeds stay playable.
  }
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function finiteNonNegative(value: number): number {
  return Math.max(0, Number.isFinite(value) ? value : 0);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
