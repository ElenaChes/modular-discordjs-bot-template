//[Imports]
const { PermissionsBitField } = require("discord.js");
const labels = require("../../config/labels");
//[Permissions map]
let userRoleMap = {}; //{ role: [user IDs] }
let guildRoleMap = {}; //{ role: [guild IDs] }
let aboutIDList = []; //[user IDs]

module.exports = ({ client, utilsLib, info }) => {
  //[Refresh IDs map]
  utilsLib.refreshRoleMap = (IDs) => {
    if (!IDs?.length) return;
    userRoleMap = {};
    guildRoleMap = {};
    aboutIDList = [];

    for (const entry of IDs) {
      const { idType, value, roles, listInAbout } = entry;
      if (!roles?.length || idType === "other") continue; //only process "user"/"guild" that have roles
      const userType = idType === "user";
      if (userType && listInAbout) aboutIDList.push(value); //add to "owners" list in about command
      for (const role of roles) {
        const targetMap = userType ? userRoleMap : guildRoleMap;
        if (!targetMap[role]) targetMap[role] = [];
        targetMap[role].push(value);
      }
    }
    //ownerRole bypasses all user roles
    const ownerIDs = userRoleMap[labels.ownerRole] ?? [];
    for (const role of Object.keys(userRoleMap)) {
      if (role !== labels.ownerRole) userRoleMap[role] = [...new Set([...userRoleMap[role], ...ownerIDs])];
    }

    //homeRole bypasses all other guild roles
    const homeGuilds = guildRoleMap[labels.homeRole] ?? [];
    for (const role of Object.keys(guildRoleMap)) {
      if (role !== labels.homeRole) guildRoleMap[role] = [...new Set([...guildRoleMap[role], ...homeGuilds])];
    }
  };
  utilsLib.isValidUserRole = (role) => !!userRoleMap[role];
  utilsLib.isValidGuildRole = (role) => !!guildRoleMap[role];

  //[Checks user permissions]
  utilsLib.checkAccess = (userID, role) => userRoleMap[role]?.includes(userID) ?? false;
  utilsLib.checkOwnerAccess = (userID) => utilsLib.checkAccess(userID, labels.ownerRole);
  utilsLib.getAboutIDList = () => aboutIDList;

  //[Fetch user from user ID]
  utilsLib.fetchUser = async (userID) => await client.users.fetch(userID).catch(() => null);
  //[Get member from interaction or guild]
  utilsLib.fetchMember = async (userID, { interaction, guild = interaction?.guild } = {}) => {
    if (!guild) return null;
    return await guild.members.fetch(userID).catch(() => null);
  };
  //[Get channel]
  utilsLib.fetchChannel = async (channelID) => await client.channels.fetch(channelID).catch(() => null);
  //[Get message from channel or channelID]
  utilsLib.fetchMessage = async (messageID, { channel, channelID } = {}) => {
    if (!channel && channelID) channel = await utilsLib.fetchChannel(channelID);
    if (!channel) return null;
    return await channel.messages.fetch(messageID).catch(() => null);
  };
  //[Get member's roles]
  utilsLib.fetchMemberRoles = async (member) => {
    if (!member?.guild) return [];
    const freshMember = await utilsLib.fetchMember(member.id, { guild: member.guild });
    if (!freshMember?.roles) return [];
    return [...freshMember.roles.cache.values()]; //cashe is fresh
  };
  //[Get a role from a member by name or id]
  utilsLib.fetchMemberRole = async (member, { name, id } = {}) => {
    const roles = await utilsLib.fetchMemberRoles(member);
    if (id) return roles.find((role) => role.id === id) ?? null;
    if (name) return roles.find((role) => role.name === name) ?? null;
    return null;
  };
  //[Get a role from a guild by name or id]
  utilsLib.fetchGuildRole = async (guild, { name, id } = {}) => {
    if (!guild) return null;
    if (id) return await guild.roles.fetch(id).catch(() => null);
    if (name) {
      await guild.roles.fetch().catch(() => null);
      return guild.roles.cache.find((role) => role.name === name) ?? null;
    }
    return null;
  };

  //[Discord permission on a guild member] - flagKey is a key of PermissionsBitField.Flags or a flag bigint
  utilsLib.checkUserPerms = (member, flagKey) => {
    if (!member?.permissions) return false;
    const bit = ["bigint", "number"].includes(typeof flagKey) ? flagKey : PermissionsBitField.Flags[flagKey];
    if (bit == null) return false;
    return member.permissions.has(bit);
  };

  //[Check guild permissions]
  utilsLib.checkGuild = (guildID, role) => guildRoleMap[role]?.includes(guildID) ?? false;
  utilsLib.checkHomeGuild = (guildID) => utilsLib.checkGuild(guildID, labels.homeRole);

  //[Checks if bot has the "extra" role]
  utilsLib.hasExtraInGuild = (guild) =>
    !!(info.extraRole && guild.members.me.roles.cache.find(({ name }) => name === info.extraRole));

  //[Checks if guild has someone with a role]
  utilsLib.guildHasRoleUsers = async (guild, role) => {
    const roleUsers = userRoleMap[role] ?? [];
    for (const userID of roleUsers) {
      const member = await utilsLib.fetchMember(userID, { guild });
      if (member) return true;
    }
    return false;
  };
  utilsLib.guildHasOwners = async (guild) => await utilsLib.guildHasRoleUsers(guild, labels.ownerRole);

  //[Check bot is test and in home guild]
  utilsLib.checkTestBotGuild = (guild) => utilsLib.isTestBot() && utilsLib.checkHomeGuild(guild?.id);
};
