//[Imports]
const chalk = require("chalk").default;
const { ActivityType, PresenceUpdateStatus } = require("discord.js");

//[Event: clientReady]
async function runTestingReady(client, context) {
  const { utilsLib, runtimeLib, info, load } = context;
  utilsLib.logTime("App", "Ready");

  await runtimeLib.loadDatabase();
  await load.handlersReady;

  //[Presence for the smoke run]
  info.appState = "sleep";
  client.user.setPresence({
    activities: [{ name: "[testing]", type: ActivityType.Playing }],
    status: PresenceUpdateStatus.DoNotDisturb,
  });

  const fullBotName = info.version ? `${client.user.tag} v${info.version}` : client.user.tag;
  console.log(`${chalk.cyan("[Test]")} ${chalk.white(`Logged in as ${fullBotName}.`)}`);
}

module.exports = { runTestingReady };
