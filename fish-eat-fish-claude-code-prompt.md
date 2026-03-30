# Claude Code Prompt — "Fish Eat Fish" (.io Game)

> **Usage:** Paste this entire prompt into Claude Code at the root of your workspace. It is designed to be executed as a single, self-contained directive. Claude Code will analyze your existing `grappl.io` project, propose a plan, then build the game incrementally.

---

## System Context

You are building a performant, multiplayer browser-based `.io` game called **"Fish Eat Fish"** — inspired by Agar.io but set in an ocean environment with fish progression, depth mechanics, and cave systems. You are working inside a developer's local workspace that contains an existing project called `grappl.io`. Use it as an architectural reference before writing any new code.

---

## Phase 0 — Analyze the Existing `grappl.io` Project

Before writing a single line of code, do the following:

1. **Find and read the `grappl.io` project.** Search the workspace for it. Examine its directory structure, entry points, and config files.
2. **Identify and summarize these architectural patterns:**
   - **Networking:** How does it handle client-server communication? WebSockets? Socket.io? What message protocol does it use (JSON, binary, protobuf)?
   - **Game loop:** Is the server authoritative? What tick rate? How does it handle client prediction / interpolation / reconciliation?
   - **Rendering:** Canvas 2D? WebGL? How does it manage the camera, viewport, and large-map scrolling?
   - **Entity system:** How are players, NPCs, and world objects stored and updated? ECS? Class hierarchy? Plain objects?
   - **Spatial partitioning:** Does it use a grid, quadtree, or other structure for collision / culling?
   - **Scaling:** Any evidence of load balancing, sharding, or worker threads?
3. **Output a brief analysis** (max ~30 lines) summarizing what you found and what patterns you'll adopt, adapt, or replace for Fish Eat Fish.

**Do not proceed to Phase 1 until this analysis is complete.**

---

## Phase 1 — Implementation Plan

After analyzing `grappl.io`, propose a concise implementation plan covering:

### Tech Stack
- **Server:** Node.js with `ws` (raw WebSockets — no Socket.io overhead). TypeScript preferred.
- **Client:** Vanilla TypeScript + HTML5 Canvas 2D (no framework). Bundle with esbuild or Vite.
- **Shared:** A `/shared` directory for types, constants, fish definitions, and physics helpers used by both client and server.

### Server Model
- Authoritative server with a fixed-tick game loop (e.g., 20 TPS).
- Server owns all entity state. Clients send inputs (direction vector, boost flag); server simulates and broadcasts snapshots.
- Client-side prediction for the local player; interpolation for remote entities.
- Binary or compact JSON message protocol. Define message types up front.

### Entity System
- Use a simple ECS-like approach: entities are IDs, components are plain objects stored in typed maps.
- Entity types: `Player`, `NPCFish`, `FoodParticle`, `Island`, `Cave`.
- Each entity has: `position`, `velocity`, `size`, `type`, `tier`, `fishType`, and optional components like `ai`, `hunger`, `depth`.

