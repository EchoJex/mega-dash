/**
 * Entry point. Phaser owns rendering, input, scenes and audio.
 * Gameplay physics are hand-rolled in systems/physics.js — see that file for why.
 */
// FIRST IMPORT, DELIBERATELY. Imports are hoisted and evaluated in order, so
// this module — which installs the error handlers as a side effect of loading —
// is running before any other game module has been evaluated. An exception
// thrown while the rest is still loading is invisible on a phone otherwise.
// See systems/crash.js for why it is raw DOM and imports nothing from the game.
import { setCrashContext } from './systems/crash.js';

import Phaser from 'phaser';
import { VIEW_H, RENDER_SCALE, computeViewWidth, BUILD, DISPLAY_DIAG } from './config/display.js';
import { DEV } from './config/dev.js';
import BootScene from './scenes/BootScene.js';
import LaunchScene from './scenes/LaunchScene.js';
import TitleScene from './scenes/TitleScene.js';
import DevMenuScene from './scenes/DevMenuScene.js';
import GameScene from './scenes/GameScene.js';
import HubScene from './scenes/HubScene.js';
import UIScene from './scenes/UIScene.js';
import AudioScene from './scenes/AudioScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import { unlockAudio } from './systems/sfx.js';
import { snapScreen } from './systems/snes.js';
import { syncMusic, resumeMusic, musicState } from './systems/music.js';

const viewW = computeViewWidth(window.innerWidth, window.innerHeight);

// Everything a crash report should carry that is known before the game starts.
// GameScene adds the run's seed and where it got to once a run exists.
setCrashContext({
  build: BUILD,
  display: `${DISPLAY_DIAG.scale}x ${DISPLAY_DIAG.cssW}x${DISPLAY_DIAG.cssH}`
    + `@${DISPLAY_DIAG.dpr.toFixed(2)} vw${viewW}`,
});

// The APK pins landscape in AndroidManifest.xml; this is the browser's
// best effort at the same thing. It only succeeds in fullscreen on most
// browsers, hence the silent catch — the game is playable either way.
try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch { /* unsupported */ }

// Every pixel of the finished picture on the SNES's 32 levels (owner, 2 Dec 2026).
snapScreen();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  // Backing store is RENDER_SCALE times the virtual size; every scene camera
  // zooms by the same factor, so world coordinates stay 400x224.
  width: viewW * RENDER_SCALE,
  height: VIEW_H * RENDER_SCALE,
  backgroundColor: '#080810',
  // pixelArt + FIT + integer zoom = crisp square pixels at every screen size
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  // NO autoCenter: index.html's #app already centers the canvas. Phaser's own
  // centering adds a margin on top of that, and the two together push a
  // shrunken game into the bottom-right corner (bug of build 1195).
  scale: {
    mode: Phaser.Scale.FIT,
  },
  // MULTI-TOUCH. Phaser tracks ONE active pointer by default, which silently
  // makes this game unplayable on a phone: you cannot hold left and jump, or
  // move and shoot, because the second finger is simply never reported. The
  // control layout assumes at least three fingers (move + jump + fire), so
  // four gives a margin for a stray palm.
  input: { activePointers: 4 },
  // LaunchScene and DevMenuScene are the dev branch. They are registered
  // unconditionally and reached conditionally — BootScene sends the game
  // straight to Title when DEV.available is false, and nothing else links to
  // either of them, so a shipped build never constructs one.
  scene: [BootScene, LaunchScene, TitleScene, DevMenuScene, GameScene, HubScene, UIScene, AudioScene, CreditsScene],
});

/**
 * RE-FIT AFTER THE SCREEN TURNS OR COMES BACK. When a phone's screen times out,
 * the lock screen turns it portrait; on waking it turns back. Phaser re-fits on
 * each turn using the screen size from BEFORE the turn, then never looks again,
 * so the game wakes up shrunk to a portrait-sized box (build 1195). 300ms later
 * the real size has settled, so measure and fit once more.
 */
const refit = () => setTimeout(() => { game.scale.getParentBounds(); game.scale.refresh(); }, 300);
screen.orientation?.addEventListener?.('change', refit);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refit(); });

/**
 * DEV-ONLY handle, so an automated playtest can drive a real build: reach into
 * a scene, read player state, jump straight to a boss. There is no other way to
 * verify touch controls or a boss fight without a human holding the phone.
 *
 * Gated on `available`, the COMPILE-TIME switch, not on `enabled` — the launch
 * dialog has not been answered yet when this line runs, and an automated
 * playtest needs the handle in order to reach the dialog at all. Shipping means
 * DEV.available = false, and this vanishes with the rest of the dev branch.
 */
if (DEV.available) globalThis.__game = game;
// Same terms: lets a browser test ask which track is wanted, playing and held.
if (DEV.available) globalThis.__music = musicState;

/**
 * AUDIO UNLOCK, ONCE, FOR EVERY SCENE. A phone will not start sound until the
 * player has touched something, and the title screen's music is asked for
 * before that. Listening on the whole page means no scene can be the one that
 * forgot to wire it.
 */
const unlock = () => { unlockAudio(); resumeMusic(); };
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

// Fetch any music the phone does not hold yet, in the background.
syncMusic();
