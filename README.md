# tw-garbage-mcp-app: an MCP server for garbage trucks in Taiwan

[繁體中文](README.zh-TW.md)

Ask Claude, ChatGPT, Muse or another AI assistant when and where the garbage truck (垃圾車) comes, anywhere in Taiwan, with a free MCP server that you run yourself. For example:

- When does the truck come near 新北市板橋區文化路一段188巷 tonight?
- Where can I bring my recycling around here tomorrow?
- I missed it. Where does the same truck stop next?
- Where's the truck right now? (New Taipei and Taichung)
- Which drop-off site in 大安區 is open now? (Taipei)

> **Unofficial.** No city made, checked or approved it.

> **The times are the plan.** A truck can be early or late, and holidays and typhoons change everything. The city announces that, and this program doesn't know it.

It covers all 22 cities and counties, thanks to [taiwan-garbage-truck-map](https://github.com/Yukaii/taiwan-garbage-truck-map) by Yukai Huang and its contributors. They collect the open data of every city each week, clean it and publish it, and the search here is adapted from theirs. If you want a map, or nothing to install, use theirs: [garbage.yukai.dev](https://garbage.yukai.dev) and its own [MCP server](https://mcp.garbage.yukai.dev). It's excellent. This one has no map. It's for running your own copy, so that the places you ask about stay on your server.

## What it can do

| You want to know | It uses |
|---|---|
| When trucks come near an address, a road, a village (里) or a position | `garbage_when` |
| All stops of one route, in order | `garbage_route` |
| Where the trucks are now, in New Taipei and Taichung | `garbage_trucks_now` |
| Taipei's drop-off sites, open or not, and the bins on its streets | `garbage_dropoff_taipei` |

An answer looks like this:

> Now it's Thu 24 Dec 2026 10:00 in Taiwan.
>
> "文化路1段188巷11弄62號", 新北市 "板橋區 百壽里"
> - 13:47, route "220052 C17路線 下午": garbage, recycling and food scraps Mon Tue Thu Fri Sat. Next: today 13:47.
> - 18:47, route "220103 C17路線晚上": garbage, recycling and food scraps Mon Tue Thu Fri Sat. Next: today 18:47.
>
> These times are the plan, not where the truck is. Holidays and typhoons change them, and the city announces that.
>
> Data: 新北市's open data through garbage.yukai.dev, compared with the city's on Mon 21 Dec 2026, last changed Mon 21 Dec 2026.

A house number doesn't have to be a stop: the nearest ones on the road are found. An answer says what the data leaves open, and never makes up a time.

## What the data can't tell

- **Live positions** exist only for New Taipei and Taichung. Taichung's service didn't answer from abroad when we tried in December 2026. On Cloudflare your server asks Cloudflare to send its requests from Taiwan, but nobody has seen yet whether Taichung's service answers those. When it doesn't, the answer says so, and gives the plan.
- **Taipei and Kaohsiung have no weekdays in their data.** The rule for the whole city is used: no collection on Wednesday and Sunday.
- **Kaohsiung** has one time for each place, and nothing about recycling.
- **A few towns are missing**, such as 恆春鎮.

More, with all sources: [docs/data.md](docs/data.md).

## Two ways to run it

Both do the same, and are free.

| | [On Cloudflare](#on-cloudflare) | [On your own computer](#on-your-own-computer) |
| --- | --- | --- |
| Works with | any assistant, also on your phone and the web | assistants on that computer |
| Works while | always | the computer is on |
| You need | a Cloudflare and a GitHub account | [Node.js](https://nodejs.org) 22.19 or newer |

## On Cloudflare

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account and a free [GitHub](https://github.com/signup) account. Cloudflare puts your own copy of this program on GitHub, and runs your server from it.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chenhunghan/tw-garbage-mcp-app)

1. Press **Deploy to Cloudflare**, log in, and connect GitHub when it asks. Tick **Create private Git repository**.
2. Enter **OWNER_PIN**: a new PIN that only you know, at least 6 characters. Leave everything else as it is, and press **Deploy**.
3. Open your server's address, `https://tw-garbage-mcp-app.<you>.workers.dev`. It shows how to add it to your assistant.
4. On the same page, open **Settings**, then **Updates**, and follow the steps.

Never type your PIN into a chat: your server asks for it on its own page.

### Updates

Your copy looks for a new version every day, and Cloudflare then updates your server. Your PIN and assistants stay. To update at once: your copy on GitHub, then *Actions* → **Update tw-garbage-mcp-app** → *Run workflow*.

Whoever controls this repository can then change what your server does. Turn updates on only if you trust that. Without them your server stays as it is, also when the data changes and it stops working.

### Removing it

Delete the Worker in Cloudflare, and your copy on GitHub.

## On your own computer

For assistants that run on that computer, such as Claude Code and Claude Desktop. It isn't on npm, so you build it yourself, with [Git](https://git-scm.com) and Node.js:

```sh
git clone https://github.com/chenhunghan/tw-garbage-mcp-app.git
cd tw-garbage-mcp-app
npm ci && npm run build:local
```

For Claude Code, then run this in the same folder:

```sh
claude mcp add --scope user garbage -- node "$PWD/dist/index.js"
```

For another assistant, add a local (stdio) MCP server there, with the command `node` and the full path of `dist/index.js`.

**To update,** run `git pull && npm ci && npm run build:local` in the folder, and restart your assistant.

**To delete it,** run `node dist/index.js reset` in the folder, which deletes the files that were fetched. Then remove the server from your assistant, and delete the folder.

## Who learns what

- **The places you ask about stay on your server.** It writes down none of them, and keeps no log.
- **Your server asks nobody anything by itself,** only when an assistant uses it. That can also be a reminder you've set up.
- **`garbage.yukai.dev` learns which city.** Your server fetches that city's whole file, and looks once a day at most whether there's a newer one.
- **New Taipei and Taichung learn that somebody wants the trucks' positions,** all of them at once.
- **The company behind your assistant sees everything** you ask and the answers.

Details: [SECURITY.md](SECURITY.md).

## When something is wrong

- **It finds nothing**: try only the road, in Chinese as on the street sign, or the village (里). Coordinates work too.
- **A time or a place is wrong**: the data comes from your city. Its cleaning team (清潔隊) knows best.
- **"It may be out of date"**: the files can't be fetched right now, so the answer is from the copy that your server has. It tries again by itself.
- **You forgot your PIN**: in Cloudflare, open your Worker, then *Settings* → *Variables and Secrets*, and change `OWNER_PIN`.

## Development

```sh
npm ci
npx playwright install chromium
npm run check && npm run lint && npm test
npm run dev                    # the Worker on this computer; put OWNER_PIN in .dev.vars first
```

The tests never reach the real services: [test/emulator](test/emulator) imitates them, with invented stops. [AGENTS.md](AGENTS.md) says how the program is built, and [docs/measured.md](docs/measured.md) how fast it is.

## Licence

[MIT](LICENSE). [THIRD_PARTY.md](THIRD_PARTY.md) has the notice of the code from taiwan-garbage-truck-map. The data belongs to the cities and the environment ministry, under Taiwan's [open data licence](https://data.gov.tw/license): [the sources](docs/data.md#where-it-comes-from).
