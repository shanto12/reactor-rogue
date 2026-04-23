import type { CooldownSnapshot, HealthSnapshot, HudMode, HudSnapshot, MiniMapDot } from './hudTypes';

export type HudHandlers = {
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onPause: () => void;
  onChooseUpgrade: (id: string) => void;
  onDeployTurret: () => void;
  onPulse: () => void;
  onDash: () => void;
  onToggleMute: () => void;
  onVolume: (value: number) => void;
  onCloseOverlay: () => void;
};

type CooldownKey = 'dash' | 'pulse' | 'turret';

export class HudController {
  private readonly root: HTMLElement;
  private readonly handlers: HudHandlers;
  private snapshot: HudSnapshot | null = null;
  private toastTimer = 0;
  private removeListeners: Array<() => void> = [];
  private lastActionMode: HudMode | null = null;
  private lastUpgradeChoiceIds = '';

  private readonly refs: Record<string, HTMLElement> = {};

  constructor(root: HTMLElement, handlers: HudHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.classList.add('rr-ui');
    this.root.innerHTML = this.template();
    this.collectRefs();
    this.bindEvents();
  }

  update(snapshot: HudSnapshot): void {
    this.snapshot = snapshot;
    this.root.dataset.mode = snapshot.mode;
    this.root.classList.toggle('is-muted', snapshot.muted);
    this.root.classList.toggle(
      'is-danger',
      snapshot.playerHp.current / Math.max(1, snapshot.playerHp.max) < 0.35 ||
        snapshot.reactorHp.current / Math.max(1, snapshot.reactorHp.max) < 0.35
    );
    this.renderStats(snapshot);
    this.renderCooldowns(snapshot);
    this.renderUpgradeInventory(snapshot.upgrades);
    this.renderUpgradeChoices(snapshot);
    this.renderMinimap(snapshot.minimapDots);
    this.renderOverlay(snapshot);
  }

