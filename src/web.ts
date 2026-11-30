import { SoundManager } from './game/SoundManager';
import { i18n } from './services/TranslationService';
import { StartScreen } from './game/StartScreen';
import { LEVELS, type GameConfig } from './game/GameConfig';
import type { GameSession } from './game/GameSession';
import { showTimeUpScreen } from './game/TimeUpScreen';

const soundManager = new SoundManager();
const startScreen = new StartScreen();
let currentLevel = 1;
let activeSession: GameSession | null = null;
let sessionGeneration = 0;

function fadeTransition(callback: () => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'level-fade';
  document.body.appendChild(overlay);
  // Trigger reflow then fade in
  void overlay.offsetWidth;
  overlay.classList.add('level-fade--active');
  setTimeout(() => {
    callback();
    overlay.classList.remove('level-fade--active');
    setTimeout(() => overlay.remove(), 500);
  }, 500);
}

function clearContainers(): void {
  const maze = document.getElementById('maze-container');
  if (maze) maze.innerHTML = '';
  const ui = document.getElementById('ui-container');
  if (ui) ui.innerHTML = '';
}

function disposeActiveSession(): void {
  sessionGeneration++;
  activeSession?.dispose();
  activeSession = null;
}

export function showStartScreen(level?: number) {
  disposeActiveSession();

  clearContainers();

  startScreen.show(
    (config) => {
      startGame(config, level);
    },
    level,
    () => {
      // Level mode: start from level 1
      currentLevel = 1;
      const def = LEVELS[0];
      startGame(
        {
          mazeSize: def.mazeSize,
          mathDifficulty: def.mathDifficulty,
          timerEnabled: def.timerSeconds > 0,
          timerSeconds: def.timerSeconds,
        },
        currentLevel,
      );
    },
  );
}

async function startGame(config: GameConfig, level?: number): Promise<void> {
  disposeActiveSession();
  clearContainers();

  const generation = sessionGeneration;
  const { GameSession } = await import(
    /* webpackChunkName: "game-session" */ './game/GameSession'
  );
  if (generation !== sessionGeneration) return;

  activeSession = new GameSession(
    config,
    soundManager,
    {
      onVictory: (_currentLevel, nextLevel) => {
        if (nextLevel !== undefined) {
          currentLevel = nextLevel;
          const def = LEVELS[Math.min(currentLevel - 1, LEVELS.length - 1)];
          fadeTransition(() => {
            startGame(
              {
                mazeSize: def.mazeSize,
                mathDifficulty: def.mathDifficulty,
                timerEnabled: def.timerSeconds > 0,
                timerSeconds: def.timerSeconds,
              },
              currentLevel,
            );
          });
        }
      },
      onTimeUp: (onRetry, onMenu) => {
        showTimeUpScreen(onRetry, onMenu);
      },
      onRestart: (cfg, lvl) => {
        startGame(cfg, lvl);
      },
      onMenu: () => {
        const nextLevel = level !== undefined ? level + 1 : undefined;
        startScreen.remove();
        showStartScreen(nextLevel);
      },
    },
    level,
  );
}

export function initWebGame() {
  document.documentElement.lang = i18n.getLocale();
  document.title = i18n.t('game.title');
  currentLevel = 1;
  showStartScreen();
}

if (typeof window !== 'undefined') {
  window.onload = () => {
    initWebGame();

    // Register service worker for PWA / offline support
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.warn('[PWA] Could not register service worker', error);
      });
    }
  };
}
