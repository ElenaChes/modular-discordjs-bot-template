# Adding New Files and Features

This project includes template files in the `templates/` directory, which can be used as examples when adding new files or features.

<details>
  <summary><h3>Content</h3></summary>
  
- [New Slash Command](#new-slash-command)
  - [1. Command Declaration](#1-command-declaration)
  - [2. Config](#2-config)
  - [3. Command Logic (commandsLib)](#3-command-logic-commandslib)
  - [Bonus: Command Logic inside Command Declaration](#bonus-command-logic-inside-command-declaration)
- [New Context Menu Command](#new-context-menu-command)
  - [1. Command Declaration](#1-command-declaration-1)
  - [2. Config](#2-config-1)
  - [3. Command Logic (commandsLib)](#3-command-logic-commandslib-1)
  - [4. Set Command Logic Function Name](#4-set-command-logic-function-name)
- [New Component (Button/Select Menu)](#new-component-buttonselect-menu)
  - [1. Component Declaration](#1-component-declaration)
  - [2. Fine-tune Permissions](#2-fine-tune-permissions)
  - [3. Component Logic](#3-component-logic)
- [New Runtime Function](#new-runtime-function)
- [New Utility Function](#new-utility-function)
- [New Schema](#new-schema)
  - [Recommendation](#recommendation)
  - [Loading Documents During Load](#loading-documents-during-load)
- [New Event Listener](#new-event-listener)
  - [Adding a New Emitter](#adding-a-new-emitter)

</details>
<hr>

# New Slash Command

## 1. Command Declaration

Create a new declaration file in `src/commands/`, placing it in the desired folder (which will be used as the command's category). You can also create a new folder if needed.

At the top of the file make sure to set the `hidden` and `access` variables:

```js
//[Variables]
const hidden = true; //ephemeral replies?
const access = ""; //"admin"/"owner"/other custom roles
```

> [!TIP]
> Relevant templates: [`command_basic_1lvl.js`](../templates/commands/command_basic_1lvl.js) for top-level-only commands, plus [`command_basic_2lvl.js`](../templates/commands/command_basic_2lvl.js) and [`command_basic_3lvl.js`](../templates/commands/command_basic_3lvl.js) for nested subcommands.

> [!NOTE]
> The `autocomplete` handler in those templates is **optional**. Delete it if unused. It is only required when an option uses `.setAutocomplete(true)` - the loader enforces that pairing.

## 2. Config

**Server locked**<br>
If you added a new folder in a server-locked folder, ensure that you add a check for the command in the folder's `config.js` file.

> [!NOTE]
> More on `config.js` in [Configs and Database](configs_and_database.md#server-locked-commands-configjs). New subfolders need checks as **`module.exports = (utilsLib) => ({ folderName: async (guild) => … })`**. The **`test/`** folder is special-cased via `labels.js`.

**Global commands**<br>
If you want the commands to be registered globally, make sure to add its name in `src/config/labels.js`.

> [!NOTE]
> More on `labels.js` in [Configs and Database](configs_and_database.md#labelsjs).

## 3. Command Logic (commandsLib)

Add the command implementations in `src/functions/commands/` - in a new file in an existing folder or a new one. Ensure that the functions are named according to the commands they belong to.<br>
For example:

- `/bot ping` -> `botPing`
- `/manage log-channel check` -> `manageLogChannelCheck`

> [!TIP]
> Relevant templates: [`commandsLib.js`](../templates/commandsLib.js).

## Bonus: Command Logic inside Command Declaration

If you prefer not to use `commandsLib` and want to implement the command logic directly inside the command file (added in step 1), you can adjust the `execute` function in one of the following ways.

**Original**:

```js
async execute(commandContext) {
   await commandContext.runCommand(access, hidden); //add { defer: true } to defer
},
```

**Option 1** - utilizing `prepareExecution` for the permission check:

```js
async execute(commandContext) {
   const interaction = await commandContext.prepareExecution(access, hidden);
   if (!interaction) return;

   //command logic...

   await interaction.reply(msg);
},
```

> [!NOTE]
> This codebase intentionally calls the command context `interaction` (including what `prepareExecution` returns) so handlers look like vanilla Discord.js and are easier to follow alongside official docs and examples. It is still the context instance, not the raw Discord interaction - use `getRaw()` when you need that.

**Option 2** - manual:

```js
//[Imports]
const { SlashCommandBuilder, MessageFlags } = require("discord.js"); //add MessageFlags

module.exports = ({ utilsLib, info }) => ({
  //command declaration...

  //rename "commandContext" to "interaction" for a more native Discord.js look (see note above)
  async execute(interaction) {
    //using "hidden" to set ephemeral
    const ephemeral = hidden ? MessageFlags.Ephemeral : 0;

    //permission check using "access"
    if (!utilsLib.checkAccess(interaction.user.id, access))
      return await interaction.reply({ content: info.deny[access], flags: ephemeral });

    //command logic...

    await interaction.reply({ content: msg, flags: ephemeral });
  },
});
```

# New Context Menu Command

## 1. Command Declaration

Create a new declaration file in `src/commands/`, placing it in the desired folder. You can also create a new folder if needed.

At the top of the file make sure to set the `hidden` and `access` variables:

```js
//[Variables]
const hidden = true; //ephemeral replies?
const access = ""; //"admin"/"owner"/other custom roles
```

> [!TIP]
> Relevant templates: [`command_context.js`](../templates/commands/command_context.js).

## 2. Config

Make sure that the folder has a `config.json` and add a description for the new command.

> [!NOTE]
> More on `config.json` in [Configs and Database](configs_and_database.md#context-commands-configjson).

## 3. Command Logic (commandsLib)

Add the command implementations in `src/functions/commands/` - in a new file or new file in a new folder.

> [!TIP]
> Relevant templates: [`commandsLib.js`](../templates/commandsLib.js).

## 4. Set Command Logic Function Name

Specify the command logic function name in the command's `execute` function using `setCommandLogic(functionName)`.

For example:

```js
async execute(commandContext) {
   await commandContext
   .setCommandLogic("inspectMessage")
   .runCommand(access, hidden);
},
```

> [!TIP]
> Relevant templates: [`command_context.js`](../templates/commands/command_context.js).

> [!TIP]
> If you do not wish to use `commandsLib` and want to implement the command inside the `execute` function - refer to [Bonus: Command Logic inside Command Declaration](adding_new_files.md#bonus-command-logic-inside-command-declaration).

# New Component (Button/Select Menu)

## 1. Component Declaration

Add a new file in `src/components/buttons` or `src/components/selectMenus` (nested subfolders are supported, for example `buttons/ephemeralToggle/`).

Set a unique name for the component, like so:

```js
data: { name: "my.new.component" },
```

It will be used as the component's **`customId`** key in `client.buttons` / `client.selectMenus`.

> [!TIP]
> Relevant templates: [`button.js`](../templates/components/button.js), [`selectMenu.js`](../templates/components/selectMenu.js).

## 2. Fine-tune Permissions

At the top of the file make sure to set the `hidden` and `access` variables:

```js
//[Variables]
const hidden = true; //ephemeral replies?
const access = ""; //"admin"/"owner"/other custom roles
```

`prepareExecution` also accepts extra permission checks:

```js
//only run if the component was made for the user currently using the component
const interaction = await commandContext.prepareExecution(access, hidden, { userBound: true });

//only run if the user has a required role
const interaction = await commandContext.prepareExecution(access, hidden, { roleId: <role ID> });

//bot owner bypasses access, userBound, and roleId
const interaction = await commandContext.prepareExecution(access, hidden, { userBound: true, ownerOverride: true });
```

> [!NOTE]
> `prepareExecution` returns the context instance (or `null` on failure). For naming that value `interaction`, see [Bonus: Command Logic inside Command Declaration](#bonus-command-logic-inside-command-declaration).

## 3. Component Logic

By default, the component's behaviour is implemented in its `execute` function, as shown below:

```js
async execute(commandContext) {
   const interaction = await commandContext.prepareExecution(access, hidden, { userBound: true });
   if (!interaction) return;

   //component logic...

   await interaction.update(msg);
},
```

But feel free to add it to `commandsLib`, for example:

```js
module.exports = ({ commandsLib }) => ({
  //component declaration...
  async execute(commandContext) {
    const interaction = await commandContext.prepareExecution(access, hidden, { userBound: true });
    if (!interaction) return;

    await commandsLib.myNewComponent(interaction);
  },
});
```

# New Runtime Function

Add a new function or a new function in a new file in `src/functions/runtime/core` or `src/functions/runtime/services`.

> [!TIP]
> Relevant templates: [`runtimeLib.js`](../templates/runtimeLib.js), [`exampleService.js`](../templates/exampleService.js).

# New Utility Function

Add a new function or a new file under `src/functions/utils/` (subfolders such as `builders/` and `commandUtils.js` are loaded recursively from `app.js`).

> [!TIP]
> Relevant templates: [`utilsLib.js`](../templates/utilsLib.js).

> [!NOTE]
> New slash commands automatically support plain `command.subcommand(args)` and `help(command.subcommand)` when registered in the guild. See [`commandUtils.js`](../src/functions/utils/commandUtils.js) and [Interaction Handling](interaction_handling.md#message-create).

# New Schema

Create a new schema file in `src/schemas`.

> [!TIP]
> Relevant templates: [`schema.js`](../templates/schema.js).

## Recommendation

Consider creating a service file for the schema in (`src/functions/runtime/services/`). Include functions like `find`, `findOne`, `create` to simplify schema management. This approach ensures that changes to the schema only require updates to the service file. Service files also make it easy to switch from an external database to local files without breaking the codebase.

> [!TIP]
> Relevant templates: [`exampleService.js`](../templates/exampleService.js).

## Loading Documents During Load

> [!IMPORTANT]
> Access is not in `schemaLoaders` - it loads via `runtimeLib.loadAccess()` at bootstrap. Only schemas listed in `schemaLoaders` (like **`profile`**) go through `loadDatabase(schemaName)`. Reloading access is still done by running `/manage database reload` with schema `access`, which calls `loadAccess()` separately.

[`loadDatabase.js`](../src/functions/runtime/core/loadDatabase.js) keeps a **`schemaLoaders`** map (`schemaName -> loader function`). Each loader is run through an internal **`runWithCatch`** wrapper that:

- Catches errors, calls **`runtimeLib.handleError`**, and increments the error count
- Converts return values for the load table: **single object** -> `✓`, **array** -> its length, **falsy** -> failed (`x` in the table)

Loaders should **return** the document(s) they loaded to have the loading log table display the correct information.

To ensure the new document is loaded and parsed during the bot's initialization:

1. Navigate to [`loadDatabase.js`](../src/functions/runtime/core/loadDatabase.js) and add a function to load and parse the document.

Single document example:

```js
async function loadNewSchema1() {
  const newSchema1 = await runtimeLib.findNewSchema1(); //from newSchema1Service.js

  //parse into info, refresh caches, etc.

  return newSchema1; //runWithCatch logs ✓
}
```

Multiple documents example:

```js
async function loadNewSchemas2() {
  const newSchemas2 = await runtimeLib.findNewSchemas2();

  //process each document...

  return newSchemas2; //runWithCatch logs array.length
}
```

1. Add the function to the loaders map `schemaLoaders`:

```js
const schemaLoaders = {
  profile: loadProfile, //for schema Profile
  newSchema1: loadNewSchema1, //for schema NewSchema1
  newSchema2: loadNewSchemas2, //for schema NewSchema2
};
```

Keys must match schema names in **camelCase** (for example `profile`, not `Profile`).<br>
New Mongoose models are automatically added to `info.schemaNames` in **`app.js`**, so they're used by `/manage database` autocomplete.

> [!CAUTION]
> The bot supports re-running these loaders at runtime via [`/manage database reload`](built_in_commands.md#manage-database-reload). Ensure loader functions are safe to re-run.

> [!TIP]
> To hide a model from `/manage database reload` autocomplete, use **`reloadExclude`** in **`app.js`** - see [`/manage database reload`](built_in_commands.md#manage-database-reload).

# New Event Listener

1. Create a new file under:
   - **client/** - to listen to Discord.js events.
   - **database/** - to listen to Mongoose events.
   - **process/** - to listen to process events.
2. Each event listener receives its arguments first, with the app's context object always passed as the last argument.

Here are examples of how an event listener's `execute` function might look:

```js
//clientReady.js
async execute(client, context) { /*listener logic*/ }

//connected.js (database) - Mongoose "connected" emits no args
async execute(context) { /*listener logic*/ }

//error.js
async execute(error, { runtimeLib }) { /*listener logic*/ }

//example: messageReactionAdd.js (not included in this project)
async execute(messageReaction, user, details, { client, utilsLib, info}) { /*listener logic*/ }

//example: voiceStateUpdate.js (not included in this project)
async execute(oldState, newState, { client, utilsLib, info }) { /*listener logic*/ }
```

## Adding a New Emitter

To add a completely new event for a new emitter:

1. Add a new folder.
2. Head to [`handleEvents.js`](../src/functions/loaders/handleEvents.js) and add the new emitter to the events map at the top:

```js
const folderConfig = {
  client: { emitter: client, counter: 0 }, //Discord.js events
  database: { emitter: connection, counter: 0 }, //Mongoose events
  process: { emitter: process, counter: 0 }, //Process events
  newFolder: { emitter: newEmitter, counter: 0 },
};
```

---

[<- Back to Main Page](../)
