/** UI management: HUD, leaderboard, evolution picker, screens. */

import {
  type FishType,
  type LeaderboardEntry,
  type DeathPayload,
  type EvolutionOptionsPayload,
  type EntityId,
  FISH_DATA,
  HUNGER_TO_EVOLVE,
  WORLD_HEIGHT,
  STARTER_FISH,
} from 'shared';
import { drawFishPreview } from './assets.js';

export class UIManager {
  // DOM elements
  private nameScreen = document.getElementById('nameScreen')!;
  private nameInput = document.getElementById('nameInput') as HTMLInputElement;
  private starterFishDiv = document.getElementById('starterFish')!;
  private playBtn = document.getElementById('playBtn')!;
  private hud = document.getElementById('hud')!;
  private fishNameEl = document.getElementById('fishName')!;
  private fishTierEl = document.getElementById('fishTier')!;
  private hungerFill = document.getElementById('hungerFill')!;
  private scoreEl = document.getElementById('score')!;
  private depthEl = document.getElementById('depthIndicator')!;
  private leaderboardEl = document.getElementById('leaderboard')!;
  private evolutionScreen = document.getElementById('evolutionScreen')!;
  private evolutionOptions = document.getElementById('evolutionOptions')!;
  private deathScreen = document.getElementById('deathScreen')!;
  private deathInfo = document.getElementById('deathInfo')!;
  private deathScore = document.getElementById('deathScore')!;
  private respawnBtn = document.getElementById('respawnBtn')!;

  // Callbacks
  onPlay: ((name: string, fishType: FishType) => void) | null = null;
  onEvolutionPick: ((fishType: FishType) => void) | null = null;
  onRespawn: ((name: string, fishType: FishType) => void) | null = null;

  private selectedStarter: FishType = STARTER_FISH[0]!;
  private playerName = '';

  constructor() {
    this.setupStarterPicker();
    this.setupButtons();
  }

  showNameScreen(): void {
    this.nameScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.evolutionScreen.classList.add('hidden');
    this.deathScreen.classList.add('hidden');
    this.nameInput.focus();
  }

  showHUD(): void {
    this.nameScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.deathScreen.classList.add('hidden');
  }

  showEvolution(options: EvolutionOptionsPayload): void {
    this.evolutionScreen.classList.remove('hidden');
    this.evolutionOptions.innerHTML = '';

    for (const ft of options.options) {
      const def = FISH_DATA[ft];
      if (!def) continue;

      const option = document.createElement('div');
      option.className = 'fish-option';

      const preview = document.createElement('canvas');
      drawFishPreview(preview, ft);
      option.appendChild(preview);

      const nameEl = document.createElement('div');
      nameEl.className = 'fish-name';
      nameEl.textContent = def.name;
      option.appendChild(nameEl);

      const stats = document.createElement('div');
      stats.className = 'fish-stats';
      stats.textContent = `Spd:${def.baseSpeed} Turn:${def.turnRate} Size:${def.baseSize}`;
      option.appendChild(stats);

      option.addEventListener('click', () => {
        this.evolutionScreen.classList.add('hidden');
        this.onEvolutionPick?.(ft);
      });

      this.evolutionOptions.appendChild(option);
    }
  }

  showDeath(data: DeathPayload): void {
    this.deathScreen.classList.remove('hidden');
    this.deathInfo.textContent = `Eaten by ${data.killerName}`;
    this.deathScore.textContent = `Final Score: ${data.score}`;
  }

  updateHUD(
    fishType: FishType,
    tier: number,
    hunger: number,
    size: number,
    playerY: number,
  ): void {
    const def = FISH_DATA[fishType];
    if (def) {
      this.fishNameEl.textContent = def.name;
      this.fishTierEl.textContent = `Tier ${tier}`;
    }
    this.hungerFill.style.width = `${Math.min(100, (hunger / HUNGER_TO_EVOLVE) * 100)}%`;
    this.scoreEl.textContent = `Score: ${Math.round(size * 10)}`;

    const depth = playerY / WORLD_HEIGHT;
    if (depth < 0.2) this.depthEl.textContent = 'Surface';
    else if (depth < 0.4) this.depthEl.textContent = 'Shallows';
    else if (depth < 0.6) this.depthEl.textContent = 'Mid-water';
    else if (depth < 0.8) this.depthEl.textContent = 'Deep';
    else this.depthEl.textContent = 'Abyss';
  }

  updateLeaderboard(entries: LeaderboardEntry[], localPlayerId: EntityId | null, localName: string): void {
    let html = '<div class="lb-title">Leaderboard</div>';
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]!;
      const isSelf = e.name === localName;
      html += `<div class="lb-row${isSelf ? ' self' : ''}">
        <span>${i + 1}. ${e.name}</span>
        <span>${e.score}</span>
      </div>`;
    }
    this.leaderboardEl.innerHTML = html;
  }

  private setupStarterPicker(): void {
    for (const ft of STARTER_FISH) {
      const def = FISH_DATA[ft];
      if (!def) continue;

      const option = document.createElement('div');
      option.className = 'fish-option' + (ft === this.selectedStarter ? ' selected' : '');

      const preview = document.createElement('canvas');
      drawFishPreview(preview, ft);
      option.appendChild(preview);

      const nameEl = document.createElement('div');
      nameEl.className = 'fish-name';
      nameEl.textContent = def.name;
      option.appendChild(nameEl);

      const stats = document.createElement('div');
      stats.className = 'fish-stats';
      stats.textContent = `Spd:${def.baseSpeed} Turn:${def.turnRate}`;
      option.appendChild(stats);

      option.addEventListener('click', () => {
        this.selectedStarter = ft;
        this.starterFishDiv.querySelectorAll('.fish-option').forEach(el =>
          el.classList.remove('selected'));
        option.classList.add('selected');
      });

      this.starterFishDiv.appendChild(option);
    }
  }

  private setupButtons(): void {
    this.playBtn.addEventListener('click', () => {
      this.playerName = this.nameInput.value.trim().slice(0, 16) || 'Fish';
      this.onPlay?.(this.playerName, this.selectedStarter);
    });

    this.nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.playBtn.click();
    });

    this.respawnBtn.addEventListener('click', () => {
      this.deathScreen.classList.add('hidden');
      this.onRespawn?.(this.playerName, this.selectedStarter);
    });
  }
}
