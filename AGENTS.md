# Instructions for agents

An MCP server that tells when and where garbage trucks come in Taiwan. It runs on the person's own computer, or in their own Cloudflare account, with the same tools and answers. It has no map and no website. Keep it small. Ask the maintainer before changing a rule.

## Never

- Write down or log what somebody asked, or put a place into a request to anyone. That's what this program is for.
- Invent a time, a day or a position, or show a planned time as if it were the truck. What the data leaves open is told as open.
- Copy the data into this repository. It's fetched, and the samples in `test/emulator` are invented.
- Contact a real service from a test. While developing, fetch a file once, keep it outside the project and work from that.
- Pass for a browser, work around a block, or ask more often than `src/data/files.ts` and `src/live.ts` do.
- Say anything about taiwan-garbage-truck-map that isn't known. Without its work this program couldn't exist.
- List it anywhere (the MCP registry, Glama) until the maintainer of taiwan-garbage-truck-map knows about it: an entry can't be erased.
- Tell anyone to run `npx tw-garbage-mcp-app`: the name on npm isn't ours.

## How it's built

Shared by both versions:

- `src/cities.ts`: the 22 cities, the file of each, its area, and what its data can't tell (said with every answer).
- `src/data/files.ts`: fetches a city's file when it's asked about, keeps it packed, and looks once a day at most whether there's a newer one. `send.ts` is the only code that asks anyone for anything (on Cloudflare, `src/worker/relay.ts` says from where).
- `src/stops/read.ts`: ten shapes of rows into one kind of stop. `find.ts`: an address into stops. `schedule.ts`: the next time, and when not to say one.
- `src/live.ts`: the two live feeds. `src/dropoff.ts`: Taipei's sites and bins.
- `src/answers.ts`: what each tool finds. `src/report.ts`: how it's said. `src/server.ts`: the tools.
- `src/kept.ts`: what's remembered: values by name, each until its time, in SQLite. Synchronous, so nothing comes between reading and writing.

On a computer, `src/local`: `index.ts` is the command, one process for each assistant. They share a folder (`files.ts`), and a lock lets one at a time fetch.

On Cloudflare, `src/worker`:

- `index.ts`: OAuth, limits, and which page. It passes an assistant's request on to one Durable Object, `object.ts`, which does everything else.
- `relay.ts`: where requests leave from: the Worker's `fetch` handler, which `placement` runs in Taiwan. That doesn't apply to Durable Objects, so the object decides what's asked and when, has the handler send it, and unpacks and reads the answer itself: the handler has 10 ms of computing time. Every call that may ask a service goes through `visit()`. When the handler is lost, the object asks once more, which counts. It's not a way around a refusal: after one, neither of them asks.
- `vault.ts`: wrong PINs and disconnected assistants. `keys.ts`: sealing and signing.
- `words.ts`: every text on the pages, in both languages.
- `wrangler.jsonc`: people's copies get resource ids written into it. Never rename a binding, the class or the objects "owner" and "keyring", and only add migrations.
- `docs/update-tw-garbage-mcp-app.yml` is the update workflow for people's copies, which don't get `.github/`. The one in `.github/workflows` is the same file. A copy's workflow can't update itself, so its logic is in `scripts/merge-wrangler.mjs`.
- No script named `build`: Cloudflare would run it before each deploy.

Code from taiwan-garbage-truck-map is named in `THIRD_PARTY.md`. Add to it when you adapt more.

## The data

`docs/data.md` says where it's from, what it can't tell and what was seen. `docs/measured.md` has times and sizes: measure again before keeping it another way.

Days are Taiwan's, and Taiwan has no summer time. A time of 24:10 belongs to the day before. A day in a stop's name counts more than the day in the data.

## Work

- `npm run check`, `npm run lint`, `npm test`, `npm run build:local`, `npm run build:check` (the Worker's bundle and its size). `npx playwright install chromium` once.
- `PAGES_OUT=file` saves the pages that the tests see.
- Whatever a tool says must be the same in both versions: `test/worker/assistants.test.ts` asks both.
- The server has no schedule and no background work of its own. A call from an assistant, also from a reminder, is a person's use: never tell assistants to keep from routines.
- Answers are short, and the time comes first.
- Tests stay on this computer (`test/support/offline.mjs` for Node.js, `--host-resolver-rules` for the browser), and wait for a result, not for a time.
- Each rule has a test that fails without it.
- Pages: one question, few words, Taiwan's Chinese and English, WCAG 2.2 AA.
- A pressed button says that its answer is on its way (`BUSY_SCRIPT` in `src/worker/html.ts`, on every page with a form). Every form must work without the script.
- Exact versions in package.json, the newest MCP SDK, few packages.
- Comments only for a why that isn't obvious. Conventional commits: release-please makes the releases from them.
