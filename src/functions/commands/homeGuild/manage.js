//[Imports]
const { ActivityType } = require("discord.js");
const { ACTIVITY_LABELS, STATUS_LABELS, STATE_CONFIG } = require("../../../config/constants");
//[Variables]
const reloadCooldown = { time: 10, unit: "minutes" }; //cool-down on [/manage commands reload]

module.exports = ({ utilsLib, commandsLib, runtimeLib: { wrapWithCatch }, runtimeLib, info }) => {
  //[/manage commands loaded]
  commandsLib.manageCommandsLoaded = wrapWithCatch(
    async function manageCommandsLoaded(interaction) {
      const logs = await runtimeLib.registerCommands();
      const msg = `Here's what I loaded last time:\n${utilsLib.ansiBlock(logs)}`;

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't find my loaded commands.", fileName: __filename },
  );
  //[/manage commands reload]
  commandsLib.manageCommandsReload = wrapWithCatch(
    async function manageCommandsReload(interaction) {
      const profile = await runtimeLib.findBotProfile();
      const cooldownMs = utilsLib.timeToMilliseconds(reloadCooldown.time, reloadCooldown.unit);
      const nextLoad = new Date(profile.loadCommandsTime.getTime() + cooldownMs);
      const now = new Date();
      //[Cooldown didn't pass]
      if (now < nextLoad) {
        const readyTime = utilsLib.unixFormat("relative", { date: nextLoad });
        return await interaction.editReply(`Can't load commands, I loaded my commands recently...\nTry again ${readyTime}.`);
      }
      //[Reload]
      const logs = await runtimeLib.registerCommands(true);
      const msg = `Done!\n${utilsLib.ansiBlock(logs)}`;
      await runtimeLib.updateLoadCmdTime();

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't reload my commands.", fileName: __filename },
  );

  //[/manage database export]
  commandsLib.manageDatabaseExport = wrapWithCatch(
    async function manageDatabaseExport(interaction) {
      const schema = interaction.options.getString("schema");
      let schemasInfo = [];
      //single schema
      if (schema) {
        const schemaInfo = utilsLib.getSchemaInfo(schema);
        if (schemaInfo.error) return await interaction.editReply(schemaInfo.error);
        schemasInfo.push(schemaInfo);
      }
      //all schemas
      else schemasInfo = info.schemaNames;

      //[Get data]
      const getters = {
        access: runtimeLib.findAllAccess,
        profile: runtimeLib.findAllProfiles,
      };
      const errors = [];
      let files = [];
      for (const { value } of schemasInfo) {
        if (!(value in getters)) {
          errors.push(`Unknown schema: ${value}`);
          continue;
        }
        const data = await getters[value]();
        const attachment = utilsLib.makeJSONAttachment(data, `bot.${value}`);
        files.push(attachment);
      }
      files = files.filter(Boolean);
      const errorText = errors.length ? `\n> Errors:\n${errors.join("\n> ")}` : "";

      //[Reply]
      const content = files.length ? `Here's my data:${errorText}` : `No data found to export.${errorText}`;
      await utilsLib.sendWithEphemeralToggle(interaction, { content, files });
    },
    { errorMsg: "Couldn't find my data.", fileName: __filename },
  );
  //[/manage database reload]
  commandsLib.manageDatabaseReload = wrapWithCatch(
    async function manageDatabaseReload(interaction) {
      const schema = interaction.options.getString("schema");
      const schemaInfo = utilsLib.getSchemaInfo(schema);
      if (schemaInfo.error) return await interaction.editReply(schemaInfo.error);

      //[Reload based on schema]
      let executeTime;
      switch (schemaInfo.value) {
        case "access":
          executeTime = await runtimeLib.loadAccess();
          break;
        default:
          executeTime = await runtimeLib.loadDatabase(schemaInfo.value);
          break;
      }
      if (!executeTime) return await interaction.editReply(`Couldn't reload data from \`${schemaInfo.name}\`.`);

      //[Reply]
      const msg = `Reloaded data from \`${schemaInfo.name}\`.\nLoad time: \`${executeTime}\`.`;
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't reload my database.", fileName: __filename },
  );

  //[/manage extra check]
  commandsLib.manageExtraCheck = wrapWithCatch(
    async function manageExtraCheck(interaction) {
      let msg;
      if (info.extraRole) msg = `My extra role should be called "${info.extraRole}".`;
      else {
        const commandRef = await utilsLib.fetchCommandRef("manage extra update", { guild: interaction.guild });
        msg = `I have no extra role set-up. Use ${commandRef} to set one.`;
      }

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't find my extra role.", fileName: __filename },
  );
  //[/manage extra update]
  commandsLib.manageExtraUpdate = wrapWithCatch(
    async function manageExtraUpdate(interaction) {
      const role = interaction.options.getRole("role");
      if (role && role.name === info.extraRole) {
        return await interaction.editReply(`"${info.extraRole}" is already my extra role.`);
      }

      //[Update database]
      info.extraRole = role ? role.name : null;
      await runtimeLib.updateBotProfile(role ? { extraRole: info.extraRole } : { $unset: { extraRole: 1 } });
      const msg = role ? `Extra role updated to "${info.extraRole}".` : "Removed extra role.";

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't update my extra role.", fileName: __filename },
  );

  //[/manage log-channel check]
  commandsLib.manageLogChannelCheck = wrapWithCatch(
    async function manageLogChannelCheck(interaction) {
      let msg;
      if (info.logChannel) msg = `My log channel is <#${info.logChannel}>.`;
      else {
        const commandRef = await utilsLib.fetchCommandRef("manage log-channel update", { guild: interaction.guild });
        msg = `I have no log channel set-up. Use ${commandRef} to set one.`;
      }

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't find my log channel.", fileName: __filename },
  );
  //[/manage log-channel update]
  commandsLib.manageLogChannelUpdate = wrapWithCatch(
    async function manageLogChannelUpdate(interaction) {
      const channel = interaction.options.getChannel("channel");
      if (channel && channel.id === info.logChannel) {
        return await interaction.editReply(`${channel} is already my log channel.`);
      }

      //[Update database]
      info.logChannel = channel ? channel.id : null;
      await runtimeLib.updateBotProfile(channel ? { logChannel: channel.id } : { $unset: { logChannel: 1 } });
      const msg = channel ? `Log channel updated to ${channel}.` : "Removed log channel.";

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't update my log channel.", fileName: __filename },
  );

  //[/manage presence]
  commandsLib.managePresence = wrapWithCatch(
    async function managePresence(interaction) {
      const profile = await runtimeLib.findBotProfile();
      const { activity: defaultActivity, activityType: defaultType, status: defaultStatus } = profile.presence;
      const activity = interaction.options.getString("activity") ?? defaultActivity;
      const activityType = interaction.options.getInteger("activity-type") ?? defaultType;
      const status = interaction.options.getString("status") ?? defaultStatus;
      const presence = { activity, activityType, status };

      //[Check new data]
      const refresh = activity === defaultActivity && activityType === defaultType && status === defaultStatus; //no new data
      if (!refresh) await runtimeLib.updateBotProfile({ presence });

      //[Refresh presence]
      await runtimeLib.refreshPresence(presence);
      const action = refresh ? "refreshed" : "updated";
      const activityLabel = ACTIVITY_LABELS[activityType];
      const statusLabel = STATUS_LABELS[status];
      const msg = `Presence ${action}: ${activityLabel} \`${activity}\`, ${statusLabel}.`;

      //[Reply]
      await utilsLib.sendWithEphemeralToggle(interaction, msg);
    },
    { errorMsg: "Couldn't update my presence.", fileName: __filename },
  );

  //[/manage state]
  commandsLib.manageState = wrapWithCatch(
    async function manageState(interaction) {
      const state = interaction.options.getString("state");
      const config = STATE_CONFIG[state];
      if (!config) return utilsLib.sendWithEphemeralToggle(interaction, { content: `Unknown state "${state}".` });

      let msg;
      //state already selected
      if (info.appState === state || (!info.appState && state === "active")) {
        msg = config.already;
      }
      //switching state
      else {
        info.appState = state === "active" ? null : state; //"active" -> info.appState = null
        const { activity, status } = config;
        const presence = state !== "active" ? { activityType: ActivityType.Playing, activity, status } : {};

        await runtimeLib.refreshPresence(presence);
        msg = config.success(config.activity, STATUS_LABELS[config.status]);
      }

      //[Reply or react]
      const check = state === "sleep"; //additional check
      const toggle = state !== "sleep"; //add ephemeral toggle if bot isn't asleep
      const replied = await utilsLib.replyIfNotPlain(msg, interaction, { check, toggle });
      if (!replied) interaction.message.react("👍");
    },
    { errorMsg: "Couldn't change state.", fileName: __filename },
  );
};
