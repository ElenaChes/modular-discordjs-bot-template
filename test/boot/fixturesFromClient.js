//[Imports]
const mongoose = require("mongoose");
const { ChannelType } = require("discord.js");
const labels = require("../../src/config/labels");

//[Build live fixtures]
async function buildFixturesFromClient(context, testData = {}) {
  const { client, utilsLib, info } = context;

  //[Get user ID] - config override, else get owner
  const userId = testData?.userId || (await getOwnerId(utilsLib));
  if (!userId) {
    const msg =
      "Access needs at least one owner (user with owner role) to run tests, or set testData.userId in test/config.json.";
    throw new Error(msg);
  }

  //[Get user]
  const user = await utilsLib.fetchUser(userId);
  if (!user) throw new Error(`Could not fetch user ${userId}.`);

  //[Get guild] - config override, else prefer home guild
  const guild = await getGuild(client, utilsLib, testData);

  //[Get member]
  const member = await utilsLib.fetchMember(userId, { guild });

  //[Get channel] - config override, else prefer profile logChannel, then any text channel
  const channel = await getChannel(guild, info, utilsLib, testData);
  if (!channel) throw new Error(`No text channel found in guild ${guild.name}.`);

  //[Get message] - config override, else latest in that channel
  let message = await getMessage(channel, utilsLib, testData);
  if (message) message = prepareSmokeMessage(message, client, utilsLib); //reshape for smoke checks

  //[Get role] - config override, else @everyone
  const role = await getRole(guild, testData);

  //[Get other entities] - config or distinct auto-pick, else fall back to primary
  const otherUser = await getOtherUser(guild, utilsLib, testData, user);
  const otherMember = otherUser ? await utilsLib.fetchMember(otherUser.id, { guild }).catch(() => null) : null;
  const otherChannel = await getOtherChannel(guild, utilsLib, testData, channel);
  const otherRole = await getOtherRole(guild, testData, role);

  return {
    user,
    member,
    otherUser: otherUser ?? user,
    otherMember: otherMember ?? member,
    guild,
    channel,
    otherChannel: otherChannel ?? channel,
    message,
    role,
    otherRole: otherRole ?? role ?? guild.roles?.everyone ?? null,
    ownerId: userId,
  };
}

//[Stub message for smoke tests]
function prepareSmokeMessage(message, client, utilsLib) {
  if (!message || !client?.user) return message;

  try {
    Object.defineProperty(message, "author", { value: client.user, configurable: true, enumerable: true, writable: true });
  } catch {
    try {
      message.author = client.user;
    } catch {
      //leave original author if discord.js blocks both
    }
  }

  const stubEmbed = utilsLib.makeEmbed({ title: "Smoke test", desc: "Stub embed for smoke tests." });
  try {
    Object.defineProperty(message, "embeds", { value: [stubEmbed], configurable: true, enumerable: true, writable: true });
  } catch {
    try {
      message.embeds = [stubEmbed];
    } catch {
      //leave original embeds if discord.js blocks both
    }
  }

  return message;
}

//[Get guild]
async function getGuild(client, utilsLib, testData) {
  //try config override
  if (testData?.guildId) {
    const guildId = testData.guildId;
    const guild = client.guilds.cache.get(guildId) ?? (await client.guilds.fetch(guildId).catch(() => null));
    if (!guild) {
      throw new Error(`Configured guildId ${guildId} not found - is the bot in that guild?`);
    }
    return guild;
  }

  //otherwise get home guild
  const guilds = Array.from(client.guilds.cache.values());
  if (!guilds.length) throw new Error("Bot is in no guilds - join a server before running tests.");
  return guilds.find((g) => utilsLib.checkHomeGuild(g.id)) ?? guilds[0];
}

//[Get channel]
async function getChannel(guild, info, utilsLib, testData) {
  //try config override
  if (testData?.channelId) {
    const channelId = testData.channelId;
    const channel = guild.channels.cache.get(channelId) ?? (await utilsLib.fetchChannel(channelId).catch(() => null));
    if (!channel?.isTextBased?.()) {
      throw new Error(`Configured channelId ${channelId} not found or is not a text channel.`);
    }
    return channel;
  }

  //try profile log channel
  if (info.logChannel) {
    const logChannel =
      guild.channels.cache.get(info.logChannel) ?? (await utilsLib.fetchChannel(info.logChannel).catch(() => null));
    if (logChannel?.isTextBased?.()) return logChannel;
  }

  //otherwise get first found text channel
  return (
    guild.channels.cache.find((c) => c.isTextBased?.() && c.type === ChannelType.GuildText) ??
    guild.channels.cache.find((c) => c.isTextBased?.()) ??
    null
  );
}

