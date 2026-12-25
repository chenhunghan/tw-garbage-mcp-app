# Security

What this program protects, and what it can't, on [your own computer](#on-your-own-computer) and [on Cloudflare](#on-cloudflare).

## Reporting a problem

Use **Report a vulnerability** on this repository's *Security* tab, not a public issue. Say what you found, how to repeat it, and the version. Never include a PIN or your own address.

Problems at Cloudflare, GitHub, an assistant, a city's service or `garbage.yukai.dev` belong with them.

## What you ask about

The place where you wait for the truck is probably where you live. So:

- **Nothing about a question is written down,** and there's no log and no telemetry. The place is used in memory to answer, and is gone after that.
- **No request to anyone has a place in it.** The program fetches a whole city's file, and the positions of all of a city's trucks.
- **Your assistant keeps what it was told**, in its chat history and by its company's rules. This program has no say in that.

## Who learns what

| Who | When | What |
| --- | --- | --- |
| `garbage.yukai.dev`, the website that publishes the files (on GitHub Pages) | The first time you ask about a city, and when that city's file has changed | Which city's file is wanted. With a position close to a border, the files of the cities around it |
| The same | Once a day at most, on a day you ask something | That somebody wants the list of dates |
| 新北市's and 臺中市's open data services | You ask about trucks right now, or about a stop there where the truck is due within an hour and a half | That somebody wants the positions of all trucks |

The server asks for nothing by itself. "You ask" also means a reminder that you've set up in your assistant.

They also see this program's name and version, and where the request comes from: your own internet address from your computer, or one of Cloudflare's, in Taiwan as far as Cloudflare keeps to it. Cloudflare adds a header, `CF-Worker`, with the domain your server is on, such as `<you>.workers.dev`. That name is one you chose, so don't choose your own name if you mind.

It only reads. After 403 or 429 it leaves a service alone for an hour or 15 minutes, or as long as the service asks, up to a day. It fetches at most 40 files a day. It asks each city for its trucks at most 60 times an hour. An answer is used again for 45 seconds, but on your computer only by the same assistant, and on Cloudflare only until the server restarts.

## What's kept

| What | Until |
| --- | --- |
| The files of the cities you asked about, as they were published. They're public, so they aren't encrypted. They show which cities you asked about | A newer one replaces it |
| How often a service was asked, and until when it's left alone | A day |
| On Cloudflare: wrong PINs and new connections, with the internet address they came from, and which assistants you disconnected | A day, and 61 days for the last |

What has ended isn't used any more. It's deleted when something new is written, so on a server that nobody asks anything it stays longer.

## On your own computer

Everything is in `~/.tw-garbage-mcp-app` (another folder with `TW_GARBAGE_MCP_APP_DIR`), mode 700, files mode 600: `data.sqlite`, and an empty `fetch.lock`.

The program has no address of its own: only the assistant that started it can talk to it.

## On Cloudflare

**Who gets in.** Your PIN is asked for before an assistant is connected, and before the settings. After 5 wrong ones an address waits 15 minutes. After 50 in a day, from anywhere, no PIN works until some have aged out or you change it; connected assistants go on. A short PIN is only as good as these limits: choose one that isn't your birthday. After the PIN, the settings stay open in that browser for 15 minutes, or until you close them.

**Where it's kept.** In a Durable Object that Cloudflare is asked to make close to Taiwan. That's a wish, not a promise. The requests leave from another part of your server, which Cloudflare is asked to run in Taiwan. They and the answers pass through it and aren't kept there. The list of connected assistants is in Cloudflare KV, which is worldwide and holds nothing about you.

- Wrong PINs, connections and settings are encrypted (AES-256-GCM) with a key that the server makes and keeps in the same Cloudflare account. So this protects against a copy of the storage, not against someone in your account.
- The internet addresses beside them are only hashed, without that key. Whoever has a copy of the storage can find an IPv4 address by trying them all.
- Whoever can sign in to your Cloudflare account, or change your copy on GitHub, can change what your server does, and so see what you ask from then on. Use two-factor sign-in on both.
- Cloudflare's logs are off for this Worker, and it writes nothing to them.

**Updates.** With the update workflow, your server takes each new release of this repository. Whoever controls the repository can change what your server does.

## Text from the data

Names of places and routes are written by others. They're in quotes, without line breaks and not too long, and the assistant is told that they're data, not instructions. No assistant is proof against text that's meant to steer it, so be careful with what else yours can do.

Whoever controls `garbage.yukai.dev` could publish wrong times. The program checks only that a file has the form it knows.
