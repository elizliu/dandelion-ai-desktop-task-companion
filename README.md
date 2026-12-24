<p align="center"><img src="docs/lion.png" width="136" alt="DandeLion, a little lion wearing a blue bow"></p>

# DandeLion — Your AI Desktop Task Companion

**A small lion for the things you said you’d do.** Click the lion to see what needs attention. Click again and the companion curls up while you work.

A deadline and the day you need to start are often different. Give an essay a due date and a next action. It can appear in this week’s plans and in Assessments, with one checkbox shared across both. Snoozing changes when you’ll see it again and keeps the deadline intact.

**0.2.0 · Apple silicon Mac source beta · Dot connection required**

![Overview with fictional tasks and assessments](docs/overview.png)

## Try it on your Mac

Before building, make sure your Dot can use a private task store you control. You need a compatible connected-Mac file bridge or HTTPS adapter. A dashboard link alone won’t work. Read [the setup guide](CONNECT.md) first.

Use macOS 13.5 or later on Apple silicon, native [Node.js 24](https://nodejs.org/en/download) with npm, and Apple’s Command Line Tools. The first build downloads Electron. Review the source before running it.

From the repository folder, run

```sh
npm ci
npm test
npm run build
npm run test:app
open build/release/DandeLion-darwin-arm64/DandeLion.app
```

The build checks its local ad hoc signature. It has no Apple Developer ID signature or notarization. Build from reviewed source for this preview. If macOS blocks a launch, keep its protections enabled. Do not bypass Gatekeeper. You can copy the locally built app to Applications after checking for an existing copy.

## Connect your Dot

Dot is the AI assistant you use in your own account. DandeLion reads a private task list that Dot can maintain. There’s no built-in Dot sign-in.

1. Choose **Connect my Dot → Copy prompt**. Open your own Dot chat, press **⌘V**, and send. Attach [CONNECT.md](CONNECT.md) from the project folder if asked. Never paste credentials into chat.
2. Confirm which private list to use. Start with fictional data. Wait for Dot to create the private file exchange on your Mac and report its store ID, record count and update time.
3. Return to the lion, choose **Test local files**, and compare those details. If they match, choose **Connect local bridge**. If the test fails, [check the setup guide](CONNECT.md#first-connection-on-a-mac) and retry. A trusted private HTTPS adapter is available under **Advanced**.
4. **Local bridge connected** means the app read the files. Choose **View tasks**. Ask Dot for a fictional update and check it under **Settings → Dot settings → Sync now**. Verify writeback separately before relying on it. This beta has been tested with a synthetic bridge. A live connection to another Dot account has not been verified.

Drag the lion to a convenient spot. The ♌︎ menu can reset the lion’s position, show the list or quit the app. Closing the list leaves the companion running.

<details>
<summary>First launch and longer-term planning</summary>

![Welcome with required Dot setup](docs/welcome.png)

![The left column scrolled down through Next Year and Later](docs/planning.png)

Screenshots use fictional tasks in a temporary profile. These examples are not loaded into your list.

</details>

## What changed in 0.2.0

- Across all seven wake animations, the lion’s tail follows its movements, and its pale whiskers tilt with its head.

- First use now requires pairing. A previous local-only welcome choice won’t unlock the app. Older local tasks and notes stay on this Mac and reappear after pairing. The Settings footer was removed. Attribution remains in this README and [CREDITS.md](CREDITS.md).
- A previously paired profile keeps its cached list offline. New tasks and edits to shared records queue on this Mac. The app retries while running and connected. **Settings → Dot settings → Sync now** retries immediately. Check pending counts and conflicts before deleting any local files.
- **Disconnect** pauses the file outbox or removes the saved HTTPS credential. Work stays cached. To resume, choose **Settings → Connect my Dot**, test again and confirm the same store and connection method. A pending edit is still waiting for confirmation.

## A few useful moves

| To do this | Use this |
| --- | --- |
| Capture something quickly | Type at the bottom, choose a date if needed, and press Return. Each section’s **+** starts with a date in that range. |
| Keep a promise or check back | Give a follow-up or waiting task a next action. Open a title for notes, dates, links, editing or deletion. |
| Push something back | Hover or Tab to the arrow and choose **Snooze**. Each press adds one local calendar day. |
| Clear a crossed-off card | Choose **Dismiss**. The record stays in Done under its completion day. Reopen it there. |
| Keep opportunities optional | **Pursue** turns one into a task. **Pass** dismisses the opportunity. |
| Remember a conversation | Use **Debriefs** for confirmed notes and link separate follow-up tasks. |
| Reduce interruptions | Choose reminder hours in Settings, use Quiet mode or enable Reduce Motion in macOS. |

Today includes overdue and undated work. Tomorrow is day 1. Next 7 Days covers days 2–8, Next 30 Days covers days 9–30, Next Year covers day 31 through the one-year anniversary, and Later holds everything beyond. A task can have dates in different ranges. Completed work stays crossed off through the local day unless dismissed. Completed assessments also retain their history. A missed deadline does not complete a task.

## Where the intelligence comes from

**Your Dot maintains the private store.** DandeLion verifies the store connection. Only you and your connector can confirm that Dot is linked to it. This preview has no public one-click Dot sign-in, hosted backend, built-in cloud model or bundled email, calendar or Slack access. Your own authorized workflows handle cloud updates. Desktop sync runs while the app is running and the Mac is awake.

**Messages is opt-in.** Local rules look for requests, commitments and evidence of replies. Choose direct chats for the session or enable all chats, including groups, starting with the last 48 hours. All-chat mode persists until you pause or turn it off. You can exclude a conversation from a suggestion. The app reads locally and never sends messages. Only a generic action you separately confirm can move to a connected store. No raw message text or contact list is uploaded by the scanner.

## Privacy and limitations

- Tasks, notes, preferences, the sync cache and local suggestions are stored under `~/Library/Application Support/DandeLion Desktop/`. They are ordinary local files, **not an encrypted vault**. Keep that folder private. Never attach it to an issue. HTTPS credentials use Electron safe storage backed by macOS. Disconnecting retains cached data.
- Pairing requires no Messages access. macOS can require Full Disk Access for the optional reader. That permission is broad. Leave it off unless you trust the specific built app. Never grant it to a terminal or development runtime just to try the app. No permissions are granted automatically.
- All-chat checks run about every five minutes while awake. Older gaps, rich text, group attribution and database format changes can produce misses or false positives. Check the status and review suggestions before acting.
- Alerts start off. Delivery depends on macOS settings, signing and Focus. The app has no automatic updater. Intel, Windows and Linux builds are untested and unsupported.
- To remove local data, resolve pending work and then disconnect, quit the app, then remove only its dedicated data folder if you no longer need its contents. Deleting local files does not erase a connected store.

## Development and checks

Use `npm start` for development. It shares this edition’s normal data folder. Use the automated tests for isolated profiles.

- `npm test` runs unit, synthetic SQLite and loopback service tests.
- `npm run test:app` checks the packaged executable with a temporary profile, a synthetic bridge and no personal data.
- `npm run test:ui` builds a separate invisible QA app and exercises onboarding, scrolling, keyboard and pointer interactions, restart, synthetic Messages and bridge operations. The QA build is not a release artifact.

The desktop app, renderer and animation are separate from the task model, date ranges, local reader and store adapters. See [the integration contract](CONNECT.md) and [credits and licensing](CREDITS.md).

With thanks to [Aditi Rajvanshi’s bee-todo](https://github.com/aditirajvanshi/bee-todo), the inspiration for a companion with a list tucked beside it. Adapted portions retain the ISC notice. No general open-source license has been chosen for DandeLion.