//[Get other channel]
async function getOtherChannel(guild, utilsLib, testData, primary) {
  //try config override
  if (testData?.otherChannelId) {
    const channelId = testData.otherChannelId;
    const channel = guild.channels.cache.get(channelId) ?? (await utilsLib.fetchChannel(channelId).catch(() => null));
    if (!channel?.isTextBased?.()) {
      throw new Error(`Configured otherChannelId ${channelId} not found or is not a text channel.`);
    }
    return channel;
  }

  //otherwise try to get distinct text channel from primary
  if (!guild?.channels?.cache || !primary) return null;
  return (
    guild.channels.cache.find((c) => c.id !== primary.id && c.isTextBased?.() && c.type === ChannelType.GuildText) ??
    guild.channels.cache.find((c) => c.id !== primary.id && c.isTextBased?.()) ??
    null
  );
}

//[Get message]
async function getMessage(channel, utilsLib, testData) {
  //try config override
  if (testData?.messageId) {
    const messageId = testData.messageId;
    const message = await utilsLib.fetchMessage(messageId, { channel });
    if (!message) {
      throw new Error(`Configured messageId ${messageId} not found in channel ${channel.id}.`);
    }
    return message;
  }

  //otherwise get latest message in channel
  if (!channel.messages) return null;
  try {
    const messages = await channel.messages.fetch({ limit: 1 });
    return messages.first() ?? null;
  } catch {
    return null;
  }
}

//[Get role]
async function getRole(guild, testData) {
  //try config override
  if (testData?.roleId) {
    const roleId = testData.roleId;
    const role = guild.roles.cache.get(roleId) ?? (await guild.roles.fetch(roleId).catch(() => null));
    if (!role) {
      throw new Error(`Configured roleId ${roleId} not found in guild ${guild.name}.`);
    }
    return role;
  }
  //otherwise get @everyone fallback
  return guild.roles?.everyone ?? null;
}

//[Get other role]
async function getOtherRole(guild, testData, primary) {
  //try config override
  if (testData?.otherRoleId) {
    const roleId = testData.otherRoleId;
    const role = guild.roles.cache.get(roleId) ?? (await guild.roles.fetch(roleId).catch(() => null));
    if (!role) {
      throw new Error(`Configured otherRoleId ${roleId} not found in guild ${guild.name}.`);
    }
    return role;
  }

  //otherwise try to get distinct non-everyone role
  const primaryId = primary?.id;
  const everyoneId = guild.id;
  return (
    guild.roles.cache.find((r) => r.id !== primaryId && r.id !== everyoneId && !r.managed) ??
    guild.roles.cache.find((r) => r.id !== primaryId && r.id !== everyoneId) ??
    guild.roles.cache.find((r) => r.id !== primaryId) ??
    null
  );
}

//[Get other user]
async function getOtherUser(guild, utilsLib, testData, primary) {
  //try config override
  if (testData?.otherUserId) {
    const userId = testData.otherUserId;
    const user = await utilsLib.fetchUser(userId);
    if (!user) throw new Error(`Configured otherUserId ${userId} not found.`);
    return user;
  }

  //try to get another cached member
  const otherMember =
    guild.members.cache.find((m) => m.id !== primary.id && !m.user?.bot) ?? guild.members.cache.find((m) => m.id !== primary.id);
  if (otherMember?.user) return otherMember.user;

  //otherwise get bot user
  const botUser = guild.client?.user;
  if (botUser && botUser.id !== primary.id) return botUser;
  return null;
}

//[Get owner ID]
async function getOwnerId(utilsLib) {
  //try about list first
  const aboutIDs = utilsLib.getAboutIDList?.() ?? [];
  if (aboutIDs[0]) return aboutIDs[0];

  //otherwise try Access document
  try {
    const Access = mongoose.model("Access");
    const accessDoc = await Access.findOne().lean();
    const ownerEntry = accessDoc?.IDs?.find((e) => e.idType === "user" && e.roles?.includes(labels.ownerRole));
    return ownerEntry?.value ?? null;
  } catch {
    return null;
  }
}

module.exports = { buildFixturesFromClient, prepareSmokeMessage };
