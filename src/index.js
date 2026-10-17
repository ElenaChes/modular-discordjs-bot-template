//[Access to Discord]
const { Client, GatewayIntentBits, Partials } = require("discord.js");
const { Guilds, GuildMembers, GuildMessages, DirectMessages, MessageContent } = GatewayIntentBits;

//[Discord permissions]
const clientOptions = {
  intents: [Guilds, GuildMembers, GuildMessages, DirectMessages, MessageContent],
  partials: [Partials.Channel, Partials.Message, Partials.User, Partials.GuildMember],
};
module.exports = { clientOptions };
if (require.main !== module) return; //early return for smoke tests

//[Imports]
console.time("Load time");
const loadStart = new Date();
const chalk = require("chalk").default;
console.log(chalk.red("Starting bot..."));
//[Prepare files]
const bootstrap = require("./app.js");

//[Setting Discord permissions]
const client = new Client(clientOptions);

//[App flags] -> command-line arguments and env vars to customize bot behaviour
const args = process.argv.slice(2);
const isTrue = (v) => v === "1" || v === "true" || v === "yes";
const flag = (cli, env) => args.includes(cli) || isTrue(process.env[env]);

const appFlags = {
  privateRegister: flag("--private", "PRIVATE"), //only register in servers with bot's owners
  unregisterGuilds: args.includes("--delete"), //unregister all commands (except global)
  unregisterGlobal: args.includes("--delete-global"), //unregister global commands
  silent: flag("--silent", "SILENT"), //use ephemeral messages where possible
  guildOnly: flag("--guild-only", "GUILD_ONLY"), //disable global commands in DMs
  noMessages: flag("--no-messages", "NO_MESSAGES"), //disable messageCreate event (disables plain message commands)
};

//[Load app]
(async () => {
  const context = await bootstrap(client, loadStart, { appFlags });
  client.login(process.env.TOKEN);
  context.utilsLib.logTime("App", "Login");
})();
