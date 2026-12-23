# Copied code

Parts of this program are adapted from [taiwan-garbage-truck-map](https://github.com/Yukaii/taiwan-garbage-truck-map) by Yukai Huang and its contributors:

- how an address finds its stop, and the lists of cities and districts (`src/stops/find.ts`, `src/cities.ts`)
- reading the opening hours of Taipei's drop-off sites (`src/dropoff.ts`)
- where the two live feeds are, their fields, and how a truck is joined to its route (`src/live.ts`)
- the shapes of the published files (`src/stops/read.ts`)

Its licence:

```text
MIT License

Copyright (c) 2025-2026 Yukai Huang

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The data isn't in this repository. [docs/data.md](docs/data.md) names its sources and their licence.
