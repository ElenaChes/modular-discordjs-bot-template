//[Imports]
const { Guild, GuildMember, Role, GuildChannel, TextChannel, NewsChannel, ThreadChannel, Message } = require("discord.js");
const { GuildBanManager, GuildChannelManager, GuildEmojiManager, GuildInviteManager, GuildMemberManager } = require("discord.js");
const { GuildMemberRoleManager, GuildScheduledEventManager, GuildStickerManager } = require("discord.js");
const { PermissionOverwriteManager, RoleManager, ThreadMemberManager } = require("discord.js");
//[Variables]
const DISCORD_EPOCH = 1420070400000n;
let fakeIdSeq = 0n;
let prototypesSealed = false;
let recordFn = null;

//[Patch Discord writes]
function sealDiscordOutbound(client, fixtures = {}) {
  const sealedSends = [];
  let sealedCount = 0;
  let activeCase = null;

  //ties sealed calls to the current test case
  const capture = {
    beginCase(caseRef) {
      activeCase = caseRef;
      if (activeCase && !Array.isArray(activeCase.outbound)) activeCase.outbound = [];
    },
    endCase() {
      activeCase = null;
    },
  };

  //log a blocked Discord write
  const record = (entry) => {
    sealedSends.push(entry);
    if (activeCase?.outbound) activeCase.outbound.push(entry);
  };
  recordFn = record;

  //[Seal Discord.js methods]
  sealedCount += sealPrototypes();

  //[Seal cached entities]
  for (const guild of client.guilds.cache.values()) {
    sealedCount += sealGuild(guild, record);
    for (const channel of guild.channels.cache.values()) {
      if (sealChannel(channel, record)) sealedCount++;
    }
    for (const member of guild.members.cache.values()) {
      if (sealMember(member, record)) sealedCount++;
    }
    for (const role of guild.roles.cache.values()) {
      if (sealRoleInstance(role, record)) sealedCount++;
    }
  }

  //[Seal fixtures] - may not be in cache
  if (fixtures.channel && sealChannel(fixtures.channel, record)) sealedCount++;
  if (fixtures.otherChannel && sealChannel(fixtures.otherChannel, record)) sealedCount++;
  if (fixtures.message && sealMessage(fixtures.message, record)) sealedCount++;
  if (fixtures.user && sealUser(fixtures.user, record)) sealedCount++;
  if (fixtures.otherUser && sealUser(fixtures.otherUser, record)) sealedCount++;
  if (fixtures.member && sealMember(fixtures.member, record)) sealedCount++;
  if (fixtures.member?.user && sealUser(fixtures.member.user, record)) sealedCount++;
  if (fixtures.otherMember && sealMember(fixtures.otherMember, record)) sealedCount++;
  if (fixtures.otherMember?.user && sealUser(fixtures.otherMember.user, record)) sealedCount++;
  if (fixtures.role && sealRoleInstance(fixtures.role, record)) sealedCount++;
  if (fixtures.otherRole && sealRoleInstance(fixtures.otherRole, record)) sealedCount++;
  if (fixtures.guild) sealedCount += sealGuild(fixtures.guild, record);

  return { sealedSends, sealedCount, capture };
}

//[Unique fake message ID]
function nextFakeSnowflake() {
  fakeIdSeq += 1n;
  const ms = BigInt(Date.now()) - DISCORD_EPOCH;
  return String((ms << 22n) | (1n << 17n) | (fakeIdSeq & 0xfffn));
}

//[Stub sealed message]
function makeFakeMessage(channel) {
  const id = nextFakeSnowflake();
  return {
    id,
    channel,
    guild: channel?.guild ?? null,
    content: "",
    createdTimestamp: Date.now(),
    reply: async () => makeFakeMessage(channel),
    edit: async () => ({ id, channel }),
    delete: async () => undefined,
    react: async () => null,
  };
}

//[Stub sealed role]
function makeFakeRole(guild, data = {}) {
  return {
    id: nextFakeSnowflake(),
    name: data.name ?? "sealed-role",
    guild,
    color: data.color ?? 0,
    editable: true,
    delete: async () => undefined,
    edit: async () => makeFakeRole(guild, data),
  };
}

//[Stub sealed channel]
function makeFakeChannel(guild, data = {}) {
  return {
    id: nextFakeSnowflake(),
    name: data.name ?? "sealed-channel",
    guild,
    send: async (payload) => {
      if (recordFn) recordFn({ target: "channel.send", channelId: "sealed", payload });
      return makeFakeMessage(null);
    },
    delete: async () => undefined,
  };
}

