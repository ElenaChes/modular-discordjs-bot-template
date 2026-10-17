//[Imports]
const { ApplicationCommandType } = require("discord.js");
const { expandCommandLeaves, buildOptionCases, findAutocompleteOptions, pickAutocompleteValues } = require("./optionMatrix.js");
const { probeAutocompleteOption } = require("./smokeAutocomplete.js");
const { loadTestConfig, isSkipped } = require("../boot/loadConfig.js");

//[Build smoke case list]
async function discoverCases(context, fixtures) {
  const { client, utilsLib, commandsLib, commandsMap } = context;
  const { skipCommands } = loadTestConfig();
  const skipSet = new Set(skipCommands);
  const cases = [];
  const commandNames = collectCommandNames(commandsMap, client);

  for (const name of commandNames) {
    const command = client.commands.get(name);
    if (!command?.data) continue;

    const json = typeof command.data.toJSON === "function" ? command.data.toJSON() : command.data;
    const isContextMenu = json.type === ApplicationCommandType.User || json.type === ApplicationCommandType.Message;

    //[Context menu commands]
    if (isContextMenu) {
      cases.push(...(await discoverContextMenuCases(command, json, commandsLib, skipSet)));
      continue;
    }

    //[Slash/plain-message commands]
    const leaves = expandCommandLeaves(json);
    for (const leaf of leaves) {
      const libName = utilsLib.getCommandsLibFuncName([leaf.commandName, leaf.subcommandGroup, leaf.subcommand]);
      const commandKey = libName || leaf.commandName;

      //[Skipped via config]
      if (isSkipped(skipSet, { topLevel: leaf.commandName, libName, commandKey })) {
        cases.push(makeSkipCase({ commandKey, topLevel: leaf.commandName, libName, leaf }));
        continue;
      }

      //[Missing commandsLib - try inline execute]
      if (typeof commandsLib[libName] !== "function") {
        if (typeof command.execute === "function") {
          await appendLeafCases(cases, { command, leaf, libName: commandKey, kind: "execute", context, fixtures });
        } else {
          cases.push({
            commandKey,
            caseId: `${commandKey} | missing`,
            kind: "missingCommandsLib",
            topLevel: leaf.commandName,
            contextMenu: false,
            libName,
            command,
            leaf,
            optionValues: {},
            focused: null,
          });
        }
        continue;
      }
      await appendLeafCases(cases, { command, leaf, libName, kind: "lib", context, fixtures });
    }
  }
  return cases;
}

//[Skip placeholder]
function makeSkipCase({ commandKey, topLevel, libName, leaf, contextMenu = false, menuType = null }) {
  return {
    commandKey,
    caseId: `${commandKey} | skipped`,
    kind: "skip",
    topLevel,
    contextMenu,
    libName: libName ?? null,
    leaf: leaf ?? { commandName: topLevel, subcommand: null, subcommandGroup: null, options: [] },
    optionValues: {},
    focused: null,
    menuType,
    skipped: true,
    ok: true,
    reason: "Skipped via test/config.json.",
    detail: null,
  };
}

//[Add option + autocomplete cases]
async function appendLeafCases(cases, { command, leaf, libName, kind, context, fixtures }) {
  const topLevel = leaf.commandName;
  const autocompleteValues = {};

  //[Probe autocomplete options]
  if (typeof command.autocomplete === "function") {
    for (const acOpt of findAutocompleteOptions(leaf.options)) {
      const probe = await probeAutocompleteOption(command, leaf, acOpt.name, context, fixtures);
      autocompleteValues[acOpt.name] = pickAutocompleteValues(probe.values);

      cases.push({
        commandKey: libName,
        caseId: `${libName} | ${acOpt.name} autocomplete`,
        kind: "autocomplete",
        topLevel,
        contextMenu: false,
        libName: kind === "execute" ? null : libName,
        command,
        leaf,
        optionValues: {},
        focused: { name: acOpt.name, value: "" },
        cachedResult: {
          ok: probe.ok,
          reason: probe.reason,
          detail: probe.detail,
          responds: probe.responds ?? [],
          options: probe.options ?? { focused: { name: acOpt.name, value: "" } },
        },
      });
    }
  }

  //[Build option cases]
  const optionCases = buildOptionCases(leaf.options, fixtures, autocompleteValues);
  for (const optCase of optionCases) {
    cases.push({
      commandKey: libName,
      caseId: `${libName} | ${optCase.label}`,
      kind,
      topLevel,
      contextMenu: false,
      libName: kind === "execute" ? null : libName,
      command,
      leaf,
      optionValues: optCase.values,
      focused: null,
    });
  }
}

//[Union loaded command names]
function collectCommandNames(commandsMap, client) {
  const names = new Set();
  for (const cmd of commandsMap?.global?.commands ?? []) {
    if (cmd?.name) names.add(cmd.name);
  }
  for (const folder of Object.values(commandsMap?.guildLocked ?? {})) {
    for (const cmd of folder?.commands ?? []) {
      if (cmd?.name) names.add(cmd.name);
    }
  }
  for (const name of client.commands.keys()) names.add(name);
  return names;
}

//[Build context menu cases]
async function discoverContextMenuCases(command, json, commandsLib, skipSet) {
  const libName = await findContextMenuLibName(command, commandsLib);
  const commandKey = libName || nameToCamelLib(json.name) || json.name;
  const topLevel = json.name;

  //[Skipped via config]
  if (isSkipped(skipSet, { topLevel, libName, commandKey })) {
    return [
      makeSkipCase({
        commandKey,
        topLevel,
        libName,
        leaf: { commandName: json.name, subcommand: null, subcommandGroup: null, options: [] },
        contextMenu: true,
        menuType: json.type,
      }),
    ];
  }

  //[Missing execute]
  if (typeof command.execute !== "function") {
    return [
      {
        commandKey,
        caseId: `${commandKey} | missing`,
        kind: "missingCommandsLib",
        topLevel,
        contextMenu: true,
        libName: libName ?? null,
        command,
        leaf: { commandName: json.name, subcommand: null, subcommandGroup: null, options: [] },
        optionValues: {},
        focused: null,
        menuType: json.type,
      },
    ];
  }

  return [
    {
      commandKey,
      caseId: `${commandKey} | (context menu)`,
      kind: "execute",
      topLevel,
      contextMenu: true,
      libName: libName ?? null,
      command,
      leaf: { commandName: json.name, subcommand: null, subcommandGroup: null, options: [] },
      optionValues: {},
      focused: null,
      menuType: json.type,
    },
  ];
}

//[Probe setCommandLogic name]
async function findContextMenuLibName(command, commandsLib) {
  let captured = null;
  const probe = {
    setCommandLogic(name) {
      captured = name;
      this._commandLogic = commandsLib[name];
      return this;
    },
    async runCommand() {
      return;
    },
    async prepareExecution() {
      return this;
    },
    async handleError() {
      return;
    },
    setEphemeral() {},
    setAccess() {
      return { valid: true };
    },
  };

  try {
    await command.execute(probe);
  } catch {
    //ignore probe errors
  }

  if (captured && typeof commandsLib[captured] === "function") return captured;
  return null;
}

//[Slash name to camelCase]
function nameToCamelLib(name) {
  if (!name) return null;
  return name
    .split(/[\s-]+/)
    .map((part, i) => {
      const lower = part.toLowerCase();
      if (i === 0) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}

module.exports = { discoverCases, collectCommandNames, nameToCamelLib };
