//[Imports]
const { Events } = require("discord.js");
const { createCommandContext } = require("../../commandContext/");
const { CONTEXT_ORIGINS } = require("../../config/constants.js");

//[messageCreate]: Runs when users send messages in chat
module.exports = {
  name: Events.MessageCreate,
  async execute(message, context) {
    const { info: { appFlags, reactToMentions, emojiReactions }, utilsLib } = context; //prettier-ignore
    //[Guards]
    if (appFlags.noMessages) return; //plain message commands disabled
    if (!checkValidMessage(message, context)) return;

    //[Bot mentions checks]
    const { botMentioned, botRoleMentioned } = utilsLib.checkBotMentions(message); //useful for reacting to pings

    //[Parse & execute commands]
    let commandContext;

    //[Check if help command was run]
    const helpCommand = utilsLib.parseHelpCommand(message, botMentioned);
    if (helpCommand) commandContext = createCommandContext(CONTEXT_ORIGINS.HelpMessageCreate, message, context, helpCommand);

    //[Check if command was run]
    if (!commandContext) {
      const parsedCommand = utilsLib.parseCommand(message, botMentioned);
      if (parsedCommand) commandContext = createCommandContext(CONTEXT_ORIGINS.MessageCreate, message, context, parsedCommand);
    }

    //[Execute command]
    if (commandContext) {
      const command = await commandContext.getCommand();
      if (command?.execute) return command.execute(commandContext);
    }

    //bot is asleep/in maintenance
    if (utilsLib.isBotMaintenance()) return;

    //[React to mentions]
    if (reactToMentions && (botMentioned || botRoleMentioned)) {
      await emojiReact(message, emojiReactions);
    }

    //other messageCreate logic...
  },
};

//[Guards]
function checkValidMessage(message, context) {
  return (
    message && //message exists
    !message.author?.bot && //author isn't a bot
    !message.reference && //message isn't a reply
    !message.interaction && //message isn't an interaction
    context.appLoaded //bot fully loaded
  );
}

//[React to mentions]
async function emojiReact(message, emojiReactions = []) {
  try {
    if (!emojiReactions.length) return;
    const index = Math.floor(Math.random() * emojiReactions.length);
    await message.react(emojiReactions[index]);
  } catch {} //couldn't react
}
