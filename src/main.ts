import Phaser from 'phaser';
import './styles.css';
import { GameScene } from './phaser/scenes/GameScene';

declare global {
  interface Window {
    __reactorRogueGame?: Phaser.Game;
  }
}

const gameRoot = document.querySelector<HTMLDivElement>('#game-root');

if (!gameRoot) {
  throw new Error('Reactor Rogue needs a #game-root element.');
}

window.__reactorRogueGame?.destroy(true);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: gameRoot,
  backgroundColor: '#080b12',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: gameRoot.clientWidth || window.innerWidth,
    height: gameRoot.clientHeight || window.innerHeight
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
    powerPreference: 'high-performance'
  },
  scene: [GameScene],
  audio: {
    disableWebAudio: false
  }
};

window.__reactorRogueGame = new Phaser.Game(config);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.__reactorRogueGame?.destroy(true);
    window.__reactorRogueGame = undefined;
  });
}
