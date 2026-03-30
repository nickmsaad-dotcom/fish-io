/** Client entry point: canvas setup and game initialization. */

import { GameClient } from './game.js';

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const game = new GameClient(canvas);
game.start();
