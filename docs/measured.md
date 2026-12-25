# Measured

On a Mac (M-series), with the published files of 21 December 2026. Cloudflare's free plan gives a Durable Object 30 seconds of processor time for a request and 128 MB, and an account 100,000 written rows a day.

## The two biggest files

| | 新北市 | 臺中市 |
| --- | --- | --- |
| The file | 7.1 MB, 612 kB on the way | 8.3 MB, 678 kB on the way |
| Rows | 26,524 | 36,635 |
| Kept, packed | 580 kB, one row | 656 kB, one row |
| Pack it | 34 ms | 38 ms |
| Unpack it | 7 ms | 7 ms |
| Read it into stops | 45 ms | 51 ms |
| One search | 5 ms | 8 ms |
| Stays in memory | 9 MB | 12 MB |

All 22 cities: 36 MB, 3.5 MB on the way, 127,649 stops.

## The Worker, in Miniflare

Through OAuth and MCP, with the imitated host on the same computer. On Cloudflare the way to `garbage.yukai.dev` comes on top.

| | |
| --- | --- |
| First question about 新北市, fetched and kept | 199 ms |
| The same again | 8 to 14 ms |
| First question about 臺中市 | 201 ms |
| After Cloudflare has ended the object: 新北市, 臺中市 | 75 ms, 86 ms |
| A route with 104 stops | 5 ms |
| Seven cities on the disk | 3.0 MB |

The whole process of workerd grew from 108 MB to 196 MB with 新北市 and 266 MB with both. That includes workerd itself and what's not cleaned up yet, so it isn't what the limit of 128 MB counts. The same code in Node.js answers about both cities with a JavaScript heap limited to 40 MB, and fails with 34 MB. Afterwards 22 MB stay in use.

On Cloudflare the files come by way of the Worker's `fetch` handler (`src/worker/relay.ts`). With an invented file of 8.7 MB, five times each, that took as long as fetching it in the object (0.3 to 0.5 s on a busy computer) and as much memory (the process at 213 to 219 MB, against 187 to 214 MB). The handler sends the answer on packed: unpacking there would take most of its 10 ms, and 20 MB more. How much computing time Cloudflare counts for it wasn't measured.

## What was chosen, and why

- **A file is kept as it came, packed, in one row.** A row for each stop would be 26,000 written rows for one city, a quarter of a day's free share.
- **It's read whole.** Reading piece by piece would save memory that isn't short.
- **Two big cities stay in memory** (16 million characters). The rest is read again when it's asked about, which takes less than 0.1 s.
- **Only cities that are asked about** are fetched, and again only when the list of dates says that they've changed.
