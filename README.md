<p align="center">
  <img src="./assets/hotbox-512.png" width="128" height="128" alt="HotBox icon: a pixel-art dumpster on fire" />
</p>

<h1 align="center">HotBox</h1>

<p align="center">One window for every coding agent you pay for. With more fire.</p>

<p align="center">
  <a href="https://github.com/Saijayaranjan/HotBox/releases/latest"><strong>Download for macOS and Windows</strong></a> ·
  <a href="#use-it-from-your-phone">Phone</a> ·
  <a href="#build-it-yourself">Build it</a> ·
  <a href="./docs/README.md">Docs</a>
</p>

<p align="center">
  <img src="./.github/images/home.png" width="100%" alt="The HotBox home screen: projects on the left, a new chat in the middle, and the burning send button" />
</p>

> **HotBox is an unofficial fork based on the T3 Code source code.** It is not affiliated with,
> endorsed by, or maintained by T3 Tools, Inc., Anthropic, OpenAI, or Spotify.

HotBox runs the coding agents already installed on your computer (Claude Code, Codex, OpenCode, Cursor, Grok and more) and puts them in one app. You bring your own subscriptions. HotBox sells nothing and sends no usage data.

## What's different here

- **Several accounts side by side.** Add more than one Codex account, each with its own login and its own limits, and choose the account for each chat. Turn on **Settings → Advanced → Threads → Usage limits → Auto-switch Codex accounts** to switch at the five-hour limit. HotBox prefers idle compatible accounts, then the lowest five-hour usage. The model and reasoning effort stay the same.
- **A model picker with tabs.** Search, favourites, and an effort slider whose pixels build up level by level, all the way to Max.
- **Context you can read.** See what is filling the context window, and set the level at which it compacts by itself.
- **Usage at a glance.** Every plan's limits, your tokens, and your cost over time, on one page.
- **Spotify in the sidebar.** Play, pause, skip, and jump to any part of the song.
- **A send button that burns.** The longer your message, the bigger the fire.
- **Pixels everywhere.** Dithered animations drawn on small canvases, and all of them respect your system's Reduce Motion setting.
- **Its own updates.** New versions arrive inside the app, straight from this repository.
- **A few things we won't tell you about.** One of them likes the Konami code.

<table>
  <tr>
    <td width="50%"><img src="./.github/images/models.png" alt="The model picker with its effort slider" /></td>
    <td width="50%"><img src="./.github/images/usage.png" alt="The usage page with pixel columns" /></td>
  </tr>
</table>

Everything T3 Code does is still here: worktrees for each chat, diffs, commits and pull requests, a terminal, a browser, skills, automations, and remote access.

## Install

Get the file for your computer from [Releases](https://github.com/Saijayaranjan/HotBox/releases/latest).

| Computer                 | File                     |
| ------------------------ | ------------------------ |
| Mac with Apple silicon   | `HotBox-1.0.2-arm64.dmg` |
| Windows 10 or 11, 64-bit | `HotBox-1.0.2-x64.exe`   |

A version for Macs with an Intel chip is on the way.

**Windows:** the installer is not signed yet, so SmartScreen may say "Windows protected your PC". Choose **More info**, then **Run anyway**.

You also need one agent that is installed and signed in. For example, install [Claude Code](https://claude.com/product/claude-code) and run `claude auth login`, or install [Codex CLI](https://developers.openai.com/codex/cli) and run `codex login`.

HotBox looks for new versions on this repository's Releases page and offers them inside the app, so you only install by hand once.

HotBox keeps its data in `~/.hotbox`, apart from T3 Code, so both can live on one computer.

## Use it from your phone

HotBox has no phone app of its own. It works with T3 Code's official app for [iPhone](https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824) and [Android](https://play.google.com/store/apps/details?id=com.t3tools.t3code), because both speak the same protocol.

- **On the same Wi-Fi or Tailscale network:** in HotBox open **Settings → Sharing & access**, turn on **Network access**, create a pairing link, and scan it with the phone app. No account needed.
- **From anywhere:** sign in to T3 Connect in HotBox and in the phone app. T3 Connect is T3 Tools' own service, with its own account and terms.

If the phone app is updated to a newer protocol than HotBox has, it will ask for a newer version until HotBox catches up.

## Privacy

- HotBox sends no analytics and no crash reports. The switch is off in the code, not only in settings.
- Your prompts go to the agent you choose, under that agent's own terms.
- Spotify controls talk to the Spotify app on your computer. No Spotify account access is asked for.
- T3 Connect is used only if you sign in to it.
- HotBox asks GitHub whether a new release exists.

## Build it yourself

You need Node 26, [Vite+](https://viteplus.dev), and Rust.

```bash
vp install
```

```bash
node scripts/build-desktop-artifact.ts --platform mac --target zip --arch arm64 --build-version 1.0.2
```

Use `--platform win --target nsis --arch x64` on Windows. Builds from a fresh copy leave T3 Connect off. To turn it on, copy `.env.example` to `.env` first.

## Credits

HotBox stands on other people's work:

- [T3 Code](https://github.com/pingdotgg/t3code) by T3 Tools, Inc., the source code this fork is based on (MIT).
- [dsh-claude-effort-slider](https://github.com/youqisibun/dsh-claude-effort-slider) by youqisibun, the pixel band behind the effort slider (MIT).
- [Jersey 10](https://github.com/scfried/soft-type-jersey) by The Soft Type Project Authors, the wordmark typeface (SIL Open Font License 1.1).

The code is under the [MIT License](./LICENSE). T3 Tools' names and logos are not covered by it; see [TRADEMARK.md](./TRADEMARK.md). Claude, Codex, Spotify and the other product names belong to their owners.
