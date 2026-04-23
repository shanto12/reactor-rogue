import type { GameEvent } from '../simulation/types';

type AudioContextConstructor = new () => AudioContext;

type AudioWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor;
  };

interface ToneOptions {
  frequency: number;
  endFrequency?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  when?: number;
}

export class SoundDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private destroyed = false;

  unlock(): void {
    const context = this.ensureContext();
    if (!context) {
      return;
    }

    if (context.state === 'suspended') {
      void context.resume();
    }

    this.playTone({ frequency: 42, duration: 0.018, gain: 0.0001 });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    this.syncMasterGain();
  }

  handleEvents(events: GameEvent[]): void {
    if (this.destroyed || this.muted || events.length === 0) {
      return;
    }

    for (const event of events) {
      this.playGameEvent(event);
    }
  }

  playUi(name: string): void {
    const normalized = name.toLowerCase();
    if (normalized.includes('back') || normalized.includes('cancel') || normalized.includes('close')) {
      this.playTone({ frequency: 220, endFrequency: 150, duration: 0.08, type: 'triangle', gain: 0.09 });
      return;
    }

    if (normalized.includes('error') || normalized.includes('deny')) {
      this.playTone({ frequency: 120, endFrequency: 84, duration: 0.14, type: 'sawtooth', gain: 0.08 });
      return;
    }

    if (normalized.includes('confirm') || normalized.includes('select') || normalized.includes('start')) {
      this.playTone({ frequency: 360, endFrequency: 620, duration: 0.09, type: 'sine', gain: 0.1 });
      return;
    }

    this.playTone({ frequency: 310, endFrequency: 390, duration: 0.055, type: 'sine', gain: 0.07 });
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.master?.disconnect();
    this.master = null;

    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') {
      void context.close();
    }
  }

  private playGameEvent(event: GameEvent): void {
    const type = event.type.toLowerCase();

    if (type.includes('fire') || type.includes('shoot') || type.includes('projectile')) {
      this.playTone({ frequency: 620, endFrequency: 330, duration: 0.07, type: 'square', gain: 0.055 });
      return;
    }

    if (type.includes('dash')) {
      this.playNoise(0.08, 0.06, 900);
      this.playTone({ frequency: 160, endFrequency: 260, duration: 0.07, type: 'triangle', gain: 0.045 });
      return;
    }

    if (type.includes('pulse')) {
      this.playTone({ frequency: 90, endFrequency: 42, duration: 0.22, type: 'sine', gain: 0.14 });
      this.playNoise(0.16, 0.07, 500);
      return;
    }

    if (type.includes('deploy') || type.includes('turret')) {
      this.playTone({ frequency: 180, endFrequency: 480, duration: 0.13, type: 'triangle', gain: 0.095 });
      return;
    }

    if (type.includes('pickup') || type.includes('salvage') || type.includes('repair') || type.includes('charge')) {
      this.playTone({ frequency: 520, endFrequency: 860, duration: 0.1, type: 'sine', gain: 0.08 });
      return;
    }

    if (type.includes('kill') || type.includes('destroy') || type.includes('death')) {
      this.playTone({ frequency: 180, endFrequency: 70, duration: 0.12, type: 'sawtooth', gain: 0.08 });
      this.playNoise(0.06, 0.045, 1200);
      return;
    }

    if (type.includes('hit') || type.includes('damage') || type.includes('hurt')) {
      const impact = clamp((event.amount ?? 14) / 40, 0.35, 1.2);
      this.playTone({
        frequency: 150,
        endFrequency: 95,
        duration: 0.09,
        type: 'sawtooth',
        gain: 0.075 * impact
      });
      return;
    }

    if (type.includes('wave') || type.includes('boss')) {
      this.playTone({ frequency: 120, endFrequency: 180, duration: 0.16, type: 'triangle', gain: 0.1 });
      this.playTone({ frequency: 240, endFrequency: 360, duration: 0.18, type: 'triangle', gain: 0.08, when: 0.08 });
      return;
    }

    if (type.includes('win') || type.includes('victory')) {
      this.playTone({ frequency: 440, endFrequency: 660, duration: 0.12, type: 'sine', gain: 0.1 });
      this.playTone({ frequency: 660, endFrequency: 880, duration: 0.14, type: 'sine', gain: 0.09, when: 0.12 });
      return;
    }

    if (type.includes('lose') || type.includes('lost') || type.includes('gameover')) {
      this.playTone({ frequency: 160, endFrequency: 64, duration: 0.26, type: 'triangle', gain: 0.12 });
    }
  }

  private playTone(options: ToneOptions): void {
    const context = this.ensureContext();
    const master = this.master;
    if (!context || !master || this.muted || this.destroyed) {
      return;
    }

    const start = context.currentTime + (options.when ?? 0);
    const duration = Math.max(0.01, options.duration);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = options.type ?? 'sine';
    oscillator.frequency.setValueAtTime(options.frequency, start);

    if (options.endFrequency !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFrequency), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, options.gain ?? 0.08), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  private playNoise(duration: number, gainValue: number, cutoffFrequency: number): void {
    const context = this.ensureContext();
    const master = this.master;
    if (!context || !master || this.muted || this.destroyed) {
      return;
    }

    const frameCount = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      channel[index] = Math.random() * 2 - 1;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = context.currentTime;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffFrequency, start);
    gain.gain.setValueAtTime(Math.max(0.0001, gainValue), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  private ensureContext(): AudioContext | null {
    if (this.destroyed || typeof window === 'undefined') {
      return null;
    }

    if (!this.context) {
      const audioWindow = window as AudioWindow;
      const ContextConstructor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;
      if (!ContextConstructor) {
        return null;
      }

      try {
        this.context = new ContextConstructor();
        this.master = this.context.createGain();
        this.master.connect(this.context.destination);
        this.syncMasterGain();
      } catch {
        this.context = null;
        this.master = null;
      }
    }

    return this.context;
  }

  private syncMasterGain(): void {
    if (!this.master) {
      return;
    }

    const gain = this.muted ? 0 : this.volume;
    this.master.gain.setTargetAtTime(gain, this.context?.currentTime ?? 0, 0.01);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}
