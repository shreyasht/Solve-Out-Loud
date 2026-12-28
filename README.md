<p align="center">
  <img src="./media/icon.png" width="112" alt="" />
</p>

<h1 align="center">Solve Out Loud</h1>

<p align="center">
  <strong>Practice system design, coding, low-level design and leadership interviews out loud with an AI interviewer, graded at your level, from Senior to Director.<br/>Runs on your own Claude Code, Codex or Gemini, no API key needed.</strong>
</p>

<p align="center">
  <a href="https://github.com/shreyasht/Solve-Out-Loud/actions/workflows/ci.yml"><img src="https://github.com/shreyasht/Solve-Out-Loud/actions/workflows/ci.yml/badge.svg?branch=main" alt="Tests" /></a>
  <a href="https://github.com/shreyasht/Solve-Out-Loud/actions/workflows/codeql.yml"><img src="https://github.com/shreyasht/Solve-Out-Loud/actions/workflows/codeql.yml/badge.svg?branch=main" alt="Security scan" /></a>
  <a href="https://github.com/shreyasht/Solve-Out-Loud/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
</p>

---

<p align="center"><img src="docs/media/demo.gif" width="860" alt="Solve Out Loud: talking a payments system design through with Hobbs, then the scorecard" /></p>

Solve Out Loud is a mock interviewer that runs in your browser, on your own computer. You draw a design,
write code or tell your own stories while talking it through with **Hobbs**, an AI interviewer who listens, asks follow-ups and
pushes back. At the end you get a score, a hire verdict and what to fix first.

## Quick start with Claude Code