//[Patch Discord methods]
function sealPrototypes() {
  if (prototypesSealed) return 0;
  prototypesSealed = true;
  let n = 0;

  n += wrapProto(GuildMember, ["ban", "kick", "timeout", "disableCommunicationUntil", "setNickname", "edit"], (self) => self);
  n += wrapProto(GuildMemberRoleManager, ["add", "remove", "set"], (self) => self.member ?? self);
  n += wrapProto(
    Role,
    ["edit", "delete", "setName", "setColor", "setPermissions", "setHoist", "setMentionable", "setPosition"],
    (self, method) => (method === "delete" ? undefined : self),
  );
  n += wrapProto(RoleManager, ["create", "delete", "edit", "setPosition"], (self, method, args) => {
    if (method === "create") return makeFakeRole(self.guild, args?.[0] ?? {});
    if (method === "delete") return undefined;
    return self;
  });
  n += wrapProto(GuildMemberManager, ["ban", "unban", "kick", "edit", "prune", "add"], (self, method) => {
    if (method === "ban" || method === "unban" || method === "kick" || method === "prune") return undefined;
    return self;
  });
  n += wrapProto(GuildBanManager, ["create", "remove"], () => undefined);
  n += wrapProto(GuildChannelManager, ["create", "delete", "edit"], (self, method, args) => {
    if (method === "create") return makeFakeChannel(self.guild, args?.[0] ?? {});
    if (method === "delete") return undefined;
    return self;
  });
  n += wrapProto(
    GuildChannel,
    ["delete", "setName", "setTopic", "setRateLimitPerUser", "setNSFW", "setParent", "setPosition"],
    (self, method) => (method === "delete" ? undefined : self),
  );
  n += wrapProto(TextChannel, ["setRateLimitPerUser", "setNSFW"], (self) => self);
  n += wrapProto(NewsChannel, ["setRateLimitPerUser"], (self) => self);
  n += wrapProto(ThreadChannel, ["setName", "setLocked", "setArchived", "setRateLimitPerUser"], (self) => self);
  n += wrapProto(ThreadMemberManager, ["add", "remove"], (self) => self);
  n += wrapProto(PermissionOverwriteManager, ["create", "edit", "delete", "set"], (self, method) =>
    method === "delete" ? undefined : self,
  );
  n += wrapProto(Message, ["pin", "unpin", "suppressEmbeds", "react", "startThread"], (self, method) =>
    method === "startThread" ? makeFakeChannel(self.guild, { name: "sealed-thread" }) : self,
  );
  n += wrapProto(
    Guild,
    [
      "setName",
      "setIcon",
      "setSplash",
      "setBanner",
      "setDiscoverySplash",
      "setPreferredLocale",
      "setVerificationLevel",
      "setAFKChannel",
      "setAFKTimeout",
      "setSystemChannel",
      "setRulesChannel",
      "setPublicUpdatesChannel",
      "setDefaultMessageNotifications",
      "setExplicitContentFilter",
      "setPremiumProgressBarEnabled",
      "setWidgetSettings",
      "disableInvites",
      "setOwner",
      "leave",
    ],
    (self, method) => (method === "leave" ? undefined : self),
  );
  n += wrapProto(GuildEmojiManager, ["create", "delete", "edit"], (self, method) => (method === "delete" ? undefined : self));
  n += wrapProto(GuildStickerManager, ["create", "delete", "edit"], (self, method) => (method === "delete" ? undefined : self));
  n += wrapProto(GuildInviteManager, ["create", "delete"], (self, method) =>
    method === "delete" ? undefined : { code: "sealed" },
  );
  n += wrapProto(GuildScheduledEventManager, ["create", "delete", "edit"], (self, method) =>
    method === "delete" ? undefined : self,
  );

  return n;
}

//[Replace mutating methods]
function wrapProto(Ctor, methods, buildReturn) {
  if (!Ctor?.prototype) return 0;
  let sealed = 0;
  for (const method of methods) {
    const flag = `_smokeProto_${method}`;
    if (Ctor.prototype[flag]) continue;
    const original = Ctor.prototype[method];
    if (typeof original !== "function") continue;
    Ctor.prototype[flag] = true;
    sealed++;
    Ctor.prototype[method] = async function smokeSealed(...args) {
      const target = `${Ctor.name}.${method}`;
      if (recordFn) {
        recordFn({ target, id: this?.id ?? this?.guild?.id ?? null, args: summarizeArgs(args) });
      }
      if (typeof buildReturn === "function") return buildReturn(this, method, args);
      return this;
    };
  }
  return sealed;
}

//[Shrink call args]
function summarizeArgs(args) {
  try {
    return args.map((a) => {
      if (a == null || typeof a === "string" || typeof a === "number" || typeof a === "boolean") return a;
      if (typeof a === "object" && a.id != null) return { id: String(a.id), name: a.name ?? a.username ?? undefined };
      if (typeof a === "object") {
        const out = {};
        for (const [k, v] of Object.entries(a)) {
          if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
          else if (v && typeof v === "object" && v.id != null) out[k] = String(v.id);
        }
        return out;
      }
      return String(a);
    });
  } catch {
    return ["[unserializable]"];
  }
}

