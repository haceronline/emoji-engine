# The rooms 👥

What lets people see each other. One room is up to 20 people; a room exists while someone is in it, and nothing is stored but, on Cloudflare, an alarm that clears out whoever left without saying so.

- `room.js` the room itself: checks what arrives, passes it on. The messages are described at the top.
- `local.mjs` the same rooms on your computer: `npm run rooms`, and open the game at `localhost`. With `-- --lan`, phones on your wifi too.
- `worker.js`, `wrangler.toml` the same rooms on Cloudflare.
- `npm run rooms:check` tests all of it without a browser.

## Publishing them

1. In `wrangler.toml`, `ORIGINS` are the pages that may open a room.
2. `cd server && npx wrangler login && npx wrangler deploy`. It prints an address.
3. Put it in `SERVER`, at the top of `src/net/Net.js`, with `wss://` in front. Without it, the published game has no 👥. If you fork the engine, publish your own rooms: these only open for this page.

The free plan has 100,000 requests a day (20 incoming messages count as one) and 13,000 GB-s. Moving sends 10 messages a second, so that is about 55 hours of people moving, or 28 hours of open rooms, a day. Past that, 👥 stops until 00:00 UTC and the game goes on alone.

## What is not shared yet

Each person plays their own round: gems, bosses, police and street cars are their own. Maps made in MAP are not sent. Runner, Golf, Puzzle and Cinematic have no company.