### Spatial Partitioning & Performance
- Server-side spatial hash grid for collision detection and interest management (only send entities near each player's viewport).
- Client-side viewport culling — don't draw what's off-screen.
- Entity count targets: support 50+ simultaneous players, 500+ NPC fish, 1000+ food particles.

### Project Structure
```
fish-eat-fish/
├── client/
│   ├── src/
│   │   ├── main.ts              # Entry point, connect to server
│   │   ├── game.ts              # Client game loop, update/render cycle
│   │   ├── renderer.ts          # Canvas rendering, camera, parallax
│   │   ├── input.ts             # Mouse/keyboard input handler
│   │   ├── network.ts           # WebSocket client, message encoding/decoding
│   │   ├── interpolation.ts     # Entity interpolation for smooth remote movement
│   │   ├── ui.ts                # HUD, leaderboard, evolution picker, minimap
│   │   └── assets.ts            # Fish sprite definitions, procedural generation
│   ├── index.html
│   └── style.css
├── server/
│   ├── src/
│   │   ├── main.ts              # Entry point, HTTP + WebSocket server
│   │   ├── game.ts              # Server game loop, tick-based simulation
│   │   ├── world.ts             # Map generation, islands, caves, depth zones
│   │   ├── entities.ts          # Entity manager, spatial hash grid
│   │   ├── player.ts            # Player-specific logic (input processing, evolution)
│   │   ├── npc.ts               # NPC fish AI, spawning, schooling behavior
│   │   ├── physics.ts           # Movement, collision, consumption
│   │   └── network.ts           # WebSocket server, snapshot broadcasting
│   └── tsconfig.json
├── shared/
│   ├── types.ts                 # Shared interfaces, enums, message types
│   ├── constants.ts             # Map size, tick rate, physics constants
│   ├── fish-data.ts             # All fish definitions (tiers, stats, names)
│   └── protocol.ts              # Message type IDs, encode/decode helpers
├── package.json
├── tsconfig.json
└── README.md
```

**Present this plan, then wait for confirmation or adjustments before proceeding to Phase 2.**

---

## Phase 2 — Core Implementation

Build the game in this order. **Complete and test each step before moving to the next.** Write clean, modular, well-commented code.

### Step 1: Shared Foundation
Create `/shared` with:
- **`constants.ts`**: Map dimensions (e.g., 8000×6000 world units), tick rate (20), max players, depth zone thresholds, viewport size.
- **`types.ts`**: Interfaces for `Entity`, `Player`, `NPCFish`, `FoodParticle`, `Island`, `Cave`, `GameState`, `InputMessage`, `SnapshotMessage`. Enums for `FishTier` (1–6), `FishType` (~20 types), `MessageType`.
- **`fish-data.ts`**: A configuration object defining all ~20 fish types:
  ```ts
  export const FISH_DATA: Record<FishType, FishDefinition> = {
    GUPPY:       { tier: 1, speed: 5, turnRate: 8, size: 10, depthRange: [0, 0.4], color: '#7ec8e3', name: 'Guppy' },
    MINNOW:      { tier: 1, speed: 6, turnRate: 9, size: 8,  depthRange: [0, 0.3], color: '#a8d8ea', name: 'Minnow' },
    TUNA:        { tier: 2, speed: 7, turnRate: 5, size: 18, depthRange: [0.1, 0.6], color: '#4a90d9', name: 'Tuna' },
    STINGRAY:    { tier: 2, speed: 4, turnRate: 7, size: 22, depthRange: [0.2, 0.8], color: '#6b5b95', name: 'Stingray' },
    // ... continue for all 20 types across 6 tiers
    // Tier 3: Barracuda, Swordfish, Octopus
    // Tier 4: Shark, Marlin, Giant Squid
    // Tier 5: Orca, Hammerhead, Manta Ray
    // Tier 6: Great White, Megalodon, Kraken
  };
  ```
  Each fish definition should include: `tier`, `speed`, `turnRate`, `size`, `depthRange` (normalized 0–1 where 0 = surface, 1 = abyss), `color`, `name`, `description`, `ability` (optional — for future use).
- **`protocol.ts`**: Message type enum and lightweight encode/decode helpers. Use JSON for now with a clear interface so it can be swapped to binary later.

### Step 2: Server — Game Loop & Entities
- Fixed-timestep game loop at 20 TPS using `setInterval` or a precise timer.
- `EntityManager` class with a spatial hash grid:
  - `add(entity)`, `remove(id)`, `query(aabb)` — returns entities in a bounding box.
  - Grid cell size should be ~2× the largest entity size.
- On each tick: process inputs → update physics → run NPC AI → detect collisions → resolve consumption → broadcast snapshots.

### Step 3: Server — World Generation
- Generate the map on server start:
  - **Depth map:** A gradient from top (surface, depth=0) to bottom (abyss, depth=1). Optionally add some noise for variation.
  - **Islands:** Place 5–10 islands at the surface. Each island is a polygon with a bounding box. Store island data for the client to render.
  - **Caves:** Under each island, generate a tunnel (a series of connected rectangular zones) that allows players to traverse to the other side of the island. Caves are safe zones — no NPC predators inside.
  - **Depth zones:** Define visual and gameplay zones: Surface (0–0.2), Shallows (0.2–0.4), Mid-water (0.4–0.6), Deep (0.6–0.8), Abyss (0.8–1.0).

### Step 4: Server — Player & NPC Logic
- **Player:**
  - Spawns as a Tier 1 fish (player chooses between 2 options at spawn).
  - Processes input each tick: direction vector (toward mouse), optional boost.
  - Hunger/growth meter: fills as the player eats. When full, trigger evolution — player chooses next fish type from 2–3 options at the next tier.
  - Size increases slightly with each food consumed; jumps significantly on tier evolution.
  - On death: respawn as Tier 1.
- **NPC Fish:**
  - Spawn across the map based on depth rules from `fish-data.ts`.
  - Simple AI: wander randomly, flee from larger entities within a detection radius, optionally chase smaller entities.
  - **Schools:** Rare clusters of 8–15 small NPC fish that move together. Eating a school provides rapid growth. Spawn 3–5 schools at any time; they respawn on a timer.
  - NPC respawn system: maintain a target population per depth zone. When count drops, spawn new NPCs after a short delay.

### Step 5: Server — Collision & Consumption
- Each tick, use the spatial hash to find candidate pairs.
- Two entities collide if their bounding circles overlap.
- Consumption rule: if entity A's size is ≥ 1.3× entity B's size and they collide, A eats B.
  - A gains mass/hunger progress.
  - B is removed (if NPC) or killed (if player → respawn).
- **Depth advantage:** Fish within their preferred `depthRange` get a +10% speed bonus and +5% size bonus. Fish outside their range get a -15% speed penalty.

### Step 6: Client — Rendering Engine
- **Canvas 2D** with a camera system:
  - Camera follows the local player with smooth lerping.
  - Transform all entity positions from world space to screen space via the camera offset.
  - Only render entities within the viewport (+ a small margin).
- **Ocean background:**
  - Render a gradient based on the player's depth: light blues at surface → dark navy/black in the abyss.
  - Draw a subtle grid or particle effect for a sense of movement.
  - Parallax layers: faint background fish silhouettes at different scroll speeds for depth perception.
- **Fish rendering:**
  - Draw each fish as a stylized shape: an ellipse body + triangle tail + small eye. Use the fish's `color` from `fish-data.ts`.
  - Scale the drawing based on entity size.
  - Rotate to face the direction of movement.
  - The local player's fish should have a subtle glow or outline to distinguish it.
- **Islands:** Render as brown/green landmasses at the surface. Draw cave entrances as dark openings at the base.
- **UI overlay (HTML or Canvas):**
  - HUD: current fish name, tier, hunger meter bar, score/mass.
  - Leaderboard: top 10 players by mass, updated every few seconds.
  - Evolution picker: when the player fills their hunger meter, show a modal with 2–3 fish choices for the next tier. Display stat comparisons.
  - Minimap: small rectangle in a corner showing the player's position on the full map and nearby large entities.

### Step 7: Client — Networking & Interpolation
- Connect via WebSocket on page load.
- Send input messages every frame (or throttled to tick rate): `{ type: INPUT, direction: {x, y}, boost: bool }`.
- Receive snapshot messages from the server: `{ type: SNAPSHOT, entities: [...], leaderboard: [...], tick: N }`.
- **Interpolation:** Buffer the last 2–3 snapshots. Render remote entities at a position interpolated between snapshots, offset by ~100ms. This smooths out network jitter.
- **Client prediction:** Apply the local player's input immediately for responsive movement. On each snapshot, reconcile (snap or blend) the local player's position toward the server's authoritative position.

### Step 8: Integration & Polish
- Wire everything together. Test with 2+ browser tabs connecting to localhost.
- Add a name entry screen before spawning.
- Add a death screen showing final score and a "Play Again" button.
- Sound effects are optional but nice-to-have: ambient ocean sounds, eating sound, evolution fanfare.
- Performance profiling: ensure the client runs at 60 FPS with 100+ visible entities. Optimize draw calls, reduce allocations in the hot path.

---

## Phase 3 — Balancing & Configuration

### Fish Stat Balancing Guidelines
Design each tier choice as a meaningful tradeoff:
- **Speed vs. Size:** Faster fish are smaller and harder to catch but need to eat more to evolve. Larger fish are slower but can eat a wider range of prey.
- **Turn Rate:** Agile fish can navigate caves and dodge predators. Lumbering fish dominate open water.
- **Depth Specialization:** Some fish excel in deep water (e.g., Giant Squid, Anglerfish) — they're strong in their zone but vulnerable at the surface. Others are surface generalists.

### Tuning Guide (for README)
Explain how to adjust:
- **Fish stats:** Edit `shared/fish-data.ts`. Change `speed`, `turnRate`, `size`, `depthRange` per fish type.
- **Spawn rates:** In `server/src/npc.ts`, adjust `TARGET_POPULATION_PER_ZONE`, `SCHOOL_COUNT`, `SPAWN_DELAY_MS`.
- **Map features:** In `server/src/world.ts`, adjust `ISLAND_COUNT`, `CAVE_LENGTH`, `MAP_WIDTH`, `MAP_HEIGHT`, `DEPTH_NOISE_SCALE`.
- **Growth rates:** In `shared/constants.ts`, adjust `HUNGER_PER_FOOD`, `HUNGER_TO_EVOLVE`, `SIZE_GAIN_PER_FOOD`.
- **Consumption threshold:** In `shared/constants.ts`, adjust `EAT_SIZE_RATIO` (default 1.3×).
- **Depth bonuses:** In `shared/constants.ts`, adjust `DEPTH_SPEED_BONUS`, `DEPTH_SPEED_PENALTY`.

---

## Phase 4 — Documentation

Create a `README.md` that includes:

### Running Locally
```bash
# Install dependencies
npm install

# Build shared types and both client/server
npm run build

# Start the server (default port 3000)
npm run start

# For development with hot-reload
npm run dev

# Open in browser
# http://localhost:3000
```

### Project Overview
- Brief description of the game.
- Architecture diagram (text-based): client ↔ WebSocket ↔ server ↔ game loop.
- List of all fish types with tier and brief stat summary.

### Configuration Reference
- Table of all tunable constants with their location, default value, and what they affect.

### Extending the Game
- **Adding a new fish type:** Add an entry to `FISH_DATA` in `shared/fish-data.ts`, add corresponding rendering logic in `client/src/assets.ts`, done.
- **Adding a new zone/biome:** Extend the depth system in `server/src/world.ts` and add visual treatment in `client/src/renderer.ts`.
- **Adding abilities:** The `ability` field in `FishDefinition` is reserved for this. Implement an ability system in the server physics step and trigger it via a new input action.

---

## Constraints & Quality Standards

- **No external game frameworks** (Phaser, Pixi, etc.) — keep it lightweight and educational. Canvas 2D + raw WebSockets.
- **TypeScript throughout.** Strict mode. No `any` types except in unavoidable interop.
- **Modular files.** No file over ~300 lines. If it's getting long, split it.
- **No premature optimization,** but be performance-conscious: avoid allocations in the game loop, use object pools for frequent entities, prefer typed arrays for network messages if performance demands it.
- **Test with multiple clients.** Every feature should work with 2+ players connected.
- **Comment non-obvious code.** Every file should have a top-level comment explaining its purpose.
- **Git-friendly:** Structure commits logically if applicable. Each phase could be a commit.

---

## Execution Flow Summary

1. **Analyze** `grappl.io` → output findings.
2. **Propose plan** → wait for confirmation.
3. **Build shared foundation** → build server core → build world gen → build player/NPC logic → build collision → build client renderer → build client networking → integrate & polish.
4. **Write configuration guide and README.**
5. **Verify** the game runs locally with multiple browser tabs.

Begin with Phase 0 now.
