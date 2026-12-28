<p align="center"><img src="docs/lion.png" width="136" alt="DandeLion, a little lion wearing a blue bow"></p>

# DandeLion — Your AI Desktop Task Companion

**A small lion for the things you said you’d do.** Click the lion to see what needs attention. Click again and the companion curls up while you work.

A deadline and the day you need to start are often different. Give an essay a due date and a next action. It can appear in this week’s plans and in Assessments, with one checkbox shared across both. Snoozing changes when you’ll see it again and keeps the deadline intact.

**0.3.0 · Apple silicon Mac source beta · Dot connection required**

## Watch the setup walkthrough

[![Watch the DandeLion v0.3.0 walkthrough](docs/onboarding-poster.jpg)](https://github.com/elizliu/dandelion-ai-desktop-task-companion/releases/download/v0.3.0/DandeLion-onboarding-v0.3.0-Return.mp4)

[Watch or download the video (MP4)](https://github.com/elizliu/dandelion-ai-desktop-task-companion/releases/download/v0.3.0/DandeLion-onboarding-v0.3.0-Return.mp4) · [Source beta v0.3.0](https://github.com/elizliu/dandelion-ai-desktop-task-companion/releases/tag/v0.3.0)

[See the step-by-step written setup walkthrough](https://elizliu.github.io/myportfolio/dandelion/setup.html) — numbered instructions, short action GIFs and copyable Terminal commands.

The video shows how to build the app, connect a compatible private Dot task store, and use the desktop companion. The Dot conversation is illustrative and the app uses fictional tasks. Pairing with another live Dot account has not been verified.

![Overview with fictional tasks and assessments](docs/overview.png)

## Try it on your Mac

**Before you start:** Apple silicon Mac, macOS 13.5 or later, native [Node.js 24](https://nodejs.org/en/download) with npm, and Apple's Command Line Tools. Your Dot needs a compatible private task store you control, through a connected-Mac file bridge or private HTTPS adapter. A dashboard link alone does not work. Read [CONNECT.md](CONNECT.md) before building. Review the source before running it.

### 1. Download and extract

Open [DandeLion v0.3.0](https://github.com/elizliu/dandelion-ai-desktop-task-companion/releases/tag/v0.3.0). Under **Assets**, choose **Source code (zip)**. Extract the archive into a folder.

### 2. Build and open DandeLion

Open Terminal in the extracted folder. Run each command and wait for it to finish.

```sh
npm ci
npm test
npm run build
npm run test:app
open build/release/DandeLion-darwin-arm64/DandeLion.app
```

The first build downloads Electron. The build checks its local ad hoc signature. It has no Apple Developer ID signature or notarization. If macOS blocks a launch, keep its protections enabled; do not bypass Gatekeeper. You can copy the locally built app to Applications after checking for an existing copy.

### 3. Connect your Dot

Dot is the AI assistant you use in your own account. There is no built-in Dot sign-in.

1. In DandeLion, choose **Connect my Dot → Local bridge → Copy bridge prompt**. Open your own Dot chat, press **⌘V**, and send. Attach [CONNECT.md](CONNECT.md) from the extracted folder if asked. Never paste credentials into chat.
2. Confirm which private list to use. Start with fictional data. Wait for Dot to prepare the private file exchange and report its store ID, record count and update time.
3. Return to DandeLion and choose **Test local files**. Compare the ID, count and time. If they match, choose **Connect local bridge**. If the test fails, [check CONNECT.md](CONNECT.md#first-connection-on-a-mac) before retrying. A trusted private HTTPS adapter is available in **Private HTTPS store**.

### 4. Verify the connection

When the app reports **Local bridge connected**, choose **View tasks**. Ask Dot for a fictional update in your test store, then choose **Settings → Dot settings → Sync now** to see it. Verify writeback separately before relying on it. The app has been tested against a synthetic bridge; a live connection to another Dot account has not been verified.

Drag the lion to a convenient spot. The ♌︎ menu can reset the lion’s position, show the list or quit the app. Closing the list leaves the companion running.

<details>
<summary>First launch and longer-term planning</summary>

![Welcome with required Dot setup](docs/welcome.png)

![The left column scrolled down through Next Year and Later](docs/planning.png)

Screenshots use fictional tasks in a temporary profile. These examples are not loaded into your list.

</details>

## What changed in 0.3.0

- New tasks and opportunities from your connected Dot appear in a compact **in-app popup** while your list is open. View opens a recap; dismissing the popup does not mark the new items seen. Discoveries made while the list is closed appear in the recap next time you open it. Initial pairing and old records do not flood you with notifications; edits, snoozes and locally created tasks do not replay as discoveries.
- The local Messages scanner has been removed. The app does not read iMessages, contact lists or the Messages database, and does not need Full Disk Access. Existing task records remain unchanged.
- Required Dot pairing, cached tasks and pending operations remain. The source beta keeps the existing `DandeLion Desktop` data folder. Disconnected edits remain queued for the same private store; **Settings → Dot settings → Sync now** retries the file exchange.
- Local, bounded panel-health diagnostics record basic window and renderer responsiveness metadata to help investigate intermittent input problems. **Restore panel input** in the menu clears interrupted input state without reloading an unfinished form. There is no automatic restart, and the intermittent freeze is not claimed to be fixed.

![An in-app notification with a fictional task and opportunity](docs/in-app-notification.png)

## A few useful moves

| To do this | Use this |
| --- | --- |
| Capture something quickly | Type at the bottom, choose a date if needed, and press Return. Each section’s **+** starts with a date in that range. |
| Keep a promise or check back | Give a follow-up or waiting task a next action. Open a title for notes, dates, links, editing or deletion. |
| Push something back | Hover or Tab to the arrow and choose **Snooze**. Each press adds one local calendar day. |
| Clear a crossed-off card | Choose **Dismiss**. The record stays in Done under its completion day. Reopen it there. |
| Keep opportunities optional | **Pursue** turns one into a task. **Pass** dismisses the opportunity. |
| Remember a conversation | Use **Debriefs** for confirmed notes and link separate follow-up tasks. |
| Reduce interruptions | Discovery notifications appear inside the app. Choose optional scheduled reminder hours in Settings, use Quiet mode or enable Reduce Motion in macOS. |

Today includes overdue and undated work. Tomorrow is day 1. Next 7 Days covers days 2–8, Next 30 Days covers days 9–30, Next Year covers day 31 through the one-year anniversary, and Later holds everything beyond. A task can have dates in different ranges. Completed work stays crossed off through the local day unless dismissed. Completed assessments also retain their history. A missed deadline does not complete a task.

## Where the intelligence comes from

**Your Dot maintains the private store.** DandeLion verifies the store connection. Only you and your connector can confirm that Dot is linked to it. This preview has no public one-click Dot sign-in, hosted backend, built-in cloud model or bundled email, calendar or Slack access. Your own authorized workflows handle cloud updates. Desktop sync runs while the app is running and the Mac is awake.

**No local Messages scanner.** Dot can maintain the task store using data sources you separately authorize. DandeLion itself reads the task store, not messages, emails, calendar or Slack records. It cannot access those services by itself.

## Privacy and limitations

- Tasks, debriefs, preferences and the sync cache are stored under `~/Library/Application Support/DandeLion Desktop/`. They are ordinary owner-only local files, **not an encrypted vault**. Keep that folder private. HTTPS credentials use Electron safe storage backed by macOS. Disconnecting retains cached data.
- Pairing requires no Messages access, Full Disk Access, microphone, camera or contacts permission. If you previously granted Full Disk Access for the removed reader, you may revoke it in macOS System Settings.
- A small local `panel-health.json` file retains at most 80 events from the past 48 hours on the next write: window visibility/focus, renderer response timing, input-lock flags, and aggregate input/row counts. It does not contain task content, URLs, keystrokes, coordinates or message contents, and is never uploaded. Intermittent freezes remain under investigation; Restore panel input and graceful reopen are recovery options, not a proven fix.
- Scheduled macOS reminders start off; delivery is controlled by macOS and Focus. New discoveries appear in-app independently of scheduled reminders. The app has no automatic updater. Intel, Windows and Linux builds are untested and unsupported.
- To remove local data, resolve pending work and disconnect, quit the app, then remove only its dedicated data directory if you no longer need its contents. Deleting local files does not erase a connected store.

## Development and checks

Use `npm start` for development. It shares this edition’s normal data folder. Use the automated tests for isolated profiles.

- `npm test` runs unit and synthetic bridge/store tests.
- `npm run test:app` checks the signed packaged executable with an isolated temporary profile and fictional bridge records. It verifies required pairing, in-app discovery and disconnected cache without touching your actual Dot store.

The desktop app, renderer and animation are separate from the task model, date ranges, and store adapters. See [the integration contract](CONNECT.md) and [credits and licensing](CREDITS.md).

With thanks to [Aditi Rajvanshi’s bee-todo](https://github.com/aditirajvanshi/bee-todo), the inspiration for a companion with a list tucked beside it. Adapted portions retain the ISC notice. No general open-source license has been chosen for DandeLion.
