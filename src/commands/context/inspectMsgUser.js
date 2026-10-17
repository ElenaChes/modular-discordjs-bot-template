//[Imports]
const { ContextMenuCommandBuilder, ApplicationCommandType } = require("discord.js");
//[Variables]
const type = ApplicationCommandType.Message;
const hidden = true;
const access = "";

//[Inspect msg user]: command
module.exports = ({}) => ({
  data: new ContextMenuCommandBuilder().setName("Inspect msg user").setType(type),

  async execute(commandContext) {
    await commandContext //
      .setCommandLogic("inspectMsgUser")
      .runCommand(access, hidden);
  },
});
