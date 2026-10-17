# Configs and Database

The project supports several types of configuration files that allow you to customize the bot's behaviour.

<details>
  <summary><h3>Content</h3></summary>
  
- [MongoDB Schemas Overview](#mongodb-schemas-overview)
  - [Access Schema (access.js)](#access-schema-accessjs)
  - [Profile Schema (profile.js)](#profile-schema-profilejs)
- [Global Configurations (src/config/)](#global-configurations-srcconfig)
  - [constants.js](#constantsjs)
  - [info.json](#infojson)
  - [labels.js](#labelsjs)
  - [constraints.json](#constraintsjson)
- [Server-Locked Commands (config.js)](#server-locked-commands-configjs)
- [Context Commands (config.json)](#context-commands-configjson)

</details>
<hr>

# MongoDB Schemas Overview

New schemas can be freely added in `src/schemas`. (see [Adding New Files](adding_new_files.md#new-schema))<br>
The app has two built-in schemas:

## Access Schema (access.js)

- **IDs**: The IDs of users and guilds relevant to the bot's behaviour. Each entry can include:
  - **`roles`**: access role groups for that ID.
  - **`idType`**: `"user"`, `"guild"`, or `"other"`.
  - **`listInAbout`** (boolean, default `false`): when `true`, include this user in the [/bot about](built_in_commands.md#bot-about) "Owner(s)" field.
    - Only applies to **`idType: "user"`** (ignored on `"guild"`/`"other"`).
    - Does **not** require the `owner` role.
- **Aliases**: Alternative names for servers, used in logs.

> [!IMPORTANT]
> The bot loads a **single** access document from the database (`Access.findOne()`). Only create one access document for your bot. If none exists, the bot creates a default one with empty `IDs`/`Aliases` and logs a warning/example payload.

An example of how an access document could look:

```json
{
  "IDs": [
    {
      "label": "OWNER_ID",
      "value": "<Discord user ID>",
      "roles": ["owner"],
      "idType": "user",
      "listInAbout": true
    },
    {
      "label": "FRIEND_1",
      "value": "<Discord user ID>",
      "roles": ["friendGroup1", "friendGroup2"],
      "idType": "user",
      "listInAbout": true
    },
    {
      "label": "FRIEND_2",
      "value": "<Discord user ID>",
      "roles": ["friendGroup2"],
      "idType": "user",
      "listInAbout": true
    },
    {
      "label": "HOME_GUILD",
      "value": "<Discord server ID>",
      "roles": ["homeGuild"],
      "idType": "guild"
    },
    {
      "label": "FRIEND_GUILD",
      "value": "<Discord server ID>",
      "roles": ["friendGuild"],
      "idType": "guild"
    },
    {
      "label": "OTHER_ID_TYPE",
      "value": "<Non user/guild ID>",
      "idType": "other"
    }
  ],
  "Aliases": [{ "label": "<Discord server ID>", "value": "<alias for the server name>" }]
}
```

The data from this document can be accessed throughout the app using the `info` object:

- IDs - `info[<ID label>]`.
- Aliases - `info.Aliases[<Discord server ID>]` (keys are the server's Discord ID, values are the display alias).

> [!NOTE]
> Aliases are optional but useful for servers with long or unusual names that might clutter the logs.

> [!NOTE]
> ID entries without `roles` (or with `idType: "other"`) are still stored on `info` but are **not** added to the role maps used for permission checks.

> [!TIP]
> You can add more fields to this file and the fields will automatically get parsed into `info`, check the comments in [access.js](../src/schemas/access.js) to configure the format of how they will be parsed.

**`copyMode`** (per field in the schema) controls how values land on `info`:

| Mode             | Stored shape in DB | Result on `info`                 |
| ---------------- | ------------------ | -------------------------------- |
| `direct`         | `{ label, value }` | `info[label] = value`            |
| `keep`           | any                | `info[fieldName] = value`        |
| `copy` (default) | `{ label, value }` | `info[fieldName][label] = value` |

## Profile Schema (profile.js)

- **botID**: The client's ID, used to store separate profiles for the test and production bots.
- **botLabel**: Lets the bot identify itself ("test", "main", etc). At runtime this is exposed as `info.appLabel` (used by `isTestBot()`).
- **presence**: Bot's status. (can be updated via [/manage presence](built_in_commands.md#manage-presence))
- **loginTime**: The time when the bot went online. (gets updated automatically)
- **loadCommandsTime**: The time when the commands were last registered. Helps ensure that they don't get re-registered too often. (gets updated automatically)
- **extraRole** (optional): The role the bot must have in a guild to register "extra" commands. (can be updated via [/manage extra update](built_in_commands.md#manage-extra-update))
- **logChannel** (optional): The ID of the Discord channel to send logs and errors to. (can be updated via [/manage log-channel update](built_in_commands.md#manage-log-channel-update))

An example of how a profile document could look:

```json
{
  "botID": "<Discord client ID>",
  "botLabel": "test",
  "presence": {
    "activity": "with commands",
    "activityType": 0,
    "status": "dnd"
  },
  "loginTime": "<Date>",
  "loadCommandsTime": "<Date>",
  "extraRole": "[extra]",
  "logChannel": "<Discord channel ID>"
}
```

> [!NOTE]
> A default profile will be created if there's none existing for the bot.

# Global Configurations (src/config/)

The app has 4 built in configuration files:

## constants.js

Enums, custom labels for Discord enums, bot's state options:

- `CONTEXT_ORIGINS` - labels for the event that created a command context (`InteractionCreate`, `MessageCreate`, `HelpMessageCreate`).
- `CONTEXT_TYPES` - names for command types (`ChatInput`, `ContextMenu`, `Button`, `PlainMessage`, etc).
- `TYPE_LABELS` - maps Discord's `ApplicationCommandOptionType` to human-readable option type names.
- `CHANNEL_LABELS` - maps Discord's `ChannelType` to readable channel type names.
- `ACTIVITY_LABELS` - maps Discord's `ActivityType` to readable activity type names.
- `STATUS_LABELS` - maps Discord's `PresenceUpdateStatus` to readable status type names.
- `STATE_CONFIG` - defines activity, status, and success/error messages for each bot state (`maintenance`, `sleep`, `active`).

> [!NOTE]
> See [src/config/constants.js](../src/config/constants.js) for the full reference.

## info.json

Defines user-facing messages and default display values:

- `version` - bot version string (shown in login logs and related messages).
- `reactToMentions` - whether `messageCreate` should react with emoji when the bot (or a role it has) is pinged.
- `emojiReactions` - array of emoji the bot can pick from when `reactToMentions` is enabled.
- `color` - default colors used across embeds and containers.
- `deny` - messages shown when users lack required permissions.
- `errors` - user-friendly error messages for common failure cases.
- `about` - description text lines used for the [/bot about](built_in_commands.md#bot-about) command (joined into the embed description). Bracketed slash references like `[/bot commands]` are replaced with clickable command references when possible.
- `aboutFields` - optional object of extra embed fields for [/bot about](built_in_commands.md#bot-about). Keys become field names, values become field values. Field values also support the same bracketed command-reference replacement. Example:

```json
"reactToMentions": true,
"emojiReactions": ["👋", "👍", "✅"],
"color": {
    "bot": "#124f67",
    "owner": "#b7c6b5",
    "deny": "#000000"
  },
"about": ["I'm a bot, I do things sometimes.", "Check out what I can do in [/bot commands]."],
"aboutFields": {
  "Birthday": "August 18th",
  "v1.0.0": "Aug 19, 2022",
  "Check ping": "Run [/bot ping]."
}
```

> [!NOTE]
> See [src/config/info.json](../src/config/info.json) for the full reference.<br>
> You can freely adjust the colors and messages to customize your bot's personality.

## labels.js

Definitions of key identifiers - super user roles, names of commands to `register globally`, names of `server locked` command folders and the name of the test commands folder.

```js
ownerRole: "owner", //bot's owner role
homeRole: "homeGuild", //bot's testing server role
testLabel: "test", //default label of the test bot

globalCommandNames: ["bot"], //top-level names of commands that should register globally
lockedFolderNames: ["serverLocked"], //folders that store server-locked commands
testFolderName: "test", //folder with test commands
```

## constraints.json

Discord API limits used by builder utilities and message helpers (not loaded into `info`) - max description length, components per message, buttons per row, menu option counts, and similar.

> [!NOTE]
> See [src/config/constraints.json](../src/config/constraints.json) for the full list of limits.

# Server-Locked Commands (config.js)

Server-locked folders must include a `config.js` file that defines the checks required for the commands in the folder to be registered in a guild.

```
<Folder name>: async (guild) => <check function>
```

The file must export a function that receives `utilsLib` and returns the check map:

```js
module.exports = (utilsLib) => ({
  //register in servers with bot's owners
  owner: async (guild) => utilsLib.guildHasOwners(guild),

  //register in bot's testing server
  homeGuild: async (guild) => utilsLib.checkHomeGuild(guild?.id),

  //register where bot has "extra" role
  extraRole: async (guild) => utilsLib.hasExtraInGuild(guild),

  //register in "otherGuild" guild group
  otherGuild: async (guild) => utilsLib.checkGuild(guild?.id, "otherGuild"),

  //register in servers with members with "friendGroup" role
  friends: async (guild) => utilsLib.guildHasRoleUsers(guild, "friendGroup"),

  //register in all servers while the bot label is "test" (different from the built-in test/ folder check)
  inProgress: async (guild) => utilsLib.isTestBot(),
});
```

> [!NOTE]
> The built-in **`test/`** folder uses `checkTestBotGuild` (test bot **and** home guild only). The `inProgress` example above registers in **every** guild while the bot is marked as test.

You do not need to define a check for the test commands folder, as its name is specified in `labels.js` and the check is added automatically.

> [!TIP]
> View a working example in [src/commands/serverLocked/config.js](../src/commands/serverLocked/config.js).

# Context Commands (config.json)

Context menu commands don't natively support descriptions, so the loader cannot pull them from Discord.js.<br>
Any folder with context menu commands needs a `config.json` that maps each command name to a description.

```json
"<Context command name>": "command description"
```

The JSON key must match the context command's `setName` exactly (including spaces and capitalization).

If a slash command and a context command perform the same action, you can reference the slash command. The loader uses the first word after `/` to find the command, then matches a help line containing the **full** reference string (for example `/manage presence`).<br>
For example:

```json
"<Context command name>": "/existing slash command"
```

For example, the file could look like this:

```json
"Inspect message": "Get metadata about a message.",
"Inspect user": "Get metadata about a user.",
"Inspect msg user": "Get metadata about a user from a message.",
"Member profile": "/server member profile",
"Get plain message": "/get plain message"
```

> [!TIP]
> View a working example in [src/commands/context/config.json](../src/commands/context/config.json).

---

[<- Back to Main Page](../)
