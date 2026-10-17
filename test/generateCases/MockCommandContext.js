//[Imports]
const { MessageFlags, ApplicationCommandType } = require("discord.js");
const { CONTEXT_TYPES } = require("../../src/config/constants");

//[Mock command context class]
class MockCommandContext {
  constructor(opts) {
    const { libs, user, member, guild, channel, message = null } = opts;
    const { commandName = null, subcommand = null, subcommandGroup = null, options = {} } = opts;
    const { focused = null, targetUser = null, targetMessage = null, type = CONTEXT_TYPES.ChatInput, menuType = null } = opts;
    this._libs = libs;
    this._utilsLib = libs.utilsLib;
    this._commandsLib = libs.commandsLib;
    this._runtimeLib = libs.runtimeLib;
    this._info = libs.info;
    this._client = libs.client;

    this.type = type;
    this.menuType = menuType;
    this.commandType = menuType;
    this.commandName = commandName;
    this.subcommand = subcommand;
    this.subcommandGroup = subcommandGroup;

    this.user = user;
    this.member = member;
    this.guild = guild;
    this.guildId = guild?.id ?? null;
    this.channel = channel;
    this.channelId = channel?.id ?? null;
    this.message = message;
    this.createdTimestamp = Date.now();

    //[Context menu targets]
    const isMessageMenu = type === CONTEXT_TYPES.ContextMenu && menuType === ApplicationCommandType.Message;
    const isUserMenu = type === CONTEXT_TYPES.ContextMenu && menuType === ApplicationCommandType.User;
    this.targetUser = isUserMenu ? (targetUser ?? user) : (targetUser ?? null);
    this.targetMessage = isMessageMenu ? (targetMessage ?? message) : (targetMessage ?? null);

    this.deferred = false;
    this.replied = false;
    this.ephemeral = 0;
    this.failed = false;
    this.lastError = null;

    this._optionValues = { ...options };
    this._focused = focused;
    this._replies = [];
    this._responds = [];

    this.#attachOptions();
    this.#attachResponds();
    this.#attachBooleanChecks();
  }

  //[Stub boolean checks]
  #attachBooleanChecks() {
    const isContextMenu = this.type === CONTEXT_TYPES.ContextMenu;
    const isMessageMenu = isContextMenu && this.menuType === ApplicationCommandType.Message;
    const isUserMenu = isContextMenu && this.menuType === ApplicationCommandType.User;
    const isChat = this.type === CONTEXT_TYPES.ChatInput;
    const isAutocomplete = this.type === CONTEXT_TYPES.Autocomplete;
    const inGuild = Boolean(this.guildId);

