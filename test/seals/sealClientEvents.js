//[Imports]
const { Events, MessageFlags } = require("discord.js");
//[Variables]
const TESTING_REPLY = "Bot is under test and is not accepting interactions.";

//[Block live client events]
function sealClientEvents(client, context) {
  const eventNames = Object.values(Events);
  for (const eventName of eventNames) {
    client.removeAllListeners(eventName);
    client.on(eventName, wrapAsInert(eventName, null, context));
  }

  //[Patch on/once]
  const origOn = client.on.bind(client);
  const origOnce = client.once.bind(client);
  client.on = (event, listener) => origOn(event, wrapAsInert(event, listener, context));
  client.once = (event, listener) => origOnce(event, wrapAsInert(event, listener, context));

  return eventNames.length;
}

//[No-op event listener]
function wrapAsInert(eventName, _listener, context) {
  return async (...args) => {
    switch (eventName) {
      case Events.InteractionCreate:
        return replyTestingInteraction(args[0]);
      case Events.Error:
        console.error("[test] client error:", args[0]);
        return;
      case Events.Warn:
        console.warn("[test] client warn:", args[0]);
        return;
      case Events.Debug:
        return; //silent
      case Events.Invalidated:
        console.error("[test] client invalidated - aborting smoke run");
        if (context?._abortTesting) context._abortTesting(new Error("Discord client invalidated during testing"));
        return;
      default:
        return; //hard no-op
    }
  };
}

//[Ephemeral under-test reply]
async function replyTestingInteraction(interaction) {
  try {
    if (!interaction || !("reply" in interaction)) return;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: TESTING_REPLY, flags: MessageFlags.Ephemeral }).catch(() => null);
      return;
    }
    await interaction.reply({ content: TESTING_REPLY, flags: MessageFlags.Ephemeral }).catch(() => null);
  } catch {
    //swallow
  }
}

module.exports = { sealClientEvents, TESTING_REPLY };
