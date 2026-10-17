# Bot Loading Process & Context

On startup the bot loads files dynamically and builds a shared context object so handlers and utilities can reach the same client, libs, and config without repeating imports.

<details>
  <summary><h3>Content</h3></summary>
  
- [Bot Loading Process](#bot-loading-process)
  - [1. Initialize the Client](#1-initialize-the-client)
  - [2. Prepare Files and Context](#2-prepare-files-and-context)
  - [3. Connect to the Database](#3-connect-to-the-database)
  - [4. Run Loading Handlers](#4-run-loading-handlers)
    - [Explanation of the Logs](#explanation-of-the-logs)
  - [5. Log In the Client](#5-log-in-the-client)
  - [6. Run "Ready" Handlers](#6-run-ready-handlers)
    - [Explanation of the Logs](#explanation-of-the-logs-1)
  - [7. Finalizing](#7-finalizing)
- [Context Structure](#context-structure)
  - [appLoaded](#apploaded)
  - [client](#client)
  - [utilsLib](#utilslib)
  - [commandsLib](#commandslib)
  - [runtimeLib](#runtimelib)
  - [info](#info)
  - [commandsMap](#commandsmap)
  - [load](#load)

</details>
<hr>

# Bot Loading Process

Initialization steps:

## 1. Initialize the Client

`index.js` defines `clientOptions` (intents and partials), creates a Discord client from them, parses the `appFlags` and runs the bootstrapper.

## 2. Prepare Files and Context

`app.js` prepares files and initializes the app's context, which is explained in detail in the [Context Structure](#context-structure) section.

## 3. Connect to the Database

`app.js` connects to the database.

## 4. Run Loading Handlers

`app.js` starts the loading handlers (each returns a promise on `context.load`). Handlers load commands, components, events, and the access document. `bootstrap()` returns once handlers have been started - they may still finish around the same time as the gateway login in step 5.

<img align="right" style="width:400px; height:auto;" src="https://github.com/user-attachments/assets/49d5baa5-1720-4a6c-a6b8-7d1370f5654e" />

### Explanation of the Logs

> [!NOTE]
> Counts below are **illustrative** snapshots from the template. Your tables will differ as you add or remove commands, events, and components.

**Events Table:**

- Attached 4 (Discord) Client events.
- Attached 4 (Mongoose) Database events.
- Attached 6 Process events.

**Components Table:**

- Processed 3 buttons.
- Processed 0 select menus.

**Commands Table:**

- Processed 5 total top-level commands:
  - 3 `regular` subcommands.
  - 10 `Home Guild` subcommands.
  - 13 `Test` subcommands.
- Plus 3 `Context` commands.

> [!NOTE]
> Sub command counts are total of all slash commands that can be used in Discord.<br>
> Top level commands with no sub commands count as 1 sub command.

## 5. Log In the Client

`index.js` logs the client into Discord.

## 6. Run "Ready" Handlers

The [`clientReady.js`](../src/events/client/clientReady.js) listener does the following once the gateway is ready:

1. Awaits the handlers from the 4th step (using `load.handlersReady`, defined in `app.js`).
2. Runs **`runtimeLib.loadDatabase()`** - each entry in **`schemaLoaders`** goes through **`runWithCatch`**. **Profile** loads here, **Access** was already loaded in step 4 but the database table **reports** that result now.
3. Registers slash and context menu commands (`runtimeLib.registerCommands`).
4. Calls `runtimeLib.updateLoadTime()` to log the end time of the loading process.
5. May post load logs to the `Log Channel` if one is set in **Profile**.
6. Deletes the temporary `context.load` object, then sets `appLoaded` to `true`.

How to add or change schema loaders: [Adding New Files - Loading Documents During Load](adding_new_files.md#loading-documents-during-load).

<img align="right" style="width:400px; height:auto;" src="https://github.com/user-attachments/assets/70988d68-5940-4fe8-9396-3233e1772e9f" />

### Explanation of the Logs

**Database Table:**

- Reports **Access** load result (document loaded in step 4) and loads the **Profile** document.
- Encountered 0 errors.

**Registered Commands Table:**

- Commands loaded in "Testing Server":
  - `Regular` commands.
  - `Home Guild` commands.
  - `Owner` commands.
  - `Test` commands.
- Commands loaded in "Other Server":
  - `Regular` commands.
  - `Owner` commands.
- Loaded Global commands.
- `Extra Role` commands didn't load in either.

> [!NOTE]
> The registered commands table headers correspond to the names of the server-locked command folders in the project:
>
> - `extraRole/` -> `ER`
> - `homeGuild/` -> `HG`
> - `owner/` -> `O`
>
> Regular (non-server-locked) commands are marked as `R`, though they do not correspond to a specific folder.
>
> The **`test/`** folder is omitted from these column headers, test command loads are reported separately (for example `Test Commands • Loaded in …`).
>
> Note that the logs will state that commands of a category loaded even if there are no commands in the folder. To fully remove a category, delete the folder and remove its check from the `config.js` file.

## 7. Finalizing

`clientReady.js` logs loading times and command registration results, then sets `appLoaded` to `true`.

# Context Structure

The context object is central to the bot's architecture. It groups the client, libs (`utilsLib`, `commandsLib`, `runtimeLib`), `info`, and related maps so most files can use them without repetitive imports.<br>
It is created during load, passed into handlers and modules, and you can add extra references when you need them.

Here are examples of how the context object can be used in files:

```js
module.exports = ({ client, utilsLib, commandsLib, runtimeLib: { wrapWithCatch }, runtimeLib, info: { color }, info }) => {
  //[/example command]
  commandsLib.exampleCommand = wrapWithCatch(
    async function exampleCommand(interaction) {
      const desc = `My log channel is <#${info.logChannel}>.`;

      //[Reply]
      const embed = utilsLib.makeEmbed({ title: "Example", desc, color: color.bot });
      await interaction.reply({ embeds: [embed] });
    },
    { errorMsg: "Couldn't run example command.", fileName: __filename },
  );
};
```

```js
//[Example event file]
module.exports = {
  name: "exampleEvent",
  async execute(arg, context) {
    if (!arg) return;
    const { client, utilsLib, runtimeLib } = context;
    try {
      const channelID = await utilsLib.exampleFunction(context);
      const channel = client.channels.cache.get(channelID);
      await utilsLib.anotherExample(arg, channel);
    } catch (error) {
      await runtimeLib.handleError(error, __filename);
    }
  },
};
```

---

The following are the references that are grouped into the context:

## appLoaded

A boolean that indicates whether the bot has completed its initialization process.

> [!TIP]
> Prevents the bot from responding to interactions and messages until it is fully initialized.

## client

The bot's Discord.js client. During loading, handlers also populate **`client.commands`**, **`client.buttons`**, and **`client.selectMenus`** collections used by events and command context.

> [!TIP]
> Access to the bot's client without the need for imports.

## utilsLib

References all utility functions in `src/functions/utils/` (including subfolders like **`builders/`** and **`commandUtils.js`** for plain-message parsing). Includes functions for text manipulation, message handling, and more.

> [!TIP]
> Provides direct access to utility functions.<br>
> For example, you can access the `capitalize` function using `utilsLib.capitalize`.

## commandsLib

Contains references to all command logic in `src/functions/commands/`.

> [!TIP]
> Provides access to command implementations, which are automatically parsed by the [commands context](command_context.md) class.<br>
> For example, the class locates the implementation for `/bot ping` at `commandsLib.botPing`.

## runtimeLib

Contains references to all runtime functions in `src/functions/runtime/`. Includes error handling, **`loadDatabase`**, **`loadAccess`**, command registration, and more.

> [!TIP]
> Provides direct access to runtime functions.<br>
> For example, you can access the `handleError` function at `runtimeLib.handleError`.

## info

Stores additional data required for the bot's operation, including: `appFlags`, command descriptions, IDs, `appLabel`, `extraRole` name, `logChannel` ID, **`schemaNames`** (Mongoose model names for `/manage database` autocomplete), etc.<br>
It also includes the static values from [`info.json`](../src/config/info.json) - `version`, `reactToMentions`, `emojiReactions`, `color`, `deny`, `errors`, `about`, and `aboutFields` - loaded once at startup and frozen so they stay read-only.

> [!TIP]
> Access pre-parsed data globally instead of fetching and parsing it repeatedly.<br>
> For example:
>
> - Check if the `--silent` flag was used: `info.appFlags.silent`.
> - Get descriptions of all registered commands: `info.commandDescs`.
> - Access the bot's label, "extra" role, or log channel: `info.appLabel`, `info.extraRole`, `info.logChannel`.
> - Use embed colors or user-facing messages: `info.color.bot`, `info.deny.default`, `info.errors.commandFailure`.

## commandsMap

Stores categorized commands and the checks required for server-locked folders to register in a guild.

> [!TIP]
> Used during command registration to determine which commands are loaded for specific servers.<br>
> For example, `/bot commands` (in [bot.js](../src/commands/information/bot.js)) uses the checks to display the command categories loaded in the current server.

## load

A temporary object that stores loading logs, handlers, and other data.

> [!TIP]
> Centralizes loading data and allows you to await specific initialization steps.<br>
> For example:
>
> - Wait for database connection: `await load.dbReady`.
> - Wait for access document: `await load.accessReady` (runs `runtimeLib.loadAccess` from `app.js`).
> - Wait for a single handler, for example commands: `await load.commandsReady`.
> - Wait for components or events: `await load.componentsReady`, `await load.eventsReady`.
> - Wait for **all** loading handlers to finish: `await load.handlersReady`.
> - To add new loading logs, use `load.addLogs(discordMsg)`.

> [!IMPORTANT]
> The `load` object is deleted once the bot is fully online.

---

[<- Back to Main Page](../)
