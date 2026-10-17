# Logging and Error Handling

The bot includes logging and error handling systems that allow you to send information as messages to a designated Discord channel.

<details>
  <summary><h3>Content</h3></summary>
  
- [Log Channel](#log-channel)
  - [Bot Command](#bot-command)
  - [Directly in the Database](#directly-in-the-database)
- [Logs](#logs)
- [Loading Logs (logTime)](#loading-logs-logtime)
  - [Examples](#examples)
    - [Example 1: Immediate Execution](#example-1-immediate-execution)
    - [Example 2: Awaiting Another Handler](#example-2-awaiting-another-handler)
    - [Example 3: Timestamp With No Execution Time](#example-3-timestamp-with-no-execution-time)
  - [How to Read These Logs](#how-to-read-these-logs)
- [Error Handling](#error-handling)
  - [Regular try/catch.](#regular-trycatch)
  - [Execute and Autocomplete Function Wrapping](#execute-and-autocomplete-function-wrapping)
  - [Command Logic Wrapping](#command-logic-wrapping)
  - [Error Event Listeners](#error-event-listeners)
  - [Command Context Error Handler](#command-context-error-handler)
  - [Global Error Handler](#global-error-handler)

</details>
<hr>

# Log Channel

To receive logs and error messages, you need to set a log channel using one of the following methods:

## Bot Command

- **Slash command:** `/manage log-channel update` with the desired channel.
- **Plain message command:** `manage.log-channel.update(#channel)`.

## Directly in the Database

Update the bot's `Profile` document to have the desired channel:

```json
"logChannel": "<Discord channel ID>"
```

> [!NOTE]
> More on the `profile` schema in [Configs and Database](configs_and_database.md#profile-schema-profilejs).

# Logs

The bot has a built-in logs function in [`log.js`](../src/functions/runtime/core/log.js):

```js
await runtimeLib.handleLog({ consoleMsg <string>, discordMsg <string> });
```

While:

- **consoleMsg**: Printed to the console, used as fallback if `discordMsg` is omitted.
- **discordMsg**: Sent to the log channel inside **`ansiBlock(discordMsg || consoleMsg)`**. Errors use **`codeBlock`** in `handleError` instead.

> [!TIP]
> Logs are useful for notifying you about events or information that are not necessarily errors.

For ease of use, you can use one of the following functions to color text for logs:

```js
//create both a consoleMsg and discordMsg
const { consoleMsg, discordMsg } = utilsLib.dualColorMsg(msg, "<Valid chalk color>");

//console only
const consoleMsg = utilsLib.colorMsg(msg, "<Valid chalk color>");

//Discord ansi coloring only
const discordMsg = utilsLib.colorDiscMsg(msg, "<Valid chalk color>");
```

> [!NOTE]
> For the list of supported colors see `chalk`'s [documentation](https://www.npmjs.com/package/chalk#colors).

Usage example:

```js
//disconnected.js
const msg = `Database disconnected.`;
await runtimeLib.handleLog(utilsLib.dualColorMsg(msg, "red"));

//exit.js
const msg = `${client.user.tag} has shut down.`;
console.log(utilsLib.colorMsg(msg, "red"));
```

# Loading Logs (logTime)

`utilsLib.logTime` logs processes during the bot's loading phase so you can spot bottlenecks and track handler times. It only works while `context.load` exists - after `clientReady` deletes that object, further `logTime` calls do nothing. When configured, the load table is sent to the log channel as an ANSI code block.

```js
utilsLib.logTime(name <string>, type <string>, start <optional Date>, actual <optional Date>);
```

- **name:** A short, descriptive name for the process being logged.
- **type:** The type of process (for example "Handler", "Ready", "Online"). The **first character** becomes the row prefix (`Handler` -> `H]`, `Online` -> `O]`, `Connect` -> `C]`).
- **start** (Optional): The time when the process began execution. If no start is given, logs the current time as a simple timestamp.
- **actual** (Optional): The time when the process actually started, if it was waiting for another process to complete.

## Examples

### Example 1: Immediate Execution

```js
load.handleComponents = async () => {
  const start = new Date();

  //handler logic...

  utilsLib.logTime("Comps", "Handler", start);
};
```

Gets added to the logs as:

```bash
0======================================0
|T]_Name___|_Ready/Done__|_Exec_/Idle__|
|==========|=============|=============|
|H]_Comps__|_376ms/379ms_|_3ms_________|
0======================================0
```

### Example 2: Awaiting Another Handler

```js
load.handleCommands = async () => {
  const start = new Date();
  await load.accessReady;
  const actual = new Date();

  //handler logic...

  utilsLib.logTime("Comms", "Handler", start, actual);
};
```

Gets added to the logs as:

```bash
0======================================0
|T]_Name___|_Ready/Done__|_Exec_/Idle__|
|==========|=============|=============|
|H]_Comms__|_364ms/1.71s_|_25ms_/1.32s_|
0======================================0
```

### Example 3: Timestamp With No Execution Time

```js
utilsLib.logTime("App", "Online");
```

Gets added to the logs as:

```bash
0======================================0
|T]_Name___|_Ready/Done__|_Exec_/Idle__|
|==========|=============|=============|
|O]_App____|_______5.34s_|_____________|
0======================================0
```

> [!NOTE]
> Timings in the tables below are **illustrative**, your output will differ.

Together, all the logs look like this:

```bash
0======================================0
|_____________Load_Times_______________|
|======================================|
|T]_Name___|_Ready/Done__|_Exec_/Idle__|
|==========|=============|=============|
|P]_App____|_______363ms_|_____________|
|H]_Events_|_364ms/375ms_|_11ms________|
|H]_Comps__|_376ms/379ms_|_3ms_________|
|L]_App____|_______380ms_|_____________|
|C]_DB_____|_363ms/1.44s_|_1.08s_______|
|H]_Access_|_364ms/1.68s_|_243ms/1.08s_|
|H]_Comms__|_364ms/1.71s_|_25ms_/1.32s_|
|R]_App____|_______3.72s_|_____________|
|H]_DB_____|_3.72s/3.78s_|_60ms_/0ms___|
|R]_Comms__|_3.78s/5.28s_|_1.49s/0ms___|
|O]_App____|_______5.34s_|_____________|
0======================================0
```

## How to Read These Logs

Each row represents a process, showing its start time, end time, execution time, and idle time (if applicable).

Translation of a few rows for example:

- **Row 3:** Components handler - started at `376ms`, finished at `379ms`, total execution time: `3ms`.
- **Row 6:** Database connection - started at `363ms`, finished at `1.44s`, total execution time: `1.08s`.
- **Row 8:** Commands handler - ready to start `364ms`, finished at `1.71s`, total execution time: `25ms`, was idle for: `1.32s`.
- **Row 11:** App went online at `5.34s`.

> [!NOTE]
> The app also logs time via `console.time("Load time")` and `console.timeEnd("Load time")`, which include additional actions after the bot is online so they display a slightly longer load time.

# Error Handling

The bot includes several built-in error handling mechanisms to ensure that users receive friendly error messages while the bot owner receives detailed error logs in the `log channel`.

Use a normal try/catch, or one of these wrappers:

```js
runtimeLib.wrapWithCatch(fn <function>, { errorMsg <string>, fileName <__filename path> });
```

```js
runtimeLib.plainWrapWithCatch(fn <function>, { fileName <__filename path> });
```

## Execute and Autocomplete Function Wrapping

Command and component `execute` functions get wrapped with the `runtimeLib.wrapWithCatch` try/catch wrapper while being processed by `handleCommands.js` or `handleComponents.js`.<br>
Similarly, command `autocomplete` functions get wrapped in `runtimeLib.plainWrapWithCatch`.

> [!IMPORTANT]
> In other words, manual try/catch inside `execute` and `autocomplete` is unnecessary unless you want to handle specific errors yourself.

> [!NOTE]
> The `runtimeLib.wrapWithCatch` wrapper uses the <ins>command context</ins> instance's error handler, while `runtimeLib.plainWrapWithCatch` relies on the <ins>global error handler</ins>, allowing it to work even in scopes without a command context instance.

## Command Logic Wrapping

Command logic in `commandsLib` (`src/functions/commands/`) can be wrapped in a try/catch wrapper like so:

```js
module.exports = ({ client, utilsLib, commandsLib, runtimeLib: { wrapWithCatch }, info: { color }, info }) => {
  //[/commandName]
  commandsLib.commandName = wrapWithCatch(
    async function commandName(interaction) {
      //command logic...
    },
    { errorMsg: "Custom user friendly error.", fileName: __filename },
  );
};
```

Ensure that `commandsLib.commandName` matches the function's name:

- commandsLib.**commandName**: Used to find the command's logic during runtime.
- Function's actual name: Used in the wrapper to name the function that threw the error.

> [!NOTE]
> `wrapWithCatch` passes the context instance as the first argument (often named `interaction` - see [Adding New Files](adding_new_files.md#bonus-command-logic-inside-command-declaration)). Wrappers live in runtimeLib's [`error.js`](../src/functions/runtime/core/error.js).

## Error Event Listeners

Built-in listeners live under `src/events/`:

- **Client** - Discord client errors (`client/error.js`). `interactionCreate` also has an outer try/catch
- **Database** - Mongoose connection logs/errors (`database/error.js`, `connecting.js`, `disconnected.js`)
- **Process** - `uncaughtException`, `unhandledRejection`. `SIGINT` / `SIGHUP` call **`closeMongoose()`** from [`shutdown.js`](../src/functions/runtime/core/shutdown.js)

Command registration failures in `registerCommands.js` go through **`handleError`**.

> [!NOTE]
> Command and component `execute`/`autocomplete` are wrapped automatically (see above). Everywhere else, use `wrapWithCatch`, `plainWrapWithCatch`, or your own try/catch.

## Command Context Error Handler

The [command context](command_context.md) class instances have a built in error handler located in [`ContextBase.js`](../src/commandContext/ContextBase.js):

```js
await handleError({ message <string>, error <error>, location <string/object> });
```

- **message**: User friendly message.
- **error**: Full error instance.
- **location**: Either a file name, or an object containing the file name and function name `{ fileName, fnName }`.

This function responds to the user and, if an error is provided, calls the global error handler.

Usage examples:

```js
//only send a user friendly error, no logs
await commandContext.handleError({ message: msg });

//catching error
try {
  //code that might throw
} catch (error) {
  await commandContext.handleError({ error, location: __filename });
}

//full location
await commandContext.handleError({ message: msg, error, location: { fileName: __filename, fnName: "functionName" } });
```

## Global Error Handler

The global error handler can be accessed from any file with access to the `context` object, unlike the `commandContext` handler, which is only available while processing an interaction.<br>
This handler, located in [`error.js`](../src/functions/runtime/core/error.js) gets called like this:

```js
await runtimeLib.handleError(error <error>, location <string/object>, { crash <boolean>, unhandled <boolean>, guild <Guild>, user <User> });
```

- **error**: Full error instance.
- **location**: Either a file name, or an object containing the file name and function name `{ fileName, fnName }`.
- **crash**: Is the bot going offline after this log?
- **unhandled**: Was the error caught by `uncaughtException.js` / `unhandledRejection.js`?
- **guild**: The guild of the interaction that threw (only relevant if the error came from an interaction).
- **user**: The user of the interaction that threw (only relevant if the error came from an interaction).

Usage examples:

```js
//non-interaction error catch
try {
  //code that might throw
} catch (error) {
  await runtimeLib.handleError(error, __filename);
}

//error thrown by an interaction
try {
  //code that might throw
} catch (error) {
  await runtimeLib.handleError(error, __filename, { guild: interaction.guild, user: interaction.user });
}

//uncaughtException.js - closes mongoose, logs with crash: true, exits
//unhandledRejection.js - handleError(reason, …, { unhandled: true }) only (no closeMongoose / exit)
```

---

[<- Back to Main Page](../)
