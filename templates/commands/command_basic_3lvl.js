//[Imports]
const { SlashCommandBuilder } = require("discord.js");
//[Variables]
const hidden = true; //ephemeral replies?
const access = ""; //"admin"/"owner"/other custom roles

//[/<COMMAND>]: command
module.exports = ({ utilsLib /*, client, info, etc... */ }) => ({
  data: new SlashCommandBuilder()
    .setName("<COMMAND>")
    .setDescription("<DESCRIPTION>")
    //[/<COMMAND> <SUBGROUP>]: group
    .addSubcommandGroup((subcommand) =>
      subcommand
        .setName("<SUBGROUP>")
        .setDescription("<SUBGROUP DESC>")
        //[/<COMMAND> <SUBGROUP> <SUBCOMMAND>]: command
        .addSubcommand((subcommand) => subcommand.setName("<SUBCOMMAND>").setDescription("<SUBCOMMAND DESC>")),
    ),

  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused()?.toLowerCase() ?? "";

    //autocomplete logic (conditional filtering, adding choices, etc)
    const availableChoices = [
      //options for autocomplete...
    ];

    //[Filter as user types]
    const suggestions = utilsLib.filterOptions(availableChoices, focusedValue /*, { max: 25 }*/);
    await interaction.respond(suggestions);
  },
  async execute(commandContext) {
    await commandContext.runCommand(access, hidden); //add { defer: true } to defer
  },
});
