//[Imports]
const { MessageFlags } = require("discord.js");
const { CONTEXT_TYPES } = require("../config/constants");
const commandExecErr = (type, name) => `Couldn't find declaration for ${type} '${name}'.`;
const commandLogicErr = (name) => `Couldn't find function '${name}()'.`;

class ContextBase {
  _helpers;

  _client;
  _utilsLib;
  _commandsLib;
  _runtimeLib;
  _info;

  //[Command information]
  type;
  _commandsLibsName;
  _command;
  _commandLogic;

  //[Context information]
  guild;
  guildId;
  channel;
  channelId;
  message;
  user;
  member;
  createdTimestamp;

  //[Options]
  options = {}; //getters

  //[Responding]
  deferred = false;
  replied = false;
  ephemeral = 0;
  _access = "";

  //[Extra]
  #raw = null; //full interaction/message/etc

  constructor(libs, raw = null) {
    this._helpers = require("./helpers/commandBindings.js")(this, libs);

    const { client, utilsLib, commandsLib, runtimeLib, info } = libs;
    this._client = client;
    this._utilsLib = utilsLib;
    this._commandsLib = commandsLib;
    this._runtimeLib = runtimeLib;
    this._info = info;
    this._forceState = info?.appState;
    this._forceSilent = info?.appFlags?.silent;
    if (this._forceSilent) this.setEphemeral(true);

    this.#raw = raw;
    this.#attachBooleanChecks();
  }

