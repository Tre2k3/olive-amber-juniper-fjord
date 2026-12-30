# $ackReligious: Memphis

Stylized third-person Memphis fashion/culture adventure. Play as Benji on Drop Day: walk the city, link with K Blanco, move the drop, ball the 901 Court, earn $ackdollars and Respect, wear virtual fits, and discover real SackReligious clothing.

**Build:** `0.9.0-rc`  
**Chapter 1:** The Drop Day (8 missions)

## Run

```bash
npm install
npm run dev
```

Open the preview. Press **ENTER MEMPHIS**.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Live game |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run test:mission` | Drop Day mission flow in the current game (preview running) |
| `node scripts/commerce-smoke.mjs` | BUY IRL / catalog |
| `node scripts/save-smoke.mjs` | Save versioning / no double rewards |
| `node scripts/tiny-live-smoke.mjs` | Concert entry, sound, both sets and return to the street (preview running) |
| `node scripts/street-life-smoke.mjs` | Bench dialogue, the Beale crowd and riverfront clearance (preview running) |
| `node scripts/daily-life-smoke.mjs` | Check the 12 routines, time skips, meetup, dynamic dialogue and court captions in the preview |
| `node scripts/lunch-smoke.mjs` | Follow orders at all three counters, interrupt the queue, eat together and return (preview running) |
| `node scripts/venue-life-smoke.mjs` | Watch the two lane 2 regulars alternate throws without affecting the player (preview running) |
| `node scripts/stride-test.mjs` | Directional walk cycles and planted shoes across the street cast |

## Controls

**Desktop:** WASD move · Shift run · Space jump · E interact · Q/R or mouse look · V camera · Esc pause · F / hold shoot on court

**Mobile:** left stick, camera drag, interact, run, jump, shoot. Landscape preferred. Portrait shows a rotate prompt.

**Tiny Live:** Follow the pink music note on Beale Street to the TINY marquee and press E or tap the prompt. While free-roaming on the street, the pause menu also opens the show. C (or RB/R1) cycles Auto, Close and Stage cameras. Space plays/pauses, N switches recordings, E cheers, X mutes and Esc returns you to your spot. On a standard controller use X/Square to play, Y/Triangle to switch sets, A/Cross to cheer and B/Circle to leave. Recordings and stage sheets load on entry, not at startup.

**901 Eats and 901 Bowl:** Watch Reese, Jada, Duke and Kim order at the trucks. Walk over to their picnic tables to catch the conversation. Press E at a window to place your own order; the line waits and resumes. At 901 Bowl, two locals take turns on lane 2. Their throws and scores are independent of yours.

**Street life:** Walk up to the bench between 2416 and 2420, the 901 Court fence, JUKE on Beale or the picnic table at the food trucks. Stay to hear both sides. Twelve walkers have morning, afternoon, sunset and night routines. Press E near one to talk. Time advances while you explore outdoors; N skips to the next period. At sunset, watch Elle and Shay meet outside HQ.

**Audience:** Near the TINY marquee, two pairs of fans walk up and leave the center aisle open. In Stage view, the first two arrivals are joined by six more fans. They tap, rock, bounce and two-step to the playback clock and react to cheers. Seek or switch sets to replay their entrance. Reduced motion keeps them still.

## What this is

A vertical-slice commercial game that can be embedded from the SackReligious site. The game is the discovery layer. Real checkout stays on the storefront. The client never collects cards or holds commerce secrets.

## Config

See `.env.example` for public variables only:

- `VITE_STORE_BASE_URL`
- `VITE_PRODUCT_CATALOG_URL`
- `VITE_ALLOWED_PARENT_ORIGIN`
- `VITE_ANALYTICS_ENABLED`
- `VITE_GAME_BUILD_VERSION`

Catalog for development: `public/config/store-products.json`

## Docs

- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)
- [docs/MISSIONS.md](docs/MISSIONS.md)
- [docs/WORLD.md](docs/WORLD.md)
- [docs/BASKETBALL.md](docs/BASKETBALL.md)
- [docs/VEHICLES.md](docs/VEHICLES.md)
- [docs/COMMERCE.md](docs/COMMERCE.md)
- [docs/LOVABLE_INTEGRATION.md](docs/LOVABLE_INTEGRATION.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/ASSET_GUIDE.md](docs/ASSET_GUIDE.md)
- [docs/ASTRA_HANDOFF.md](docs/ASTRA_HANDOFF.md)
- [docs/CLAUDE_HANDOFF.md](docs/CLAUDE_HANDOFF.md)
