# Testing

This template includes a smoke-test runner that generates cases from the commands the bot already loaded, then runs them for you.<br>
You do not need to write unit tests per command.

The smoke tests cover:

- Slash commands (and their plain-message equivalents through the same command logic)
- Context menu commands
- Autocomplete handlers

They do not cover components, event listeners, helpers, and similar pieces outside the mentioned flows.

<details>
  <summary><h3>Content</h3></summary>

- [How a Run Works](#how-a-run-works)
- [Setup](#setup)
  - [Config File](#config-file)
    - [Test Data](#test-data)
    - [Skipping Commands](#skipping-commands)
- [Running Tests](#running-tests)
  - [Simple Run](#simple-run)
  - [Full Run](#full-run)
  - [Exporting Transcripts](#exporting-transcripts)
- [Failures](#failures)
- [Test Folder Structure](#test-folder-structure)

</details>
<hr>

# How a Run Works

The system:

1. Snapshots every schema collection from your real DB into memory Mongo.
2. Boots the app against that copy and log in (same `clientOptions` as production).
3. Seals live Discord write APIs so the run does not send real messages or change roles/channels, and switches to a testing state so the live bot stays quiet.
4. Discovers cases from loaded slash/context/autocomplete declarations (option values are filled automatically).
5. Runs each case through a mock command context.
6. Prints the report (and optionally writes transcripts under `test/exports/`).
7. Shuts down.

During the run the bot will not operate as normal:

- Live client events are sealed - real users get a short "under test" reply.
- Slash commands are **not** re-registered for the session.
- Discord write/mutation APIs stay sealed for the session.

> [!NOTE]
> No data will be deleted, added, or altered in your real database. Collections are copied into a temporary in-memory MongoDB, and the bot runs against that copy.

> [!WARNING]
> The runner can't stub external APIs. If a command talks to Google APIs, HTTP APIs, or anything else outside Discord and your in-memory DB - and that call can add, alter, or delete real data - the tests cannot prevent that on their own.<br>
> Skip the command in [Skipping Commands](#skipping-commands), or guard a production block with:
>
> ```js
> if (info.appFlags?.testing) return; //skip during smoke tests
> ```

> [!WARNING]
> Keep database writes behind `runtimeLib` services so they hit the in-memory copy. Using mongoose methods directly in command implementations or helpers would bypass that protection.

# Setup

Make sure `.env` has:

- `TOKEN` - Discord bot token, needed to log in for the run
- `DBURL` - MongoDB URI, used only to copy data into the in-memory database

## Config File

<img align="right" style="width:350px; height:auto;" src="https://github.com/user-attachments/assets/de43b5e8-d993-46c2-9784-aec5a0f69d77" />

Rename [`config.json.example`](../test/config.json.example) to `config.json` in the `test` folder.

### Test Data

The system can pick some entities automatically, but it's recommended to set the test data manually so the tests are reproducible:

```json
{
  "testData": {
    "userId": "<Discord user ID, preferably owner>",
    "guildId": "<Discord guild ID, preferably home guild>",
    "channelId": "<Discord channel ID, should be in selected guild>",
    "messageId": "<Discord message ID, should be in selected channel>",
    "roleId": "<Discord role ID, should be in selected guild>",
    "otherUserId": "<a different Discord user ID, should be in selected guild>",
    "otherChannelId": "<a different Discord channel ID, should be in selected guild>",
    "otherRoleId": "<a different Discord role ID, should be in selected guild>"
  }
}
```

> [!NOTE]
> Leave a field as `""` to keep the default auto-pick.

Default auto-picks are:

- `userId`: Bot's owner
- `guildId`: Home guild, otherwise the first guild the bot finds
- `channelId`: Log channel (if set), otherwise the first channel the bot finds in the selected guild
- `messageId`: Latest message in the selected channel
- `roleId`: `@everyone` role
- `otherUserId`: Auto-pick someone else in the selected guild when possible
- `otherChannelId`: Auto-pick a different channel in the selected guild when possible
- `otherRoleId`: Auto-pick a different role in the selected guild when possible

### Skipping Commands

To skip an entire command or a specific sub-command, edit `skipCommands`:

```json
{
  "skipCommands": ["bot", "manageDatabaseReload"]
}
```

Valid values are:

- A top-level slash name (like `"bot"`) skips the whole command, including all subcommands.<br>
  Each subcommand still appears in the report as `SKIP`.
- A `commandsLib` function name (like `"manageDatabaseReload"`) skips only that subcommand.
- If the same string matches both a top-level name and a lib name, both are skipped.

Skipped commands are not executed and they do not count as failures.

# Running Tests

## Simple Run

Test with shortened output:

```bash
npm test
```

Prints a **partial** report (one `PASS` / `FAIL` / `SKIP` per command group).

## Full Run

For every individual case:

```bash
npm run test:full
```

Equivalent to `npm test -- --full`.

## Exporting Transcripts

To inspect what each case actually returned (beyond PASS/FAIL):

```bash
npm run test:export
```

Equivalent to `npm test -- --export`.<br>

To export and get full case lines:

```bash
npm run test:export -- --full
```

After the run, files are written under [`test/exports/`](../test/exports/):

```
test/exports/
  bot/
    botAbout_1.json
    botCommands_1.json
    botCommands_autocomplete_1.json
  manifest.json
```

Command cases use `{commandKey}_{n}.json`.<br>
Autocomplete probes use `{commandKey}_autocomplete_{n}.json`.<br>
Each file records options (or the focused autocomplete field), replies, and any sealed outbound traffic captured for that case.<br>
The files are **wiped** at the start of each export run and are **gitignored** by default.

> [!WARNING]
> Export dumps can contain message content, IDs, and autocomplete labels from your live data. Do not commit `test/exports/`.

# Failures

A case fails when:

- The command throws.
- The command calls `handleError` (including through `wrapWithCatch`).
- `console.error` is called while the case runs.
- The command finishes without a reply (`reply` / `editReply` / `followUp` / `update`).
- Autocomplete finishes without calling `respond`, or errors.

A normal `reply("...")` for bad input still counts as a pass. The system checks that the command ran and responded cleanly - not that every response looks perfect.

# Test Folder Structure

A quick overview of the `test` folders:

- **boot/** - Memory Mongo snapshot, test-ready bootstrap, test data picking, and `config.json` loading.
- **generateCases/** - Discover commands, build the option/autocomplete matrix, mock command context, and run each case.
- **generateReport/** - Console report formatting and transcript export.
- **seals/** - Patching methods for the run (block live client events, seal Discord outbound writes, treat `console.error` as a case failure).
- **exports/** - Transcript dumps (see [Exporting Transcripts](#exporting-transcripts)).
- **config.json.example** - Example config file (see [Config File](#config-file)).
- **run.js** - Entry point (`npm test` / `test:full` / `test:export`).

> [!NOTE]
> This smoke-test system was largely designed and built by Cursor. I've extensively proofread and tested it, so if the style looks different from the rest of the template, that is why.

---

[<- Back to Main Page](../)