    const flags = {
      isAutocomplete: () => isAutocomplete,
      isButton: () => this.type === CONTEXT_TYPES.Button,
      isChannelSelectMenu: () => this.type === CONTEXT_TYPES.ChannelSelectMenu,
      isChatInputCommand: () => isChat,
      isCommand: () => isChat || isContextMenu,
      isContextMenuCommand: () => isContextMenu,
      isMentionableSelectMenu: () => this.type === CONTEXT_TYPES.MentionableSelectMenu,
      isMessageComponent: () =>
        [
          CONTEXT_TYPES.Button,
          CONTEXT_TYPES.StringSelectMenu,
          CONTEXT_TYPES.UserSelectMenu,
          CONTEXT_TYPES.RoleSelectMenu,
          CONTEXT_TYPES.ChannelSelectMenu,
          CONTEXT_TYPES.MentionableSelectMenu,
        ].includes(this.type),
      isMessageContextMenuCommand: () => isMessageMenu,
      isModalSubmit: () => false,
      isPrimaryEntryPointCommand: () => false,
      isRepliable: () => !isAutocomplete,
      isRoleSelectMenu: () => this.type === CONTEXT_TYPES.RoleSelectMenu,
      isSelectMenu: () => this.type === CONTEXT_TYPES.StringSelectMenu,
      isAnySelectMenu: () =>
        [
          CONTEXT_TYPES.StringSelectMenu,
          CONTEXT_TYPES.UserSelectMenu,
          CONTEXT_TYPES.RoleSelectMenu,
          CONTEXT_TYPES.ChannelSelectMenu,
          CONTEXT_TYPES.MentionableSelectMenu,
        ].includes(this.type),
      isStringSelectMenu: () => this.type === CONTEXT_TYPES.StringSelectMenu,
      isUserContextMenuCommand: () => isUserMenu,
      isUserSelectMenu: () => this.type === CONTEXT_TYPES.UserSelectMenu,
      inGuild: () => inGuild,
      inCachedGuild: () => inGuild,
      inRawGuild: () => false,
    };
    Object.assign(this, flags);
  }

  //[Stub option getters]
  #attachOptions() {
    const values = this._optionValues;
    const focused = this._focused;
    this.options = {
      getSubcommand: (required = true) => {
        if (this.subcommand == null && required) throw new Error("No subcommand");
        return this.subcommand ?? null;
      },
      getSubcommandGroup: (required = false) => {
        if (this.subcommandGroup == null && required) throw new Error("No subcommand group");
        return this.subcommandGroup ?? null;
      },
      getString: (name) => values[name] ?? null,
      getInteger: (name) => values[name] ?? null,
      getNumber: (name) => values[name] ?? null,
      getBoolean: (name) => values[name] ?? null,
      getUser: (name) => values[name] ?? null,
      getMember: (name) => values[name] ?? this.member,
      getRole: (name) => values[name] ?? null,
      getChannel: (name) => values[name] ?? null,
      getMentionable: (name) => values[name] ?? null,
      getAttachment: (name) => values[name] ?? null,
      getFocused: (asObject = false) => {
        if (!focused) return asObject ? { name: null, value: "", focused: true } : "";
        return asObject ? { ...focused, focused: true } : (focused.value ?? "");
      },
    };
  }

  //[Mock reply methods]
  #attachResponds() {
    this.deferReply = async (payload = {}) => {
      this.deferred = true;
      this._replies.push({ method: "deferReply", payload });
      return null;
    };
    this.reply = async (payload) => {
      const normalized = typeof payload === "string" ? { content: payload } : payload;
      this.replied = true;
      this._replies.push({ method: "reply", payload: normalized });
      return null;
    };
    this.editReply = async (payload) => {
      const normalized = typeof payload === "string" ? { content: payload } : payload;
      this.replied = true;
      this._replies.push({ method: "editReply", payload: normalized });
      return null;
    };
    this.followUp = async (payload) => {
      const normalized = typeof payload === "string" ? { content: payload } : payload;
      this._replies.push({ method: "followUp", payload: normalized });
      return null;
    };
    this.update = async (payload) => {
      this.replied = true;
      this._replies.push({ method: "update", payload });
      return null;
    };
    this.deferUpdate = async () => {
      this.deferred = true;
      this._replies.push({ method: "deferUpdate", payload: null });
      return null;
    };
    this.respond = async (suggestions) => {
      this._responds.push(suggestions);
      return null;
    };
  }
  //[Stub ephemeral setter]
  setEphemeral(hidden = true) {
    this.ephemeral = hidden ? MessageFlags.Ephemeral : 0;
  }
  //[Stub access setter]
  setAccess() {
    return { valid: true };
  }
  //[Stub command logic setter]
  setCommandLogic(functionName) {
    this._commandsLibsName = functionName;
    this._commandLogic = this._commandsLib?.[functionName];
    return this;
  }
  //[Stub prepareExecution]
  async prepareExecution(access, hidden) {
    this.setEphemeral(hidden);
    return this;
  }
  //[Mock runCommand]
  async runCommand(access = "", hidden = false, { defer = false } = {}) {
    this.setEphemeral(hidden);
    if (defer) await this.deferReply({ flags: this.ephemeral });
    if (!this._commandLogic) {
      return this.handleError({
        message: this._info?.errors?.commandError,
        error: new Error(`Couldn't find function '${this._commandsLibsName}()'.`),
        location: "project structure",
      });
    }
    await this._commandLogic(this);
  }
  //[Stub replyOrEditReply]
  replyOrEditReply(payload) {
    if (this.deferred) return this.editReply(payload);
    return this.reply(payload);
  }

  //[Handle error]
  async handleError({ message, error = null, location = null } = {}) {
    this.failed = true;
    message ??= this._info?.errors?.commandFailure ?? "Command failed.";
    const detail = {
      message,
      error,
      location,
      stack: error?.stack ?? null,
      origin: findOrigin(error),
    };
    this.lastError = detail;

    //[Print like production handleError]
    const where =
      location?.fileName || location
        ? ` (${typeof location === "string" ? location : (location?.fileName ?? "?")}${location?.fnName ? `: ${location.fnName}` : ""})`
        : "";
    console.log(`[Smoke] handleError${where}: ${message}`);
    if (error) console.error(error);

    try {
      if (!this.replied) {
        await this.replyOrEditReply({ content: message, flags: MessageFlags.Ephemeral });
      }
    } catch {
      //ignore
    }
    return detail;
  }

  hasReply() {
    return this._replies.some((r) => ["reply", "editReply", "followUp", "update"].includes(r.method));
  }
  hasRespond() {
    return this._responds.length > 0;
  }
  getResponds() {
    return this._responds;
  }
  getReplies() {
    return this._replies;
  }
}

//[First src stack frame]
function findOrigin(error) {
  if (!error?.stack) return null;
  const lines = error.stack.split("\n");
  for (const line of lines) {
    const match = line.match(/\((.+):(\d+):(\d+)\)/) || line.match(/at (.+):(\d+):(\d+)/);
    if (!match) continue;
    const filepath = match[1];
    if (!filepath.replace(/\\/g, "/").includes("/src/")) continue;
    return `${filepath}:${match[2]}:${match[3]}`;
  }
  return null;
}

//[Factory for mock]
function createMockContext(opts) {
  return new MockCommandContext(opts);
}

module.exports = { MockCommandContext, createMockContext, findOrigin };