//[Block guild mutations]
function sealGuild(guild, record) {
  if (!guild || guild._smokeGuildSealed) return 0;
  guild._smokeGuildSealed = true;
  let n = 0;

  //[Wrap guild manager fetch]
  n += sealManagerFetch(guild.members, record, (member) => sealMember(member, record));
  n += sealManagerFetch(guild.roles, record, (role) => sealRoleInstance(role, record));
  n += sealManagerFetch(guild.channels, record, (channel) => sealChannel(channel, record));
  return n + 1;
}

//[Wrap fetch methods]
function sealManagerFetch(manager, record, onEntity) {
  if (!manager || manager._smokeFetchSealed) return 0;
  manager._smokeFetchSealed = true;
  if (typeof manager.fetch !== "function") return 0;
  const originalFetch = manager.fetch.bind(manager);
  manager.fetch = async (...args) => {
    const result = await originalFetch(...args);
    sealFetchedCollection(result, onEntity);
    return result;
  };
  return 1;
}

//[Walk fetch results]
function sealFetchedCollection(result, onEntity) {
  if (!result || typeof onEntity !== "function") return;
  if (typeof result.forEach === "function") {
    result.forEach((item) => onEntity(item));
    return;
  }
  onEntity(result);
}

//[Block channel sends]
function sealChannel(channel, record) {
  if (!channel || channel._smokeSealed) return false;
  channel._smokeSealed = true;

  if (typeof channel.send === "function") {
    channel.send = async (payload) => {
      record({ target: "channel.send", channelId: channel.id, payload });
      return makeFakeMessage(channel);
    };
  }
  if (typeof channel.sendTyping === "function") {
    channel.sendTyping = async () => {
      record({ target: "channel.sendTyping", channelId: channel.id });
    };
  }

  //[Block webhook sends]
  if (channel.fetchWebhooks && !channel._smokeWebhooksSealed) {
    channel._smokeWebhooksSealed = true;
    const original = channel.fetchWebhooks.bind(channel);
    channel.fetchWebhooks = async (...args) => {
      const hooks = await original(...args);
      sealFetchedCollection(hooks, (hook) => sealWebhook(hook, record));
      return hooks;
    };
  }

  sealMessageManager(channel.messages, record);
  return true;
}

//[Block webhook mutations]
function sealWebhook(webhook, record) {
  if (!webhook || webhook._smokeSealed) return;
  webhook._smokeSealed = true;
  for (const method of ["send", "edit", "delete"]) {
    if (typeof webhook[method] !== "function") continue;
    webhook[method] = async (payload) => {
      record({ target: `webhook.${method}`, webhookId: webhook.id, payload });
      if (method === "send") return makeFakeMessage(webhook.channel ?? null);
      if (method === "delete") return undefined;
      return webhook;
    };
  }
}

//[Block message manager]
function sealMessageManager(manager, record) {
  if (!manager || manager._smokeSealed) return;
  manager._smokeSealed = true;

  if (typeof manager.fetch === "function") {
    const originalFetch = manager.fetch.bind(manager);
    manager.fetch = async (...args) => {
      const result = await originalFetch(...args);
      sealFetchedMessages(result, record);
      return result;
    };
  }

  if (typeof manager.delete === "function") {
    manager.delete = async (...args) => {
      record({ target: "messages.delete", args: summarizeArgs(args) });
      return undefined;
    };
  }
}

//[Seal messages after fetch]
function sealFetchedMessages(result, record) {
  if (!result) return;
  if (typeof result.forEach === "function") {
    result.forEach((message) => sealMessage(message, record));
    return;
  }
  sealMessage(result, record);
}

//[Block message mutations]
function sealMessage(message, record) {
  if (!message || message._smokeSealed) return false;
  message._smokeSealed = true;

  const wrap = (method) => {
    if (typeof message[method] !== "function") return;
    message[method] = async (payload) => {
      record({ target: `message.${method}`, messageId: message.id, payload });
      if (method === "delete") return undefined;
      if (method === "reply") return makeFakeMessage(message.channel);
      if (method === "startThread") return makeFakeChannel(message.guild, { name: "sealed-thread" });
      return message;
    };
  };
  wrap("reply");
  wrap("edit");
  wrap("react");
  wrap("delete");
  wrap("startThread");
  wrap("pin");
  wrap("unpin");
  wrap("suppressEmbeds");
  return true;
}

//[Block user DMs]
function sealUser(user, record) {
  if (!user || user._smokeSealed) return false;
  user._smokeSealed = true;
  if (typeof user.send === "function") {
    user.send = async (payload) => {
      record({ target: "user.send", userId: user.id, payload });
      return makeFakeMessage(null);
    };
  }
  return true;
}

//[Block member mutations]
function sealMember(member, record) {
  if (!member || member._smokeMemberSealed) return false;
  member._smokeMemberSealed = true;
  if (member.user) sealUser(member.user, record);
  return true;
}

//[Mark role as sealed]
function sealRoleInstance(role, record) {
  if (!role || role._smokeRoleSealed) return false;
  role._smokeRoleSealed = true;
  return true;
}

module.exports = { sealDiscordOutbound, makeFakeMessage, nextFakeSnowflake };