  showToast(message: string): void {
    const toast = this.refs.toast;
    toast.textContent = message;
    toast.classList.add('is-visible');

    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2800);
  }

  destroy(): void {
    this.removeListeners.forEach((remove) => remove());
    this.removeListeners = [];
    window.clearTimeout(this.toastTimer);
    this.root.classList.remove('rr-ui', 'is-muted');
    this.root.removeAttribute('data-mode');
    this.root.innerHTML = '';
  }

  private template(): string {
    return `
      <div class="rr-hud" aria-live="polite">
        <div class="rr-hud__top">
          <section class="rr-status rr-interactive" aria-label="Run status">
            <div class="rr-status__cell">
              <span class="rr-kicker">Wave</span>
              <strong data-ref="wave">1</strong>
            </div>
            <div class="rr-status__cell">
              <span class="rr-kicker">Score</span>
              <strong data-ref="score">0</strong>
            </div>
            <div class="rr-status__cell">
              <span class="rr-kicker">Combo</span>
              <strong data-ref="combo">x1.0</strong>
            </div>
            <div class="rr-status__cell rr-status__cell--salvage">
              <span class="rr-kicker">Salvage</span>
              <strong data-ref="salvage">0</strong>
            </div>
          </section>

          <button class="rr-icon-button rr-interactive" type="button" data-action="pause" aria-label="Pause">
            <span aria-hidden="true">II</span>
          </button>
        </div>

        <section class="rr-objective" aria-label="Current objective">
          <span class="rr-objective__pulse" aria-hidden="true"></span>
          <span data-ref="objective">Stabilize the core</span>
        </section>

        <section class="rr-vitals" aria-label="Vitals">
          <div class="rr-meter">
            <div class="rr-meter__label">
              <span>Operator</span>
              <span data-ref="playerHpText">100/100</span>
            </div>
            <div class="rr-meter__track"><span data-ref="playerHpBar"></span></div>
          </div>
          <div class="rr-meter rr-meter--reactor">
            <div class="rr-meter__label">
              <span>Reactor</span>
              <span data-ref="reactorHpText">100/100</span>
            </div>
            <div class="rr-meter__track"><span data-ref="reactorHpBar"></span></div>
          </div>
        </section>

        <section class="rr-tools rr-interactive" aria-label="Abilities">
          <button class="rr-tool" type="button" data-action="pulse">
            <span class="rr-tool__key">Q</span>
            <span class="rr-tool__name">Pulse</span>
            <span class="rr-tool__cooldown" data-ref="pulseCooldown">Ready</span>
            <span class="rr-tool__fill" data-ref="pulseFill"></span>
          </button>
          <button class="rr-tool" type="button" data-action="turret">
            <span class="rr-tool__key">E</span>
            <span class="rr-tool__name">Turret</span>
            <span class="rr-tool__cooldown" data-ref="turretCooldown">Ready</span>
            <span class="rr-tool__fill" data-ref="turretFill"></span>
          </button>
          <div class="rr-tool rr-tool--passive" aria-label="Dash cooldown">
            <span class="rr-tool__key">Space</span>
            <span class="rr-tool__name">Dash</span>
            <span class="rr-tool__cooldown" data-ref="dashCooldown">Ready</span>
            <span class="rr-tool__fill" data-ref="dashFill"></span>
          </div>
        </section>

        <aside class="rr-minimap" aria-label="Mini map">
          <div class="rr-minimap__grid" aria-hidden="true"></div>
          <div class="rr-minimap__dots" data-ref="minimapDots"></div>
        </aside>

        <section class="rr-upgrade-strip" aria-label="Installed upgrades" data-ref="upgradeInventory"></section>

        <div class="rr-mobile-hints rr-interactive" aria-label="Mobile controls">
          <button type="button" data-action="dash">Dash</button>
          <button type="button" data-action="pulse">Pulse</button>
          <button type="button" data-action="turret">Turret</button>
        </div>

        <div class="rr-toast" data-ref="toast" role="status"></div>
      </div>

      <div class="rr-overlay rr-interactive" data-ref="overlay" role="dialog" aria-modal="true" aria-label="Reactor Rogue menu">
        <div class="rr-panel">
          <button class="rr-close" type="button" data-action="close" aria-label="Close menu">x</button>
          <p class="rr-panel__eyebrow" data-ref="overlayEyebrow">Reactor Rogue</p>
          <h1 data-ref="overlayTitle">Reactor Rogue</h1>
          <p class="rr-panel__body" data-ref="overlayBody">Hold the line around the reactor.</p>
          <div class="rr-panel__meta" data-ref="overlayMeta"></div>
          <div class="rr-controls" data-ref="controlsPanel" aria-label="Controls">
            <span>Move</span><strong>WASD / Arrows</strong>
            <span>Aim + Fire</span><strong>Mouse / Trackpad</strong>
            <span>Dash</span><strong>Space</strong>
            <span>Turret</span><strong>E</strong>
            <span>Pulse</span><strong>Q</strong>
            <span>Pause</span><strong>Esc / P</strong>
          </div>
          <div class="rr-upgrade-choices" data-ref="upgradeChoices"></div>
          <div class="rr-menu-actions" data-ref="overlayActions"></div>
          <section class="rr-settings" data-ref="settingsPanel" aria-label="Audio settings">
            <div class="rr-settings__row">
              <span>Audio</span>
              <button class="rr-chip-button" type="button" data-action="mute">Mute</button>
            </div>
            <label class="rr-volume">
              <span>Volume</span>
              <input type="range" min="0" max="1" step="0.01" data-action="volume" />
            </label>
          </section>
        </div>
      </div>
    `;
  }

  private collectRefs(): void {
    this.root.querySelectorAll<HTMLElement>('[data-ref]').forEach((element) => {
      const ref = element.dataset.ref;
      if (ref) {
        this.refs[ref] = element;
      }
    });
  }

  private bindEvents(): void {
    this.root.addEventListener('click', this.handleActionClick);
    this.root.addEventListener('click', this.handleUpgradeClick);
    this.removeListeners.push(() => this.root.removeEventListener('click', this.handleActionClick));
    this.removeListeners.push(() => this.root.removeEventListener('click', this.handleUpgradeClick));

    this.root.querySelectorAll<HTMLInputElement>('[data-action="volume"]').forEach((input) => {
      const listener = () => this.handlers.onVolume(Number(input.value));
      input.addEventListener('input', listener);
      this.removeListeners.push(() => input.removeEventListener('input', listener));
    });
  }

  private handleActionClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const actionElement = target.closest<HTMLElement>('[data-action]');
    const action = actionElement?.dataset.action;

    if (!action) {
      return;
    }

    const actionHandlers: Partial<Record<string, () => void>> = {
      start: this.handlers.onStart,
      resume: this.handlers.onResume,
      restart: this.handlers.onRestart,
      pause: this.handlers.onPause,
      turret: this.handlers.onDeployTurret,
      pulse: this.handlers.onPulse,
      dash: this.handlers.onDash,
      mute: this.handlers.onToggleMute,
      close: this.handlers.onCloseOverlay
    };

    actionHandlers[action]?.();
  };

  private handleUpgradeClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const button = target.closest<HTMLButtonElement>('[data-upgrade-id]');
    if (button?.dataset.upgradeId) {
      this.handlers.onChooseUpgrade(button.dataset.upgradeId);
    }
  };

  private renderStats(snapshot: HudSnapshot): void {
    this.refs.wave.textContent = String(snapshot.wave);
    this.refs.score.textContent = this.formatNumber(snapshot.score);
    this.refs.combo.textContent = `x${snapshot.combo.toFixed(1)}`;
    this.refs.salvage.textContent = this.formatNumber(snapshot.salvage);
    this.refs.objective.textContent = snapshot.objectiveText;
    this.renderHealth('player', snapshot.playerHp);
    this.renderHealth('reactor', snapshot.reactorHp);

    const volume = this.root.querySelector<HTMLInputElement>('[data-action="volume"]');
    if (volume) {
      volume.value = String(snapshot.volume);
      volume.setAttribute('aria-valuetext', `${Math.round(snapshot.volume * 100)} percent`);
    }

    const mute = this.root.querySelector<HTMLButtonElement>('[data-action="mute"]');
    if (mute) {
      mute.textContent = snapshot.muted ? 'Unmute' : 'Mute';
      mute.setAttribute('aria-pressed', String(snapshot.muted));
    }
  }

  private renderHealth(prefix: 'player' | 'reactor', health: HealthSnapshot): void {
    const current = Math.max(0, Math.ceil(health.current));
    const max = Math.max(1, Math.ceil(health.max));
    const ratio = this.clamp(current / max, 0, 1);
    this.refs[`${prefix}HpText`].textContent = `${current}/${max}`;
    this.refs[`${prefix}HpBar`].style.width = `${ratio * 100}%`;
  }

  private renderCooldowns(snapshot: HudSnapshot): void {
    this.renderCooldown('dash', snapshot.dashCooldown);
    this.renderCooldown('pulse', snapshot.pulseCooldown);
    this.renderCooldown('turret', snapshot.turretCooldown);
  }

  private renderCooldown(key: CooldownKey, cooldown: CooldownSnapshot): void {
    const text = this.refs[`${key}Cooldown`];
    const fill = this.refs[`${key}Fill`];
    const ratio = cooldown.ready ? 1 : 1 - this.clamp(cooldown.remaining / Math.max(cooldown.duration, 0.01), 0, 1);
    if (cooldown.ready) {
      text.textContent = 'Ready';
    } else if (key === 'pulse' && cooldown.duration === 100) {
      text.textContent = `${Math.round(ratio * 100)}%`;
    } else if (key === 'turret') {
      text.textContent = `Need ${Math.ceil(cooldown.remaining)}`;
    } else {
      text.textContent = `${cooldown.remaining.toFixed(1)}s`;
    }
    fill.style.transform = `scaleX(${ratio})`;
    fill.parentElement?.classList.toggle('is-ready', cooldown.ready);
  }

  private renderUpgradeInventory(upgrades: string[]): void {
    const container = this.refs.upgradeInventory;
    container.replaceChildren();

    upgrades.slice(0, 6).forEach((upgrade) => {
      const item = document.createElement('span');
      item.className = 'rr-upgrade-pill';
      item.textContent = upgrade;
      container.append(item);
    });

    if (upgrades.length > 6) {
      const count = document.createElement('span');
      count.className = 'rr-upgrade-pill rr-upgrade-pill--count';
      count.textContent = `+${upgrades.length - 6}`;
      container.append(count);
    }
  }

  private renderUpgradeChoices(snapshot: HudSnapshot): void {
    const container = this.refs.upgradeChoices;
    const choiceIds = snapshot.upgradeChoices.map((choice) => choice.id).join('|');
    if (choiceIds === this.lastUpgradeChoiceIds) {
      return;
    }
    this.lastUpgradeChoiceIds = choiceIds;
    container.replaceChildren();

    snapshot.upgradeChoices.forEach((choice) => {
      const button = document.createElement('button');
      button.className = `rr-upgrade-card rr-upgrade-card--${choice.rarity ?? 'common'}`;
      button.type = 'button';
      button.dataset.upgradeId = choice.id;

      const tag = document.createElement('span');
      tag.className = 'rr-upgrade-card__tag';
      tag.textContent = choice.tag ?? choice.rarity ?? 'Module';

      const title = document.createElement('strong');
      title.textContent = choice.title;

      const description = document.createElement('span');
      description.textContent = choice.description;

      button.append(tag, title, description);
      container.append(button);
    });
  }

  private renderMinimap(dots: MiniMapDot[]): void {
    const container = this.refs.minimapDots;
    container.replaceChildren();

    dots.forEach((dot) => {
      const element = document.createElement('span');
      element.className = `rr-minimap__dot rr-minimap__dot--${dot.type}`;
      element.classList.toggle('is-alert', Boolean(dot.alert));
      element.style.left = `${this.clamp(dot.x, 0, 1) * 100}%`;
      element.style.top = `${this.clamp(dot.y, 0, 1) * 100}%`;
      element.title = dot.type;
      container.append(element);
    });
  }

  private renderOverlay(snapshot: HudSnapshot): void {
    const overlay = this.refs.overlay;
    const visible = snapshot.mode !== 'playing';
    overlay.classList.toggle('is-visible', visible);
    overlay.setAttribute('aria-hidden', String(!visible));

    const close = this.root.querySelector<HTMLButtonElement>('[data-action="close"]');
    if (close) {
      close.hidden = snapshot.mode === 'start' || snapshot.mode === 'gameOver' || snapshot.mode === 'victory';
    }

    this.refs.settingsPanel.classList.toggle('is-visible', snapshot.mode === 'paused' || snapshot.mode === 'start');
    this.refs.controlsPanel.classList.toggle('is-visible', snapshot.mode === 'start' || snapshot.mode === 'paused');
    this.refs.upgradeChoices.classList.toggle('is-visible', snapshot.mode === 'upgrade');

    this.renderOverlayCopy(snapshot);
    if (snapshot.mode !== this.lastActionMode) {
      this.lastActionMode = snapshot.mode;
      this.renderOverlayActions(snapshot.mode);
    }
  }

  private renderOverlayCopy(snapshot: HudSnapshot): void {
    const copy = {
      start: {
        eyebrow: 'Reactor Rogue',
        title: 'Reactor Rogue',
        body: 'Defend the cracked reactor, harvest salvage, and bolt upgrades into a rig that should not still be standing.'
      },
      playing: {
        eyebrow: 'Online',
        title: 'Reactor Stable',
        body: snapshot.objectiveText
      },
      paused: {
        eyebrow: 'Tactical pause',
        title: 'Systems Hold',
        body: 'Adjust audio, review the run, or return to the reactor perimeter.'
      },
      upgrade: {
        eyebrow: 'Fabricator ready',
        title: 'Choose an Upgrade',
        body: 'Install one module before the next wave breaches containment.'
      },
      gameOver: {
        eyebrow: 'Core failure',
        title: 'Reactor Lost',
        body: 'The sector is dark. Reboot the rig and try a cleaner hold.'
      },
      victory: {
        eyebrow: 'Containment restored',
        title: 'Sector Secured',
        body: 'The reactor is stable and the breach field is quiet.'
      }
    }[snapshot.mode];

    this.refs.overlayEyebrow.textContent = copy.eyebrow;
    this.refs.overlayTitle.textContent = copy.title;
    this.refs.overlayBody.textContent = copy.body;
    this.refs.overlayMeta.replaceChildren(
      this.metaItem('Wave', String(snapshot.wave)),
      this.metaItem('Score', this.formatNumber(snapshot.score)),
      this.metaItem('Best', this.formatNumber(snapshot.bestRun))
    );
  }

  private renderOverlayActions(mode: HudMode): void {
    const actions = this.refs.overlayActions;
    actions.replaceChildren();

    if (mode === 'start') {
      actions.append(this.actionButton('Start Run', 'start', 'primary'));
      return;
    }

    if (mode === 'paused') {
      actions.append(this.actionButton('Resume', 'resume', 'primary'));
      actions.append(this.actionButton('Restart', 'restart'));
      return;
    }

    if (mode === 'gameOver' || mode === 'victory') {
      actions.append(this.actionButton('Restart', 'restart', 'primary'));
    }
  }

  private actionButton(label: string, action: string, tone = 'secondary'): HTMLButtonElement {
    const button = document.createElement('button');
    button.className = `rr-button rr-button--${tone}`;
    button.type = 'button';
    button.dataset.action = action;
    button.textContent = label;
    return button;
  }

  private metaItem(label: string, value: string): HTMLElement {
    const item = document.createElement('span');
    const labelElement = document.createElement('small');
    const valueElement = document.createElement('strong');
    labelElement.textContent = label;
    valueElement.textContent = value;
    item.append(labelElement, valueElement);
    return item;
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }
}
