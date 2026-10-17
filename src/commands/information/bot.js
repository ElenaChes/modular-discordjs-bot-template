//[Imports]
const { SlashCommandBuilder } = require("discord.js");
//[Variables]
const hidden = false;
const access = "";

//[/bot]: command
module.exports = ({ utilsLib }) => ({
  data: new SlashCommandBuilder()
    .setName("bot")
    .setDescription("Bot's information.")
    //[/bot about]: command
    .addSubcommand((subcommand) => subcommand.setName("about").setDescription("About the bot."))

    //[/bot commands]: command
    .addSubcommand((subcommand) =>
      subcommand
        .setName("commands")
        .setDescription("Bot's commands.")
        .addStringOption((option) =>
          option.setName("category").setDescription("What command category to display.").setRequired(false).setAutocomplete(true),
        ),
    )
    //[/bot ping]: command
    .addSubcommand((subcommand) => subcommand.setName("ping").setDescription("Check bot's ping.")),

  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused()?.toLowerCase() ?? "";

    //[Command categories registered in guild]
    const categories = await utilsLib.getCmdCategories(interaction.guild);
    const availableChoices = [{ name: "All categories", value: "all" }, ...categories];

    //[Filter as user types]
    const suggestions = utilsLib.filterOptions(availableChoices, focusedValue);
    await interaction.respond(suggestions);
  },
  async execute(commandContext) {
    const deferAndSave = commandContext.subcommand === "ping";
    await commandContext.runCommand(access, hidden, deferAndSave ? { defer: true, saveMessage: true } : {});
  },
});