You need a paid Claude plan (Pro, Max or Team, for example; the free plan doesn't include Claude Code) and
Chrome, Edge or Firefox. On ChatGPT instead? See [Quick start with Codex](#quick-start-with-codex). On Gemini?
See [Quick start with Gemini](#quick-start-with-gemini).

**1. Install [Claude Code](https://code.claude.com/docs/en/quickstart).** Open a terminal and paste:

```bash
# Mac or Linux
curl -fsSL https://claude.ai/install.sh | bash
```

```powershell
# Windows (PowerShell)
irm https://claude.ai/install.ps1 | iex
```

**2. Let it set up Solve Out Loud.** Open a new terminal, type `claude`
([not found?](https://code.claude.com/docs/en/troubleshoot-install#command-not-found-claude-after-installation)),
sign in when it asks, then paste this:

```text
Clone https://github.com/shreyasht/Solve-Out-Loud into a folder called solve-out-loud in my home folder, then follow its LOCAL_SETUP.md to set it up on this computer. If something is missing, like Node.js or Python, ask me before you install it. Keep going until "npm run local:check" says everything is ready, but don't start the app: I'll do that myself.
```

Claude Code asks before it runs commands. The voice models are about 500 MB, so the download can take a while.

**3. Start it.** When Claude Code says it's ready, type `/exit`, then run:

```bash
cd ~/solve-out-loud
npm run local
```

(On Windows, if PowerShell says that running scripts is disabled, type `npm.cmd` instead of `npm`.)

Open **http://127.0.0.1:5180**, pick a question, press **Start interview** and allow the microphone. Next time, just run those two
commands again.

## Quick start with Codex

You need a ChatGPT plan that includes Codex in the terminal (Plus, Pro or Business, for example) and Chrome, Edge or Firefox.

**1. Install [Codex](https://learn.chatgpt.com/docs/codex/cli).** Open a terminal and paste:

```bash
# Mac or Linux
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

**2. Let it set up Solve Out Loud.** Open a new terminal, type `codex`, choose **Sign in with ChatGPT**, then paste this:

```text
Clone https://github.com/shreyasht/Solve-Out-Loud into a folder called solve-out-loud in my home folder, then follow its LOCAL_SETUP.md to set it up on this computer with Codex. If something is missing, like Node.js or Python, ask me before you install it. Keep going until "npm run local:check" says everything is ready, but don't start the app: I'll do that myself.
```

Codex asks before it downloads anything or works outside its folder.

**3. Start it** as in step 3 above.

## Quick start with Gemini

You need a personal Google account and Chrome, Edge or Firefox. The app uses Gemini through Google's **Antigravity CLI**
(`agy`), not the older Gemini CLI, which no longer works with personal accounts. The free plan is enough to try it, with a
weekly limit; Google AI Pro and Ultra have higher limits and a stronger model for the judge.

Gemini support is new. It's tested against a stand-in, not yet in full interviews with a real account, so please
[report](https://github.com/shreyasht/Solve-Out-Loud/issues) what doesn't work.

**1. Install the [Antigravity CLI](https://antigravity.google/docs/getting-started).** Open a terminal and paste:

```bash
# Mac or Linux
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

```powershell
# Windows (PowerShell)
irm https://antigravity.google/cli/install.ps1 | iex
```

**2. Sign in.** Open a new terminal, run `agy login` and sign in with your Google account in the browser. If you have it
already, run `agy update` first.

**3. Set up Solve Out Loud.** With Node.js, Python and Git from [Requirements](#requirements) installed:

```bash
git clone https://github.com/shreyasht/Solve-Out-Loud.git solve-out-loud
cd solve-out-loud
npm run setup:gemini
npm run local
```

Then open **http://127.0.0.1:5180**. By default Google can use what you say to its AI to improve its products: you can
turn that off in Antigravity's settings, which is worth doing before a leadership round.

<details>
<summary><strong>Prefer to set it up yourself?</strong></summary>

With everything under [Requirements](#requirements) installed and Claude Code, Codex or Antigravity signed in:

```bash
git clone https://github.com/shreyasht/Solve-Out-Loud.git solve-out-loud
cd solve-out-loud
npm run setup   # installs everything, downloads the voice models, checks your AI tool (or setup:codex, setup:gemini)
npm run local   # builds the app and starts it at http://127.0.0.1:5180
```

`npm run setup` needs no admin rights: everything goes into this folder and your user cache. If something's
missing, it tells you what and how to fix it.

</details>

After pulling an update, run `npm run setup` again. Options and troubleshooting are in
**[LOCAL_SETUP.md](LOCAL_SETUP.md)**.

## What it does

- **Four kinds of interview:** system design on an [Excalidraw](https://excalidraw.com) canvas, coding
  in Java with tests you can run, and low-level design, where you design the classes, build them with
  an AI partner you guide, and take a change to the requirements. And a leadership round, where Hobbs
  digs into real stories about people and hard calls, and a story bank shows which themes still need one.
- **A realistic interviewer:** Hobbs talks with you hands-free, follows your drawing or code, throws in a
  curveball and gives small hints, never the answer. He can be warm, rushed, skeptical or quiet, or surprise you.
- **Scores you can check:** graded for the level you're interviewing for, with quotes from what you said
  and free articles on what to improve.
- **Plenty to practice:** 32 system design problems, eight of them about AI agents, 30 coding problems
  and five low-level design problems, or bring your own.
- **Progress over time:** your scores on a page of their own, with your weakest areas first.
- **Private by default:** your voice stays on your computer, and no API keys are needed.

The full list is in **[docs/FEATURES.md](docs/FEATURES.md)**.

> Solve Out Loud is built on **[SystemDesign.ai](https://github.com/ccd97/SystemDesign.ai)**, from
> [an earlier version](https://github.com/ccd97/SystemDesign.ai/tree/b10b36a9b36b1d9be948b9398c16cc7e3db752d0)
> released under the MIT license. It created the Excalidraw recorder, the question generator, the chat
> interviewer and the original judge.
> Thank you to its author. See [LICENSE](LICENSE).

## Requirements

- **Claude Code** (the default, with a paid Claude plan), **Codex** 0.179 or newer (with a ChatGPT plan
  that includes it) or **Gemini** through the Antigravity CLI 1.5 or newer (with a Google account), signed in with your own account.
- Node.js 20+, Python 3.10 to 3.13, and Git. It runs on macOS, Linux and Windows,
  and has been used most on a Mac so far.
- A microphone (Chrome, Edge or Firefox).
- To run your code in coding and low-level design interviews: a Java JDK, version 11 or newer (`brew install openjdk` on a
  Mac, or [Adoptium](https://adoptium.net)). Without it everything else still works.

## Privacy and usage

- **Your voice stays on your computer.** Audio is never sent, and there's no account and no analytics.
- **Text goes to your AI tool.** Claude Code, Codex or Gemini gets what you said, and your drawing or code.
- **It uses your own plan.** Scoring one interview takes four requests. The app never reads your login.
- **Your Java code runs on your computer.** On a Mac it can't reach the network or your home folder. On Linux
  and Windows it can, so run only code you trust.
- **It's for your own practice.** Don't host it for others: Anthropic, OpenAI and Google don't allow that with a plan
  sign-in.

More detail, including optional scorecards in git and the separate web build, is in
**[docs/PRIVACY.md](docs/PRIVACY.md)**.

## How it works

```mermaid
flowchart LR
  B["Browser: canvas, Hobbs voice pill,<br/>scores, IndexedDB"] -- localhost --> S["Local bridge<br/>127.0.0.1 only"]
  S --> A["AI tool:<br/>Claude Code, Codex or Gemini"]
  S --> W["Whisper (speech to text)"]
  S --> K["Kokoro (Hobbs's voice)"]
  S --> D[("~/SolveOutLoud backup")]
  S -. optional .-> R[("Your notes repo")]
  S --> J["Java (your code and its tests)"]
  A -. prompts only .-> P(("AI provider"))
```

The full picture, one interview turn step by step, a code map and the bridge's safety rails are in
**[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Choose your AI tool and models

Claude Code is the default. To switch, stop the app and run one of these, then start it again:

```bash
npm run setup:codex
npm run setup:gemini
npm run setup:claude
```

That checks the tool and saves the choice as `"ai": { "backend": "codex" }` in `solve-out-loud.config.json` on your
computer. It can't be changed from the browser. The one thing the page can have run is the Java code in a
coding interview, and the server takes that only from the app itself, not from other websites.

**Models.** In Settings → AI, set the **Interviewer model** (talks with you and writes questions;
a fast model keeps replies quick) and the **Judge model** (scores the session). Leave them empty for the
defaults. You can also set them in the config file, as `"interviewerModel"` and `"judgeModel"` in `"ai"`.

| | Interviewer | Judge | Other names you can use |
|---|---|---|---|
| Claude Code | `sonnet` | `opus` | `haiku`, or a full model name |
| Codex | `sol` | `astra` | `terra`, `luna`, or a full model name |
| Gemini | `helium` | `neon` | `carbon`, `hydrogen`, or a full model name (`agy models` lists yours) |

The AI partner in low-level design interviews always uses the smallest model, Haiku, Luna or Hydrogen, and nothing sets it to a bigger one.
If your plan doesn't have it, the partner says so and doesn't answer.

Each short name means the newest model of that kind. If your ChatGPT plan has no model of that kind, Codex's own default is used.
With Gemini it's Helium: Neon and Carbon need a paid Google AI plan, so on a free one Helium is also the judge.

**What's the same.** With all three, Hobbs's reply is streamed, talking over him stops it, the judge sees a picture
of your drawing, and what was read once is reused to save your plan. Your own settings, instructions, tools and
MCP servers for Claude Code or Codex stay out of the interview. With Gemini the app uses an agent of its own with no
tools, but Antigravity documents no way to leave out a personal `GEMINI.md`, and interviews show up among your Antigravity conversations.

`npm run local:check` tells you which tool and models are in use, and the server prints them on start.

## Personal settings

Most things are in the app's Settings: target level, interview length, curveballs, interviewer name and
voice, hands-free pause, backup folder and scorecard repo. To keep personal defaults out of git, copy
`solve-out-loud.config.example.json` to `solve-out-loud.config.json` (ignored by git) and edit it.

## Development

```bash
npm run dev:local     # Vite with hot reload; run `npm run local:server` alongside it
npm test              # app and bridge tests (no models or network needed)
npm run coverage      # the same, with a coverage report in coverage/
npm run test:python   # tests for the Whisper and Kokoro helpers
```

Open work is listed in **[TODO.md](TODO.md)**. Every push runs the tests with coverage, the setup and app on Windows, CodeQL, a dependency audit (npm and pip) and a secret scan on
GitHub Actions. Contributions are welcome: see **[CONTRIBUTING.md](CONTRIBUTING.md)**, the
[code of conduct](CODE_OF_CONDUCT.md) and [how to report a security issue](SECURITY.md).

## License

MIT. Original work copyright (c) 2026 SystemDesign.ai; changes and additions copyright (c) 2026 Shreyash.
See [LICENSE](LICENSE).
