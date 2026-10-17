# Built-in Utilities

The bot includes several built-in utility functions in `src/functions/utils/` that can be accessed from any file with access to the `context` object.

<details>
  <summary><h3>Content</h3></summary>

- [Builder Utilities (builders/)](#builder-utilities-builders)
- [Command Utilities (commandUtils.js)](#command-utilities-commandutilsjs)
  - [parseHelpCommand](#parsehelpcommand)
  - [parseCommand](#parsecommand)
  - [checkBotMentions](#checkbotmentions)
  - [getMessageCommandName](#getmessagecommandname)
  - [getCommandsLibFuncName](#getcommandslibfuncname)
  - [fetchCommandRef](#fetchcommandref)
  - [replaceCommandRefs](#replacecommandrefs)
- [Access Utilities (accessUtils.js)](#access-utilities-accessutilsjs)
  - [refreshRoleMap](#refreshrolemap)
  - [isValidUserRole](#isvaliduserrole)
  - [isValidGuildRole](#isvalidguildrole)
  - [checkAccess](#checkaccess)
  - [checkOwnerAccess](#checkowneraccess)
  - [getAboutIDList](#getaboutidlist)
  - [checkGuild](#checkguild)
  - [checkHomeGuild](#checkhomeguild)
  - [hasExtraInGuild](#hasextrainguild)
  - [guildHasRoleUsers](#guildhasroleusers)
  - [guildHasOwners](#guildhasowners)
  - [checkTestBotGuild](#checktestbotguild)
  - [fetchUser](#fetchuser)
  - [fetchMember](#fetchmember)
  - [fetchMemberRoles](#fetchmemberroles)
  - [fetchMemberRole](#fetchmemberrole)
  - [fetchGuildRole](#fetchguildrole)
  - [fetchChannel](#fetchchannel)
  - [fetchMessage](#fetchmessage)
  - [checkUserPerms](#checkuserperms)
- [File Utilities (fileUtils.js)](#file-utilities-fileutilsjs)
  - [getFolders](#getfolders)
  - [getFiles](#getfiles)
  - [safeRequire](#saferequire)
- [Message Utilities (messageUtils.js)](#message-utilities-messageutilsjs)
  - [useV2](#usev2)
  - [messageUrl](#messageurl)
  - [replyIfNotPlain](#replyifnotplain)
  - [batchSendComponents](#batchsendcomponents)
  - [batchSendEmbeds](#batchsendembeds)
  - [findMessage](#findmessage)
  - [batchButtonRows](#batchbuttonrows)
  - [getMessageOwner](#getmessageowner)
  - [sendWithEphemeralToggle](#sendwithephemeraltoggle)
  - [stripEphemeralToggle](#stripephemeraltoggle)
- [Parse Utilities (parseUtils.js)](#parse-utilities-parseutilsjs)
  - [relativePathToAbs](#relativepathtoabs)
  - [getFileName](#getfilename)
  - [throwError](#throwerror)
  - [warn](#warn)
  - [chopNumber](#chopnumber)
  - [getCmdCategories](#getcmdcategories)
  - [filterOptions](#filteroptions)
  - [getSchemaInfo](#getschemainfo)
- [Text Utilities (textUtils.js)](#text-utilities-textutilsjs)
  - [capitalize](#capitalize)
  - [uncapitalize](#uncapitalize)
  - [endPlural](#endplural)
  - [getInitials](#getinitials)
  - [colorMsg](#colormsg)
  - [colorDiscMsg](#colordiscmsg)
  - [dualColorMsg](#dualcolormsg)
  - [codeBlock](#codeblock)
  - [ansiBlock](#ansiblock)
  - [normalizeNewLines](#normalizenewlines)
  - [emptyChar](#emptychar)
- [Time Utilities (timeUtils.js)](#time-utilities-timeutilsjs)
  - [timeToMilliseconds](#timetomilliseconds)
  - [millisecondsToTime](#millisecondstotime)
  - [timeDiff](#timediff)
  - [unixFormat](#unixformat)
  - [logTime](#logtime)
- [Validator Utilities (validatorUtils.js)](#validator-utilities-validatorutilsjs)
  - [isTestBot](#istestbot)
  - [isBotAsleep](#isbotasleep)
  - [isBotMaintenance](#isbotmaintenance)
  - [isComponentsV2](#iscomponentsv2)
  - [checkValidDescLength](#checkvaliddesclength)
  - [checkValidContentLength](#checkvalidcontentlength)
  - [checkValidUrl](#checkvalidurl)
  - [checkValidRole](#checkvalidrole)

</details>
<hr>

# Builder Utilities (builders/)

Utilities for creating Discord embeds, sections, containers, buttons, menus, and other interactive components.<br>
See [Builder Utilities](builder_utilities.md) for detailed documentation.

# Command Utilities (commandUtils.js)

Plain message and help parsing (and their regexes) live here.

> [!NOTE]
> `REQUIRE_MENTION` in this file toggles whether guild plain-message/help calls need a bot mention.<br>
> Full rules and examples: [Interaction Handling - Message Create](interaction_handling.md#message-create).

## parseHelpCommand

```js
utilsLib.parseHelpCommand(message <Message>, botMentioned <boolean>, { ignoreRequireMention <boolean> });
```

Parses `help(command.subcommand)`, trailing **`;`** is optional.<br>
Returns `{ commandNames }` or `undefined`.

Example:

```bash
help(bot.ping)
```

## parseCommand

```js
utilsLib.parseCommand(message <Message>, botMentioned <boolean>, { ignoreRequireMention <boolean> });
```

Parses `command.subcommand(arg1, arg2)` with **`.`** separators and lowercase/hyphen names.<br>
Empty `()` is allowed, trailing **`;`** is optional. Returns `{ commandNames, args }` or `undefined`.

Example:

```bash
bot.ping()
```

## checkBotMentions

```js
utilsLib.checkBotMentions(message <Message>);
```

Returns `{ botMentioned, botRoleMentioned }` for `messageCreate` handling.

## getMessageCommandName

```js
await utilsLib.getMessageCommandName(message <Message>);
```

Figures out which command produced a bot reply (slash or plain message). Returns a space-joined name like `"bot ping"` / `"manage log-channel check"`, or `null`.

Useful when another event (for example a reaction) needs to know which command created the message before continuing:

```js
const allowed = ["bot ping", "manage presence"];
const commandName = await utilsLib.getMessageCommandName(message);
if (!commandName || !allowed.includes(commandName)) return;

//safe to handle this message (reaction, follow-up, etc)...
```

## getCommandsLibFuncName

```js
utilsLib.getCommandsLibFuncName(nameParts <[string]>);
```

Maps name segments to a `commandsLib` camelCase function (for example `["manage","log-channel","check"]` -> `manageLogChannelCheck`).

## fetchCommandRef

```js
await utilsLib.fetchCommandRef(fullName <string>, { guild <Guild>, fallback <boolean> });
```

Returns a clickable Discord slash-command reference like `</bot ping:123456789012345678>` when the top-level command ID can be fetched and a corresponding `commandsLib` function exists.<br>
Caches IDs to avoid re-fetching.

If `fallback` is `true` (default), unresolved commands fall back to a plain code-style string like `/bot ping`. If `false`, it returns `null`.

Example:

```js
const commandRef = await utilsLib.fetchCommandRef("manage log-channel update", { guild: interaction.guild });
const msg = `I have no log channel set-up. Use ${commandRef} to set one.`;
await interaction.reply(msg);
//I have no log channel set-up. Use </manage log-channel update:123456789012345678> to set one.
```

## replaceCommandRefs

```js
await utilsLib.replaceCommandRefs(text <string>, guild <Guild>);
```

Replaces bracketed slash-command markers in text with clickable command references when possible.<br>
Supported syntax:

```md
[/bot ping]
[`/bot ping`]
[__`/bot ping`__]
```

Used by [/bot about](built_in_commands.md#bot-about) for both `about` lines and `aboutFields` values.

Example:

```js
const text = "Quick check - try [`/bot ping`]";
const parsed = await utilsLib.replaceCommandRefs(text, interaction.guild);
//Quick check - try </bot ping:123456789012345678>
```

# Access Utilities (accessUtils.js)

Utilities for managing role groups and permissions. These functions handle role and permission checks, making it easy to validate user and guild roles.

## refreshRoleMap

```js
utilsLib.refreshRoleMap(IDs <access.IDs>);
```

Used during load and when Access is reloaded. Maps Access `IDs` into role maps:

- Creates `userRoleMap`/`guildRoleMap` for permission checks
- Treats `ownerRole` and `homeRole` as super-user/home roles (see [labels.js](configs_and_database.md#labelsjs))
- Cached `aboutIDList` for [/bot about](built_in_commands.md#bot-about)

## isValidUserRole

```js
utilsLib.isValidUserRole(role <string>);
```

Check if the given string exists in `userRoleMap`.

## isValidGuildRole

```js
utilsLib.isValidGuildRole(role <string>);
```

Check if the given string exists in `guildRoleMap`.

## checkAccess

```js
utilsLib.checkAccess(userID <string>, role <string>);
```

Check if a user has the requested role.

## checkOwnerAccess

```js
utilsLib.checkOwnerAccess(userID <string>);
```

Extension of `utilsLib.checkAccess`, check if a user has the `ownerRole` role.

## getAboutIDList

```js
utilsLib.getAboutIDList();
```

Returns the cached array of user IDs marked with **`listInAbout: true`** in the access document (filled during `refreshRoleMap`).<br>
Used by [/bot about](built_in_commands.md#bot-about) for the Owner(s) field. IDs with type `"guild"`/`"other"` are ignored even if the flag is set.

## checkGuild

```js
utilsLib.checkGuild(guildID <string>, role <string>);
```

Check if a guild has the requested role.

## checkHomeGuild

```js
utilsLib.checkHomeGuild(guildID <string>);
```

Extension of `utilsLib.checkGuild`, check if a guild has the `homeRole` role.

## hasExtraInGuild

```js
utilsLib.hasExtraInGuild(guild <Guild>);
```

Check if the bot has the `extraRole` in the requested guild.

## guildHasRoleUsers

```js
await utilsLib.guildHasRoleUsers(guild <Guild>, role <string>);
```

Check if a guild has members with the requested role.

## guildHasOwners

```js
await utilsLib.guildHasOwners(guild <Guild>);
```

Extension of `utilsLib.guildHasRoleUsers`, check if a guild has the bot's owner(s).

## checkTestBotGuild

```js
utilsLib.checkTestBotGuild(guild <Guild>);
```

Check if the bot instance is marked as "test" **and** the guild has the `homeRole` role.

## fetchUser

```js
await utilsLib.fetchUser(userID <string>);
```

Fetches a Discord **`User`** by ID, or returns `null`. Counterpart to **`fetchMember`** when you only need the global user.

## fetchMember

```js
await utilsLib.fetchMember(userID <string>, { interaction <interaction|commandContext>, guild <Guild> });
```

Fetches a `GuildMember` or returns `null`.

## fetchMemberRoles

```js
await utilsLib.fetchMemberRoles(member <GuildMember>);
```

Returns a member's **`Role`** array, or `[]` if unavailable.

## fetchMemberRole

```js
await utilsLib.fetchMemberRole(member <GuildMember>, { name <string>, id <string> });
```

Looks up one role on a member by **`name`** or **`id`**. Returns a `Role` or `null`.

## fetchGuildRole

```js
await utilsLib.fetchGuildRole(guild <Guild>, { name <string>, id <string> });
```

Looks up a guild role by **`name`** or **`id`**. Returns a `Role` or `null`.

## fetchChannel

```js
await utilsLib.fetchChannel(channelID <string>);
```

Fetches a channel or returns `null`.

## fetchMessage

```js
await utilsLib.fetchMessage(messageID <string>, { channel <Channel>, channelID <string> });
```

Fetches a message (resolves `channel` from `channelID` if needed) or returns `null`. Used internally by `findMessage`.

## checkUserPerms

```js
utilsLib.checkUserPerms(member <GuildMember>, flagKey <string | PermissionsBitField.Flags | number | bigint>);
```

Returns **`true`** if the member has the given Discord permission. Accepts a `PermissionsBitField.Flags` **key string** (for example `"ManageMessages"`), a **Flags enum value**, or a raw bit.

```js
const hasManageMessages = utilsLib.checkUserPerms(interaction.member, "ManageMessages");
const hasAdministrator = utilsLib.checkUserPerms(interaction.member, "Administrator");
```

# File Utilities (fileUtils.js)

Utilities for handling files and directories, including reading folder contents, retrieving file names, and safely requiring files.

## getFolders

```js
utilsLib.getFolders(dirPath <directory path>);
```

Returns array of folder names in the requested directory.

## getFiles

```js
utilsLib.getFiles(dirPath <directory path>, extension <optional file extension> );
```

Returns array of file names in the requested directory. Default extension is **`.js`** when omitted.

## safeRequire

```js
utilsLib.safeRequire(filePath <file path>);
```

Safe require - checks the file exists first, returns `null` instead of throwing if it's missing.

```js
const data = utilsLib.safeRequire("config/data/filename.json");
if (!data) return; //file missing
```

# Message Utilities (messageUtils.js)

Functions for handling Discord messages, including replying to interactions, managing ephemeral toggles, and sending batch components or embeds.

## useV2

A quick way to apply the `MessageFlags.IsComponentsV2` flag for V2 components. Example usage:

```js
const textDisplay = utilsLib.makeTextDisplay("Example text");
await interaction.reply({ components: [textDisplay], ...utilsLib.useV2 });
```

## messageUrl

```js
utilsLib.messageUrl(guildID <string>, channelID <string>, messageID <string>);
```

Builds a Discord message URL from guild, channel, and message IDs (`https://discord.com/channels/...`).

## replyIfNotPlain

```js
await utilsLib.replyIfNotPlain(payload <string|object>, commandContext <commandContext>, { check <boolean>, toggle <boolean> });
```

Payload shape: `string` or `{ content <string>, embeds <[Embed]>, components <[Component]>, flags <MessageFlags>, attachments <[Attachment]>, files <[File]> }`

Sends a reply when the context is **not** a plain message command (`check: true` by default). Set `check: false` to reply anyway. Sends with ephemeral toggle when `toggle` is true.

Example usage:

```js
//reply to a slash interaction, react with an emoji for plain message commands
const check = state === "sleep"; //additional check
const toggle = state !== "sleep"; //add ephemeral toggle if bot isn't asleep
const replied = await utilsLib.replyIfNotPlain(msg, commandContext, { check, toggle });
if (!replied) interaction.message.react("👍");
```

```js
//ignore non-slash interactions while the bot is busy
if (busy) await utilsLib.replyIfNotPlain("I'm still working on a previous answer.", interaction);
```

> [!TIP]
> This function is useful in scenarios where the bot should avoid replying to plain message commands or should ensure that slash command interactions receive appropriate responses. Note that replies to plain messages are always non-ephemeral.

## batchSendComponents

```js
await utilsLib.batchSendComponents(componentArray <[container|textDisplay]>, commandContext <commandContext>, options <object>);
```

Options shape: `{ channel <Channel>, replyMsg <string>, skipReply <boolean>, toggle <boolean>, crop <boolean>, cropMsg <string> }`

Handles sending a lot of V2 components (`text displays` or `containers`) across Discord limits (max **10** per message, max **4000** characters of text-display content per message) and sends them. Shares the same **`options`** as **`batchSendEmbeds`** (see below).

| Option      | Purpose                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------- |
| `channel`   | Send overflow batches to another channel (default: interaction channel).                     |
| `replyMsg`  | Ephemeral ack when the first batch is public but more batches follow in-channel.             |
| `skipReply` | Skip the interaction reply - only `channel.send` the first batch.                            |
| `toggle`    | Reply via **`sendWithEphemeralToggle`** instead of a plain reply.                            |
| `crop`      | Send **only the first batch** in the reply, drop overflow (no follow-up messages).           |
| `cropMsg`   | When `crop` and content was truncated, prepended to the **last text display** in that batch. |

> [!TIP]
> Use **`crop: true`** on **ephemeral** replies when overflow cannot be sent as separate messages.<br>
> Pair with **`cropMsg`** so users know content was cut off.

Example usage:

```js
const components = [
  utilsLib.makeEmbedMimic({ title: "Title 1", desc: "Description 1", color: color.bot }),
  //...more components...
];

await utilsLib.batchSendComponents(components, interaction, { replyMsg: "Here are my components!", toggle: true });
```

## batchSendEmbeds

```js
await utilsLib.batchSendEmbeds(embedArray <[Embed]>, commandContext <commandContext>, options <object>);
```

Options shape: `{ channel <Channel>, replyMsg <string>, skipReply <boolean>, toggle <boolean>, crop <boolean>, cropMsg <string> }`

Handles sending a large amount of embeds across Discord limits (max **10** embeds per message, max **6000** characters of title + description + field values per message) and sends them.

**Options:** same as **`batchSendComponents`**.<br>
When **`crop`** truncates, **`cropMsg`** is prepended to the **last embed's footer** in that batch.

> [!TIP]
> Build long descriptions with **`makeSafeEmbeds`** first, then pass the result here.<br>
> Use **`crop`** for ephemeral replies that must stay a single message.

Example usage:

```js
const embeds = utilsLib.makeSafeEmbeds({ title: "Report", desc: longText, color: color.bot });
await utilsLib.batchSendEmbeds(embeds, interaction, { crop: true, cropMsg: "…and more.", toggle: true });
```

## findMessage

```js
await utilsLib.findMessage(messageID <string>, channel <Channel>, guild <optional Guild>);
```

High-level helper: uses **`fetchMessage`** internally and returns `{ message, author }`. If `guild` is provided, `author` is a `GuildMember`.

Example usage:

```js
const messageID = interaction.options.getString("message-id");
const found = await utilsLib.findMessage(messageID, interaction.channel, interaction.guild);
if (!found) return await interaction.reply(`Couldn't find message with ID "${messageID}".`);
const { message, author } = found;
```

## batchButtonRows

```js
utilsLib.batchButtonRows(buttons <[Button]>);
```

Splits a button array into action rows of up to **5** via `makeRow`.

## getMessageOwner

```js
await utilsLib.getMessageOwner(message <Message>);
```

Returns the user who should "own" a bot reply (slash command, or plain message reply). Used by `prepareExecution` with `userBound: true`.

## sendWithEphemeralToggle

```js
await utilsLib.sendWithEphemeralToggle(commandContext <command context instance>, payload <message payload>);
```

Attaches "`Keep Hidden`" and "`Make Public`" buttons to an ephemeral payload, allowing the user to choose to re-post the message as public after it's sent. Accepts a string or a full message payload.

```js
await utilsLib.sendWithEphemeralToggle(interaction, "Hello, world!");

const embed = utilsLib.makeEmbed({ title: "Example", desc: "Description", color: color.bot });
const button = utilsLib.makeButton("Dismiss", { customId: "dismiss.msg", style: "Secondary" });
const row = utilsLib.makeRow([button]);
await utilsLib.sendWithEphemeralToggle(interaction, { embeds: [embed], components: [row] });
```

> [!NOTE]
> More on the command's usage in [Built-in Commands and Components](built_in_commands.md#keep-hidden--make-public).

## stripEphemeralToggle

```js
utilsLib.stripEphemeralToggle(payload <message payload>);
```

Removes the `Keep Hidden`/`Make Public` buttons from a message payload, counterpart to `sendWithEphemeralToggle`.<br>
See the buttons' behaviour in [Keep Hidden & Make Public](built_in_commands.md#keep-hidden--make-public).

# Parse Utilities (parseUtils.js)

Utilities for parsing and manipulating data, including file paths, numbers, and autocomplete arrays.

## relativePathToAbs

```js
utilsLib.relativePathToAbs(relativePath <file path>, dirPath <optional __dirname>);
```

Converts relative paths into absolute paths. Example usage:

```js
//src/commands/serverLocked/test/v2examples.js
const filePath = utilsLib.relativePathToAbs("./config/info.json"); // -> src/config/info.json
const filePath = utilsLib.relativePathToAbs("../../../config/info.json", __dirname); // -> src/config/info.json
```

## getFileName

```js
utilsLib.getFileName(file <string>);
```

Safe way to extract the file name from a file path, useful for error logging.

Example usage:

```js
utilsLib.getFileName(__filename); // -> "parseUtils.js"
utilsLib.getFileName("parseUtils.js"); // -> "parseUtils.js"
```

## throwError

```js
utilsLib.throwError(file <file path>, msg <string>);
```

Format custom errors. Example usage:

```js
utilsLib.throwError(__filename, "Buttons needs to have either a customId or a link.");
//Output: "interactiveUtils.js: Buttons needs to have either a customId or a link."
```

## warn

```js
utilsLib.warn(func <string>, msg <string>);
```

Format custom warnings and color it for console. Example usage:

```js
utilsLib.warn("makeSection", "Didn't receive an accessory.");
//Output: "makeSection: Didn't receive an accessory."
```

## chopNumber

```js
utilsLib.chopNumber(number <number>, digits <integer>, fractionOnly <optional boolean>);
```

Chop number without rounding it, `fractionOnly` returns the fraction part in absolute form.

Example usage:

```js
utilsLib.chopNumber(12.3456, 2); // 12.34
utilsLib.chopNumber(12.3456, 2, true); // 0.34
utilsLib.chopNumber(-12.3456, 2); // -12.34
utilsLib.chopNumber(-12.3456, 2, true); // 0.34
```

## getCmdCategories

```js
await utilsLib.getCmdCategories(guild <Guild>);
```

Filters the `info.commandCategories` using the server-locked checks in `commandsMap` to parse what categories are registered in the requested server.

## filterOptions

```js
utilsLib.filterOptions(options <[{ name <string>, value <string> }]>, focusedValue <string>, { max <optional number> });
```

Filters autocomplete choices whose `name` or `value` **includes** `focusedValue`. Caps results at **`max`** (default **25**, Discord's autocomplete limit).<br>
Returns a single `"No matches"` choice when nothing matches.

Example in a command `autocomplete` handler:

```js
async autocomplete(interaction) {
  const focusedValue = interaction.options.getFocused()?.toLowerCase() ?? "";

  //[Autocomplete choices]
  const categories = await utilsLib.getCmdCategories(interaction.guild);
  const availableChoices = [{ name: "All categories", value: "all" }, ...categories];
  //availableChoices = [{ name, value }, ...]

  //[Filter as user types]
  const suggestions = utilsLib.filterOptions(availableChoices, focusedValue); //optional { max }
  await interaction.respond(suggestions);
}
```

## getSchemaInfo

```js
utilsLib.getSchemaInfo(input <string>);
```

Lookups schema name input in **`info.schemaNames`** (`{ name, value }` entries).<br>
The lookup prefers an exact **`value`** (case-insensitive), otherwise the first **`name`** that includes the input.<br>
Returns the matching entry, or `{ error: "Couldn't find the schema …" }` if none match.

Used by [`/manage database reload`](built_in_commands.md#manage-database-reload).

> [!TIP]
> For other autocomplete lists, add a sibling helper in [`parseUtils.js`](../src/functions/utils/parseUtils.js) that reuses the same lookup:
>
> ```js
> utilsLib.getLanguageInfo = (input) => {
>   const languages = require("../../config/data/languages.json"); //[{ name, value }, ...]
>   const entry = getDBInfo(input, languages);
>   if (!entry) return { error: `Couldn't find the language \`${input}\`.` };
>   return entry;
> };
> ```

# Text Utilities (textUtils.js)

Functions for manipulating and formatting text, including capitalization, pluralization, and creating colored or formatted messages.

## capitalize

```js
utilsLib.capitalize(text <string|[string]>);
```

Capitalizes strings based on their format. Also maps over **arrays** of strings. Example usage:

```js
utilsLib.capitalize("test string"); // -> "Test string"
utilsLib.capitalize("test-string"); // -> "TestString"
utilsLib.capitalize(["test", "string"]); // -> ["Test", "String"]
```

See [function comments](../src/functions/utils/textUtils.js) for all use cases.

## uncapitalize

```js
utilsLib.uncapitalize(text <string>);
```

Lowercases the first character only. Example usage:

```js
utilsLib.uncapitalize("Profile"); // -> "profile"
utilsLib.uncapitalize("InternalLog"); // -> "internalLog"
```

## endPlural

```js
utilsLib.endPlural(text <string>, amount <number>);
```

Determines if the string should be plural based on the amount.

For example:

```js
const minuteLabel = utilsLib.endPlural("minute", minutes);
console.log(`${minutes} ${minuteLabel}`);
//minutes = 1 -> Output: 1 minute
//minutes = 2 -> Output: 2 minutes
```

## getInitials

```js
utilsLib.getInitials(text <string>);
```

Get the initials from a string. Example usage:

```js
utilsLib.getInitials("string"); // -> "S"
utilsLib.getInitials("test string"); // -> "TS"
```

See [function comments](../src/functions/utils/textUtils.js) for all use cases.

> [!TIP]
> Can be used to dynamically create tags, for example the command categories in the registration logs are created using this function.

## colorMsg

```js
utilsLib.colorMsg(msg <string>, color <chalk color>);
```

Color a string for console printing using `chalk`.

## colorDiscMsg

```js
utilsLib.colorDiscMsg(msg <string>, color <chalk color>);
```

Color a string for Discord code blocks.

## dualColorMsg

```js
utilsLib.dualColorMsg(msg <string>, color <chalk color>);
```

Creates a colored console string and Discord string.

> [!TIP]
> You can see how to use it together with the logging system in [Logging and Error Handling](logging_and_error_handling.md#logs).

## codeBlock

```js
utilsLib.codeBlock(msg <string>, code <optional coding language>);
```

Puts the input message in a code block, if `code` is provided adds the language to the message.

For example:

````js
utilsLib.codeBlock("Text", "python"); // -> ```python\nText\n```
````

## ansiBlock

```js
utilsLib.ansiBlock(msg <string>);
```

Puts the input message in an ansi code block (needed for colored text).

For example:

````js
const text = utilsLib.colorDiscMsg("Text", "blue");
utilsLib.ansiBlock(text); // -> ```ansi\n\u001b[2;34mText\u001b[0m\n```
````

## normalizeNewLines

```js
utilsLib.normalizeNewLines(text <string>);
```

Turns literal `\n` in strings into newlines, normalizes `\r` and trailing spaces before newlines. Useful for multiline slash input:

```js
const text = utilsLib.normalizeNewLines(interaction.options.getString("text"));
```

## emptyChar

```js
utilsLib.emptyChar; // "\u200b" (zero-width space)
```

Zero-width space character - handy when Discord needs 'empty' text.

# Time Utilities (timeUtils.js)

Utilities for time formatting and calculations, including converting between human-readable time and milliseconds, calculating time differences, and generating Discord timestamps.

## timeToMilliseconds

```js
utilsLib.timeToMilliseconds(time <number>, units <string>);
```

Convert human time to milliseconds.<br>
Accepted **`units`**: `"seconds"`, `"minutes"`, `"hours"`, `"days"`, `"weeks"` (case-insensitive). Throws on an invalid unit.

Example usage:

```js
const ms = utilsLib.timeToMilliseconds(10, "minutes");
console.log(ms); //600000
```

## millisecondsToTime

```js
utilsLib.millisecondsToTime(ms <number>, units <optional string>, chop <optional number>);
```

Convert milliseconds to human time. Optional **`chop`** sets decimal places.

Example usage with units specified:

```js
const ms = 5400000;
const units = "minutes";
const time = utilsLib.millisecondsToTime(ms, units);
console.log(`${time} ${units}`); //90 minutes
```

Example with units not specified:

```js
const ms = 5400000;
const { time, units } = utilsLib.millisecondsToTime(ms);
console.log(`${time} ${units}`); //1.5 hours
```

## timeDiff

```js
utilsLib.timeDiff(start <Date>, end <optional Date>);
```

This function is useful for calculating execution time, idle time, response time, and so on. Returns a **string**: `"…ms"` when under 1 second, otherwise `"…s"` (seconds are chopped for readability). `end` defaults to now.

```js
const start = new Date();
//...work...
console.log(utilsLib.timeDiff(start)); //e.g. "12.34ms" or "1.5s"
```

> [!TIP]
> Useful for execution time, idle time, response time, and load logs.

## unixFormat

```js
utilsLib.unixFormat(format <string>, { date <Date>, timestamp <int> });
```

Formats a `Date` or Unix `timestamp` into Discord's unix time syntax, which adjusts to each user's timezone and language preferences. Named aliases and single-letter Discord style tokens are both accepted.

Example usage:

```js
const date = new Date();
utilsLib.unixFormat("time", { date }); // -> <t:1760274684:t> -> 16:11
utilsLib.unixFormat("date", { date }); // -> <t:1760274684:d> -> 12/10/2025
utilsLib.unixFormat("relative", { date }); // -> <t:1760274684:R> -> 1 seconds ago
utilsLib.unixFormat("dynamic", { date }); //time only if today, otherwise time + date
```

| Format     | Alias       | Raw Output                            | Possible Discord Appearance     |
| ---------- | ----------- | ------------------------------------- | ------------------------------- |
| `t`        | `time`      | `<t:…:t>`                             | `16:11`                         |
| `T`        |             | `<t:…:T>`                             | `16:11:00`                      |
| `d`        | `date`      | `<t:…:d>`                             | `12/10/2025`                    |
| `D`        |             | `<t:…:D>`                             | `12 October 2025`               |
| `f`        |             | `<t:…:f>`                             | `12 October 2025 16:11`         |
| `F`        |             | `<t:…:F>`                             | `Sunday, 12 October 2025 16:11` |
| `s`        |             | `<t:…:s>`                             | `12/10/2025 16:11`              |
| `S`        |             | `<t:…:S>`                             | `12/10/2025 16:11:00`           |
| `R`        | `relative`  | `<t:…:R>`                             | `1 second ago`                  |
| `full`     |             | `<t:…:t>, <t:…:d>`                    | `16:11, 12/10/2025`             |
| `describe` |             | time (+ date if not today) + relative | `16:11.\n(1 second ago)`        |
| `dynamic`  | _(default)_ | time, or time + date if not today     | `16:11` or `16:11, 12/10/2025`  |

> [!NOTE]
> Discord timestamps use a special syntax (`<t:...>`) to display time dynamically, adjusting to each user's timezone and language preferences.

## logTime

See explanation and usage in [Logging and Error Handling](logging_and_error_handling.md#logtime).

# Validator Utilities (validatorUtils.js)

Functions for validating data and states, including length checks, URLs, roles, and bot-specific conditions.

## isTestBot

```js
utilsLib.isTestBot();
```

Check if the bot instance is marked as "test".

## isBotAsleep

```js
utilsLib.isBotAsleep();
```

Returns **`true`** when `info.appState === "sleep"`. Autocomplete and similar guards use this - see [Interaction Handling](interaction_handling.md#1-check-for-autocomplete-interaction).

## isBotMaintenance

```js
utilsLib.isBotMaintenance();
```

Returns **`true`** when `info.appState` is **`"maintenance"` or `"sleep"`** (stricter than `isBotAsleep`). Mention reactions use this - see [Interaction Handling - Message Create](interaction_handling.md#message-create).

## isComponentsV2

```js
utilsLib.isComponentsV2(payload <message payload>);
```

Check if message payload has the flag `MessageFlags.IsComponentsV2` attached to it.

## checkValidDescLength

```js
utilsLib.checkValidDescLength(value <string>);
```

Returns whether `value.length` is under **`MAX_LEN_DESC`** (4000, from `constraints.json`).

## checkValidContentLength

```js
utilsLib.checkValidContentLength(value <string>);
```

Returns whether `value.length` is under **`MAX_LEN_EMBED_CONTENT`** (6000).

## checkValidUrl

```js
utilsLib.checkValidUrl(string <string>);
```

Check if a string is a valid URL.

## checkValidRole

```js
utilsLib.checkValidRole(guild <Guild>, { role <Role>, roleID <string> });
```

Returns **`true`** when the role sits **below** the bot's highest role (so the bot can add/remove/edit it). Pass either a `Role` object or a `roleID`.

```js
if (member.roles.cache.has(roleID)) {
  return await interaction.reply(`You already have the role <@&${roleID}>`);
}
if (!utilsLib.checkValidRole(interaction.guild, { roleID })) {
  return await interaction.reply(`Can't add role <@&${roleID}> because it's higher than my main role.`);
}
await member.roles.add(roleID);
```

---

[<- Back to Main Page](../)
