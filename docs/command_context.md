# Command Context

A factory (`createCommandContext`) and subclasses give slash commands, plain messages, help, components, and context menus one consistent API (there is no single class named `CommandContext`).

<details>
  <summary><h3>Content</h3></summary>
  
- [Subclass overview](#subclass-overview)
- [Instance Creation](#instance-creation)
  - [Instance Creation Examples](#instance-creation-examples)
- [Public Methods](#public-methods)
  - [setAccess](#setaccess)
  - [setEphemeral](#setephemeral)
  - [setCommandLogic](#setcommandlogic)
  - [prepareExecution](#prepareexecution)
  - [getCommand](#getcommand)
  - [getRaw](#getraw)
  - [runCommand](#runcommand)
  - [handleError](#handleerror)
  - [replyOrEditReply](#replyoreditreply)
- [Helper Functions](#helper-functions)

</details>
<hr>

# Subclass overview

| Class                | Used for                   | Notes                                                            |
| -------------------- | -------------------------- | ---------------------------------------------------------------- |
| `InteractionContext` | Slash commands             | Auto-maps `commandsLib` from command path                        |
| `ComponentContext`   | Buttons, select menus      | Adds `update` / `deferUpdate`, often uses `prepareExecution`     |
| `ContextMenuContext` | User/message context menus | Requires **`setCommandLogic`** before `runCommand`               |
| `MessageContext`     | `command.subcommand(args)` | Typing loop instead of a real defer, registration check in `getCommand` |
| `HelpContext`        | `help(command.subcommand)` | Overrides `runCommand`, no `commandsLib` execution               |

**Autocomplete** never creates a context instance.

# Instance Creation

Create instances with the factory in [`src/commandContext/index.js`](../src/commandContext/index.js):

```js
createCommandContext(origin <CONTEXT_ORIGINS>, raw <interaction|message>, libs <context>, extra <parsedCommand?>);
```

## Instance Creation Examples

Slash command or component:

```js
const commandContext = createCommandContext(CONTEXT_ORIGINS.InteractionCreate, interaction, context);
const command = await commandContext.getCommand();
if (command?.execute) return command.execute(commandContext);
```

Plain message command:

```js
const parsedCommand = utilsLib.parseCommand(message);
if (parsedCommand) commandContext = createCommandContext(CONTEXT_ORIGINS.MessageCreate, message, context, parsedCommand);
const command = await commandContext.getCommand();
if (command?.execute) return command.execute(commandContext);
```

# Public Methods

On `ContextBase` and subclasses:

## setAccess

```js
setAccess(access <string>);
```

Sets the command's access level (for example `"owner"`) and returns **`{ valid, authError }`** without replying on its own. `prepareExecution` / `runCommand` send the deny message when access fails.

Supported values include:

- `""` - public (no role check)
- `"admin"` / `"mod"` - Discord permission checks
- Any custom access role string from your access document

## setEphemeral

```js
setEphemeral(hidden <boolean>);
```

Sets whether interaction replies should be ephemeral (`true`) or visible to everyone (`false`). In code `hidden` defaults to `true`, and `--silent` / `SILENT=true` force ephemeral replies as well.

> [!NOTE]
> Responses to plain messages cannot be ephemeral.

## setCommandLogic

```js
setCommandLogic(functionName <string>);
```

Sets the `commandsLib` function name that holds this command's logic.

> [!TIP]
> Useful for context menus, since their Discord names do not map to `commandsLib` names automatically.

## prepareExecution

```js
await prepareExecution(access <string>, hidden <boolean>, { userBound <boolean>, roleId <string>, ownerOverride <boolean> });
```

> [!TIP]
> Useful for components - both to check ownership and to keep logic next to the component declaration.

For **components** (and similar flows):

1. Returns **`null`** silently if the bot is asleep (same rule as `getCommand`).
2. Sets ephemeral from `hidden`.
3. Runs `setAccess` and replies on failure.
4. If `userBound`, verifies the user owns the bot message (`getMessageOwner`).
5. If `roleId` is set, checks the member has that role.
6. **`ownerOverride`** - bot owner bypasses access, `userBound`, and `roleId`.

Returns **`this`** on success, **`null`** on failure (after replying for access/ownership/role failures, silent for sleep). Call sites often name the result `interaction` - see [Adding New Files](adding_new_files.md#bonus-command-logic-inside-command-declaration).

## getCommand

```js
await getCommand();
```

Returns the command **declaration** (with `execute`), or `null` when:

- No matching declaration (plain typo - silent)
- Slash command not registered in guild/global (`MessageContext` / `HelpContext` run a registration check)
- Sleep mode (`info.appState === "sleep"`), except `"manageState"` is still allowed to run
- Missing component declaration - may call **`handleError`** then return `null`

Invalid plain-message arguments are handled later in **`runCommand`**, not here.

## getRaw

```js
getRaw();
```

Returns the original Discord interaction or message.

## runCommand

```js
await runCommand(access <string>, hidden <boolean>, { defer <boolean>, saveMessage <boolean> });
```

> [!TIP]
> Useful for slash commands and context menus.

Defaults: `access = ""`, `hidden = false`, `defer = false`, `saveMessage = false`.

For slash commands and context menus:

1. Sets ephemeral.
2. Optionally defers (and optionally saves the deferred message).
3. Checks access - runs subclass pre-checks (`MessageContext` validates parsed args).
4. Runs the command logic if it was resolved.

**`HelpContext.runCommand(access)`** - override with only `access`, replies with formatted options via `getCmdOptions()`, does not run `commandsLib`.

## handleError

```js
await handleError({ message <string>, error <error>, location <string|object> });
```

Sends a user-friendly error (forces ephemeral where possible). Logs via the global handler when `error` is passed.

## replyOrEditReply

```js
await replyOrEditReply(payload <string|object>);
```

Replies or edits based on whether the interaction was deferred.

# Helper Functions

Under `commandContext/helpers/`:

- **`argumentValidators.js`** - plain-message argument parsing and validation.
- **`commandBindings.js`** - shared bindings and utilities on `this._helpers`.
- **`commandOptions.js`** - option parsing for `MessageContext` / `HelpContext`, help output, and autocomplete sampling (`getCmdAutocomplete`).

---

[<- Back to Main Page](../)
