# Interaction Handling

This template uses [`createCommandContext`](command_context.md) so slash, context menu, component, and plain message calls share one path.

<details>
  <summary><h3>Content</h3></summary>
  
- [Interaction Create](#interaction-create)
  - [Guards](#guards)
  - [1. Check for Autocomplete Interaction](#1-check-for-autocomplete-interaction)
  - [2. Parse Command Context](#2-parse-command-context)
  - [3. Get Command Declaration](#3-get-command-declaration)
  - [4. Execute Command](#4-execute-command)
  - [5. Run Command Logic](#5-run-command-logic)
- [Message Create](#message-create)
  - [Guards](#guards-1)
  - [1. Check for Help Command or Command Declaration](#1-check-for-help-command-or-command-declaration)
  - [2. Command Context Parsing](#2-command-context-parsing)
  - [3. Get Command Declaration](#3-get-command-declaration-1)
  - [4. Execute Command](#4-execute-command-1)
  - [5. Run Command Logic](#5-run-command-logic-1)

</details>
<hr>

# Interaction Create

When an `interactionCreate` event is fired, the app performs the following steps:

## Guards

Before parsing, `interactionCreate.js` checks:

- **`appLoaded`** - if false, replies with a loading error.
- The handler body is wrapped in **try/catch** (`errors.interactionFailure` + `handleError`).

## 1. Check for Autocomplete Interaction

`interactionCreate.js` checks if it is an **Autocomplete** interaction. If the bot is asleep (`isBotAsleep()`), it returns early with **no** user-facing error. Otherwise it runs the associated autocomplete function. Autocomplete never creates a command context.

## 2. Parse Command Context

If the interaction is not **Autocomplete**, `createCommandContext` builds the appropriate subclass:

| Interaction          | Class                |
| -------------------- | -------------------- |
| Slash command        | `InteractionContext` |
| Button / select menu | `ComponentContext`   |
| Context menu         | `ContextMenuContext` |

During construction (slash commands):

- Guild, user, channel, and options are stored on the instance.
- Respond methods are bound (`reply` / `editReply` / `deferReply`, or `update` / `deferUpdate` for components).
- The command path is resolved to a `commandsLib` name (for example `/manage log-channel check` -> `manageLogChannelCheck`). **Context menus** do not auto-map, their `execute` must call **`setCommandLogic("inspectMessage")`** (etc.) before `runCommand()`.

**Sleep** for slash/context-menu commands and components is enforced in **`getCommand`** (blocks everything except `/manage state` when asleep).

## 3. Get Command Declaration

`interactionCreate.js` calls `getCommand()`. Returns `null` if no declaration exists or sleep blocks the command (except state-change commands).

## 4. Execute Command

The declaration's `execute` runs. Slash and context-menu commands typically call **`runCommand(access, hidden, { defer })`**. **Components** often call **`prepareExecution(...)`** instead (for example `dismiss.msg` button) and run logic inline - not always through `runCommand`.

## 5. Run Command Logic

If `runCommand` / `prepareExecution` checks pass, the command logic runs (the context instance is passed in, often named `interaction` - see [Adding New Files](adding_new_files.md#bonus-command-logic-inside-command-declaration)).

> [!IMPORTANT]  
> For helpers beyond native Discord.js APIs, see [command context public methods](command_context.md#public-methods).

# Message Create

> [!TIP]
> To disable plain message commands, launch with **`--no-messages`**. The listener still attaches, `messageCreate.js` returns early when `info.appFlags.noMessages` is set.<br>
> Learn more about flags [here](README.md#app-flags).

## Guards

`messageCreate.js` ignores messages when:

- **`info.appFlags.noMessages`** is set
- The author is a **bot**
- The message is a **reply** or was created by an **interaction** (slash follow-ups)
- **`appLoaded`** is false (`checkValidMessage`)

## 1. Check for Help Command or Command Declaration

`messageCreate.js` uses regexes from [`commandUtils.js`](../src/functions/utils/commandUtils.js):

- Help - `help(manage.log-channel.check)` or `help(manage.log-channel.check);`
- Plain command - `manage.log-channel.check()` or `manage.log-channel.check(arg1, arg2);`

Names use **lowercase letters, digits, and hyphens**, separated by **`.`** (not spaces). Slash equivalents use spaces: `/manage log-channel check`.

Empty argument lists `()` are allowed. A trailing **`;`** is optional.

When **`REQUIRE_MENTION`** is `true` in [`commandUtils.js`](../src/functions/utils/commandUtils.js), a **guild** message must be exactly **bot ping + command** or **command + bot ping**. DMs still allow bare commands because the bot already knows it is being addressed.

Examples:

- `<@botId> bot.ping()`
- `bot.ping() <@botId>`
- DM: `bot.ping()`

## 2. Command Context Parsing

| Message pattern           | Class            |
| ------------------------- | ---------------- |
| `help(...)`               | `HelpContext`    |
| `command.subcommand(...)` | `MessageContext` |

Both attach message metadata and mock defer behaviour with a **typing loop** (`assignMessageResponds`).

For command calls:

- Arguments are parsed into options via `commandOptions` / validators (including **attachments** when declared).
- The path maps to `commandsLib` (for example `manage.log-channel.check()` -> `manageLogChannelCheck`).
- The event does one shared **bot mention check** up front, then passes that result into `parseHelpCommand` / `parseCommand`.

## 3. Get Command Declaration

`getCommand()` returns `null` when:

- No declaration matches the name (typo - **silently ignored**)
- The top-level slash command is **not registered** in this guild/global (`checkRegisteredCommand`)
- Bot is in **sleep** (same exception as slash: `manage.state()`)

**Invalid plain-message arguments are not rejected in `getCommand`** - parsing sets `optionsError`, then **`runCommand`** sends a help-style error during its pre-checks.

**Help** uses overridden `HelpContext.runCommand` (access check + formatted option list), it does not run `commandsLib` logic.

## 4. Execute Command

The declaration's `execute` calls `runCommand` with the file's `access` and `hidden` values (help flow uses the help override described above).

## 5. Run Command Logic

**Help command:** permission check, option listing (with autocomplete samples where relevant), then reply.

**Command call:** same path as slash once `runCommand` checks pass.

> [!IMPORTANT]
> Wrong argument types or counts trigger an option help reply (like help), unless access denied first.

If no command handled the message, `messageCreate.js` can also react to **direct bot mentions** or **bot-role mentions** with a random emoji. This behaviour is configured through **`info.reactToMentions`** and **`info.emojiReactions`**. Reactions are skipped when **`isBotMaintenance()`** is true (bot is asleep or in maintenance).

---

[<- Back to Main Page](../)