  //[Bind interaction type/guild checks]
  #attachBooleanChecks() {
    const methods = [
      //[Type guards]
      "isAutocomplete",
      "isButton",
      "isChannelSelectMenu",
      "isChatInputCommand",
      "isCommand",
      "isContextMenuCommand",
      "isMentionableSelectMenu",
      "isMessageComponent",
      "isMessageContextMenuCommand",
      "isModalSubmit",
      "isPrimaryEntryPointCommand",
      "isRepliable",
      "isRoleSelectMenu",
      "isSelectMenu", //deprecated - prefer isStringSelectMenu/isAnySelectMenu
      "isAnySelectMenu",
      "isStringSelectMenu",
      "isUserContextMenuCommand",
      "isUserSelectMenu",
      //[Guild checks]
      "inGuild",
      "inCachedGuild",
      "inRawGuild",
    ];
    for (const method of methods) {
      this[method] = () => this.#raw?.[method]?.() ?? false;
    }
  }

  //[Runtime methods]
  setAccess(access) {
    this._access = access;
    return this.#checkUserPerms(access);
  }
  setEphemeral(hidden = true) {
    if (this.type === CONTEXT_TYPES.PlainMessage)
      this.ephemeral = 0; //plain messages can't be ephemeral
    else this.ephemeral = hidden || this._forceSilent ? MessageFlags.Ephemeral : 0;
  }
  //set commandsLib function name - needed for Context Menus
  setCommandLogic(functionName) {
    this._commandsLibsName = functionName;
    this._commandLogic = this._commandsLib[functionName] ?? undefined;
    return this;
  }
  //check access and set ephemeral - needed for Components
  async prepareExecution(access, hidden, { userBound = false, roleId = null, ownerOverride = false } = {}) {
    if (!this.#allowedToRun()) return null; //bot is asleep

    this.setEphemeral(hidden);
    //owner override check
    const validOwnerOverride = ownerOverride ? this._utilsLib.checkOwnerAccess(this.user.id) : false;

    //access check
    const { valid, authError } = this.setAccess(access);
    if (!valid && !validOwnerOverride) {
      await this.handleError({ message: authError });
      return null;
    }
    //user ownership check
    if (userBound) {
      const boundUser = await this._utilsLib.getMessageOwner(this.message);
      const boundUserId = boundUser?.id;
      if ((!boundUserId || this.user.id !== boundUserId) && !validOwnerOverride) {
        const msg = boundUserId ? `This button isn't for you, it belongs to <@${boundUserId}>.` : "This button can't be used.";
        await this.handleError({ message: msg });
        return null;
      }
    }
    //role check
    if (roleId) {
      const hasRole = this.member?.roles.cache.has(roleId);
      if (!hasRole && !validOwnerOverride) {
        await this.handleError({ message: `You need the <@&${roleId}> role to interact with this button.` });
        return null;
      }
    }
    return this; //passed all checks
  }

  //[Get command's declaration]
  async getCommand() {
    if (!this.#allowedToRun()) return null; //bot is asleep

    if (this.type === CONTEXT_TYPES.PlainMessage) {
      if (!this._command?.execute || !this._commandOptions) return null; //no code found -> treat as a typo
    }

    if (this._command?.execute) return this._command;
    const type = this.type?.replace(/([a-z])([A-Z])/g, "$1 $2")?.toLowerCase();
    const name = this.commandName ? `/${this.commandName}` : this.customId;
    const error = commandExecErr(type, name);
    await this.handleError({ message: this.commandError, error, location: "project structure" });
    return null;
  }

  //[Get full interaction/message/etc]
  getRaw() {
    return this.#raw;
  }

  //[Run command's logic]
  async runCommand(access = "", hidden = false, { defer = false, saveMessage = false } = {}) {
    this.setEphemeral(hidden);
    //[Defer interaction]
    if (defer && "deferReply" in this) {
      const message = await this.deferReply({ withResponse: saveMessage, flags: this.ephemeral });
      if (saveMessage) this.message = message?.resource?.message;
    }

    //[Check user permissions]
    const { valid, authError } = this.setAccess(access);
    if (!valid) return await this.handleError({ message: authError });

    //[Sub class check]
    const preLogicError = await this._preCommandCheck?.();
    if (preLogicError) return await this.handleError({ message: preLogicError });

    //[Run command]
    if (!this._commandLogic) {
      if (this.type === CONTEXT_TYPES.PlainMessage) return; //no code found -> treat as a typo
      const error = commandLogicErr(this._commandsLibsName);
      return await this.handleError({ message: this._info.errors.commandError, error, location: "project structure" });
    }
    await this._commandLogic(this);
  }

  //[Respond to user when something breaks]
  async handleError({ message, error = null, location = __filename } = {}) {
    message ??= this._info.errors.commandFailure;
    this.setEphemeral(true); //errors hidden by default

    //[Reply to user]
    try {
      if (!this.replied) {
        await this.replyOrEditReply({ content: message, flags: this.ephemeral });
      }
    } catch (error) {
      if (this.deferred || this.replied) await this.followUp({ content: message, flags: this.ephemeral });
      console.error(error);
    }
    //[Log error for bot owner]
    if (error) await this._runtimeLib.handleError(error, location, { guild: this.guild, user: this.user });
  }

  //[Reply or editReply automatically]
  async replyOrEditReply(payload) {
    if (this.deferred) await this.editReply(payload);
    else await this.reply(payload);
  }

  //verify user permissions
  #checkUserPerms(access) {
    switch (access) {
      case "": //public access
        return { valid: true };

      case "admin": //failsafe (discord perms should be declared in command)
        if (this._utilsLib.checkUserPerms(this.member, "Administrator")) return { valid: true };
        return { valid: false, authError: this._info.deny.admin };

      case "mod": //failsafe (discord perms should be declared in command)
        if (this._utilsLib.checkUserPerms(this.member, "ManageMessages")) return { valid: true };
        return { valid: false, authError: this._info.deny.mod };

      default: //check access by user's roles
        if (this._utilsLib.checkAccess(this.user.id, access)) return { valid: true };
        return { valid: false, authError: this._info.deny[access] || this._info.deny.default };
    }
  }
  //allow when awake, let [/manage state] run while asleep
  #allowedToRun() {
    if (this._forceState !== "sleep") return true;
    return this._commandsLibsName === "manageState";
  }
}

module.exports = ContextBase;
