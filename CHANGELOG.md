# Changelog

## [0.4.2](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.4.1...tw-garbage-mcp-app-v0.4.2) (2026-12-26)


### Bug Fixes

* **muse:** leave the list of tools to the server ([#13](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/13)) ([3ac94f9](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/3ac94f9220ae6ba9a10d421feb06d4965c047089))

## [0.4.1](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.4.0...tw-garbage-mcp-app-v0.4.1) (2026-12-25)


### Bug Fixes

* on a computer, a refusal counts as soon as it begins, also when the rest is lost ([#11](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/11)) ([26c45f2](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/26c45f20f4c2eca50565054bbec477b282b877ae))

## [0.4.0](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.3.1...tw-garbage-mcp-app-v0.4.0) (2026-12-25)


### Features

* on Cloudflare, ask the cities' services from Taiwan ([#9](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/9)) ([cebe780](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/cebe78030bd20a0cfcff975496dbebe3f1843421))

## [0.3.1](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.3.0...tw-garbage-mcp-app-v0.3.1) (2026-12-25)


### Bug Fixes

* a page that's closed while the server starts no longer breaks the next one ([7c74075](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/7c7407561bfd7b6a6274b229c743c7e914d519f9))
* find trucks and routes by a district's short name, such as 板橋, and only of that district ([7c74075](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/7c7407561bfd7b6a6274b229c743c7e914d519f9))
* live positions in a form that isn't understood are no longer told as no trucks ([7c74075](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/7c7407561bfd7b6a6274b229c743c7e914d519f9))

## [0.3.0](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.2.0...tw-garbage-mcp-app-v0.3.0) (2026-12-25)


### Features

* assistants may use this in routines, and are told to be proactive ([#6](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/6)) ([cb50731](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/cb50731112a416b17cc8158384caabbd708d2ab1))


### Bug Fixes

* a district's trucks and routes are that district's ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* a file has its own date, not the day it was fetched ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* a long round that goes on after midnight can be read to its end ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* after a reset, an assistant that's open goes on working ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* after midnight, a route shows last night's round while the truck is still out ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* one city's missing or broken file no longer hides the other cities ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* opening hours that aren't fully understood are no longer guessed ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* places, times and files that aren't certain are no longer told as if they were ([#4](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/4)) ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))
* the limits on requests hold for any day and any hour ([164765d](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/164765d5f13f5aeeb00801e175a5ec0c0cbfc11b))

## [0.2.0](https://github.com/chenhunghan/tw-garbage-mcp-app/compare/tw-garbage-mcp-app-v0.1.0...tw-garbage-mcp-app-v0.2.0) (2026-12-23)


### Features

* show at once that a pressed button's answer is on its way ([#2](https://github.com/chenhunghan/tw-garbage-mcp-app/issues/2)) ([3012ab7](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/3012ab7c3ba779969ccc09dcc57082655df9c03f))

## 0.1.0 (2026-12-23)


### Features

* the same in a person's own Cloudflare account, behind a PIN ([07bce8f](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/07bce8f74ca1c90fa1bace43c970e448949043c3))
* updates for people's own copies, and how to use it ([b69bec6](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/b69bec63e226d3dad2c7a48ef240265f7dcd43ff))
* when and where garbage trucks come, from an assistant on the same computer ([c0452fa](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/c0452fa05bcf70c93569a7517431d0c5b68f7b9a))


### Bug Fixes

* tell Muse that access is renewed at /token too ([f01681f](https://github.com/chenhunghan/tw-garbage-mcp-app/commit/f01681f9fbeb6a1174e9aac7b0e4ed2e5d383d41))
