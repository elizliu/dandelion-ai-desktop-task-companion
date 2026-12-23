# Connect your own Dot

DandeLion works offline with **Use without Dot**. To connect later, choose **Settings → Connect my Dot**. This is a bring-your-own-store interface. There is no bundled Dot sign-in, cloud service, scheduled job or shared database. A web dashboard URL on its own will not work.

## Start with your account

1. Choose one private task store you control. Ask your Dot which authorized tools can read it and whether they can run on your connected Mac. If these capabilities are unavailable, stay in local mode.
2. Pick one route below. Copy the corresponding prompt from Settings and give Dot this guide. Never paste a token, cookie or key into chat.
3. Test with a new, empty store first. Check the reported store and count before connecting. Try adding and completing a fictional task, disconnecting, reconnecting and resolving a conflicting edit. Approve real imports and write access separately.
4. Use **Sync now** to retry. Check pending changes and conflicts before disconnecting. A sign-in or server error does not turn a pending edit into a successful write.

> Help me connect DandeLion to my own private task store using CONNECT.md. Check what my account supports first. Keep existing tasks, overrides and tombstones. Test with synthetic data. Ask before creating files, importing data or enabling writes. Do not ask for secrets in chat. If an adapter is missing, explain what I need to host or authorize.

**Data boundary.** Existing local tasks stay local. New tasks created while connected and edits to shared tasks enter that store's queue. A new debrief is local unless you select sharing. Only an eligible generic Messages suggestion that you explicitly confirm can move to the shared store. Never sync the app profile, message database or logs. Disconnect removes the saved HTTPS token or pauses the file outbox. The private cache and pending work remain bound to that store. Revoke credentials at the issuer as well. Switching accounts in one profile is unsupported.

## Route A · Connected Mac

Use this if Dot has an authorized way to read and write private files on your Mac. You or a trusted developer must provide the other side of the exchange. Start read-only. No service credential goes into DandeLion or the exchange folder.

* Have the connector create `~/Library/Application Support/DandeLion Desktop/bridge/` under your account, mode `0700`. Use regular, single-link files owned by you, mode `0600`. No symlinks or shared folders. Paths are relative to the current Mac user.
* Write a matched `snapshot.json` and `ack.json`. Each file must be at most 8 MiB. Write temporary files in that directory, flush them, then rename atomically. Publish snapshot first, acknowledgement last. A mismatched pair pauses import. Recover an interrupted pair from a verified checkpoint.
* In Settings choose **Test local files**, verify the store and count, then **Connect local bridge**. The desktop owns `outbox.json`. An outbound queue alone does not deliver edits. Set a cadence for your own connector. Cloud jobs can keep running while your Mac sleeps. File exchange waits for the Mac and connector.

### Version 1 file contract

The following templates use placeholders. Generate a random store UUID once and keep it stable. Use one increasing positive integer sequence per published pair, even for a heartbeat. Use current UTC timestamps in canonical ISO format with milliseconds. Never change a record without incrementing its revision. Carry forward unchanged records exactly, including closed tasks and deleted notes.

```json
{"version":1,"store":"<store UUID>","sequence":1,"updated":"<UTC timestamp>","tasks":[],"debriefs":[]}
```

```json
{"version":1,"store":"<same store UUID>","sequence":1,"receipts":[]}
```

The app publishes `{version,store,sequence,active,operations}`. Each operation is `{operationId,base,record}`. The UUID identifies an immutable request. Base is null on create, otherwise the prior record including its revision. A source with an opaque revision may also supply `sourceRevision` as 64 hex characters. Keep the source revision exact. The new record omits both revision fields.

* Serialize connector runs. Respect the desktop's `.site-sync.lock` directory using exclusive creation and release only your own lock. Confirm matching store, sequence, active flag and unchanged operation immediately before each write. Stop on disconnect, uncertainty or mismatch.
* Apply only explicit edits against the exact base using conditional writes. Durably bind each operation ID to one payload and result. Replay identical requests safely. Never silently rebase over a conflicting closure or snooze. Reject a reused ID with a different payload.
* Read the committed store back before publishing `{operationId,status:"applied",rev}` in receipts. Confirm the matching record and revision. Use `{operationId,status:"conflict"}` for a confirmed conflict. Keep unresolved operations pending. Preserve verified receipts until the app consumes them. Never acknowledge an unsupported change as applied.
* Use [bridge.js](bridge.js) for validation and [queue-cleanup.test.js](queue-cleanup.test.js) for mixed queue and restart examples.

## Route B · Your private HTTPS adapter

Use a service you trust and administer. It needs authenticated GET and PUT on one HTTPS URL without user info, query parameters, fragments or redirects. Use a scoped, revocable token issued only to that store owner, delivered privately. The client uses a Bearer header and macOS-backed Electron safe storage. Enter the token only in Settings. Use **Test connection** before **Connect**. See [store.test.js](store.test.js) for a synthetic loopback fixture.

* GET returns `{version:1,store,tasks,debriefs}`. Store is a stable nonempty string. Tasks and debriefs are complete arrays. Omit debriefs only if unsupported.
* PUT accepts `{store,task}` or `{store,debrief}`. Require the quoted numeric revision in `If-Match` (zero for creation) and a unique `Idempotency-Key`. Validate ownership on every read and write. Reject mismatched stores, revisions and cross-owner access. Persist the mutation and replay result atomically. Return the same envelope with an increased record revision. Use 409 or 412 for conflicts. The desktop reads again after success.
* Keep one source of truth. If Dot runs scheduled extraction, it must write to that same store, preserving explicit overrides, snoozes and tombstones. This app does not run cloud extraction.

## Records

Use up to 5,000 tasks and 1,000 debriefs. Keep IDs unique across both. Use opaque IDs without personal data. Dates are local `YYYY-MM-DD`. Use positive integer `rev` and UTC `updated` on reads. Details are defined in [store.js](store.js), [sync.js](sync.js) and [debrief.js](debrief.js).

* Tasks have `id`, `title`, numeric `kind`, `status`, `rev` and `updated`. Kinds are 0 general, 3 assessment, 4 reply, 5 waiting, 6 opportunity. Status is open, done or dismissed. Use dismissed tombstones with a valid title. Keep due `date`, `next` action and `snooze` separate. Optional fields include `note`, HTTPS `url`, `links`, `manual`, `urgent`, `completedAt`, `completedDay`, `completedViews` and `completedOnAssessmentDate`. Bridge urgency stays on the Mac. Extended date groups and Dismiss from Overview are presentation choices. Never infer completion from an elapsed deadline.
* Debriefs use `type:"debrief"`, an ID starting with `event-`, date, title, people, note, takeaways, commitments, uncertainty, confirmed, taskIds, status, rev and updated. Use empty strings for unknown text. Use pending, skipped or completed. Record only what the user confirms. Ask privately before linking actionable tasks. A deleted debrief retains only type, id, rev, updated and status set to deleted.
