//[Require bot ping]
const REQUIRE_MENTION = true; //plain message commands require @Bot ping? (DMs always count as ping)

//[Regex building blocks]
const NAME_FORMAT = "[a-z0-9]+(?:-[a-z0-9]+)*"; //valid command names
const NAME_SEPARATOR = "."; //"name1.name2" -> ["name1", "name2"]
const ARGS_SEPARATOR = ","; //"arg1, arg2" -> ["arg1", "arg2"]

const CHAINED_NAMES = `(?<commandPart>${NAME_FORMAT}(?:\\.${NAME_FORMAT})*)`; //name1.name2.name3
const CHAINED_ARGS = "(?<argsPart>[^)]*)"; //allow any char except )

const HELP_BODY = `help\\(${CHAINED_NAMES}\\);?`;
const COMMAND_BODY = `${CHAINED_NAMES}\\(${CHAINED_ARGS}\\);?`;

const HELP_FORMAT_REGEX = new RegExp(HELP_BODY); //help call anywhere in the message
const COMMAND_FORMAT_REGEX = new RegExp(COMMAND_BODY); //command call anywhere in the message
/*Message commands behaviours:
"help(command.subgroup.subcommand)" -> list arguments that /<command> <subgroup> <subcommand> requires
"command.subgroup.subcommand(1, 2, ...)" -> /<command> <subgroup> <subcommand> (option1 = 1, option2 = 2, ...)

With REQUIRE_MENTION, a guild message must be exactly ping + command (any order)
"<@botId> command.subcommand(1, 2, ...)" or "command.subcommand(1, 2, ...) <@botId>"
DMs always allow bare command or ping + command
With REQUIRE_MENTION off, bare command or ping + command both work everywhere
Note: pings inside args do not count
*/

module.exports = ({ client, utilsLib, runtimeLib, commandsLib }) => {
  //[Exact bot user ping pattern]
  const botPingRegex = () => new RegExp(`^<@!?${client.user.id}>$`);

  //[Get botMentioned & botRoleMentioned]
  utilsLib.checkBotMentions = (message) => {
    const botMentioned = message.mentions.users.has(client.user.id);
    const me = message.guild?.members.me;
    const botRoleMentioned = !!(me && message.mentions.roles.some((role) => me.roles.cache.has(role.id)));
    return { botMentioned, botRoleMentioned };
  };

  //[Parse if message is a help command call]
  utilsLib.parseHelpCommand = (message, botMentioned, { ignoreRequireMention = false } = {}) => {
    const stripHelp = (content) => stripCommandLike(content, HELP_FORMAT_REGEX, botMentioned);
    const match = matchBody(message, stripHelp, botMentioned, ignoreRequireMention);
    if (!match?.groups) return;

    const commandNames = splitBySeparator(match.groups.commandPart, NAME_SEPARATOR);
    return { commandNames };
  };
  //[Parse if message is a command call]
  utilsLib.parseCommand = (message, botMentioned, { ignoreRequireMention = false } = {}) => {
    const stripCommand = (content) => stripCommandLike(content, COMMAND_FORMAT_REGEX, botMentioned);
    const match = matchBody(message, stripCommand, botMentioned, ignoreRequireMention);
    if (!match?.groups) return;

    const { commandPart, argsPart } = match.groups;
    const commandNames = splitBySeparator(commandPart, NAME_SEPARATOR);
    const args = splitBySeparator(argsPart, ARGS_SEPARATOR);
    return { commandNames, args };
  };
  function splitBySeparator(content, separator) {
    return content
      ? content
          .split(separator)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  }

  //[Match help/command body in a message]
  function matchBody(message, stripFunction, botMentioned, ignoreRequireMention) {
    if (!message?.content) return null;

    const mustBeAddressed = REQUIRE_MENTION && message.guild && !ignoreRequireMention;
    if (mustBeAddressed && !botMentioned) return null;

    const { match, mentionedInMessage } = stripFunction(message.content);
    if (!match) return null; //not a command
    if (mustBeAddressed) {
      if (mentionedInMessage) return match; //mention found
      return null; //mention not found
    }
    return match;
  }

  //[Find command-like text] - valid remainder is empty or exact bot ping
  function stripCommandLike(content, findRegex, botMentioned) {
    const match = content.match(findRegex);
    if (!match) return { mentionedInMessage: false };

    const remainder = (content.slice(0, match.index) + content.slice(match.index + match[0].length)).trim();
    if (botMentioned && botPingRegex().test(remainder)) {
      //remainder is exactly <@botId>
      return { match, mentionedInMessage: true };
    }
    if (!remainder) {
      //remainder is empty (no mention)
      return { match, mentionedInMessage: false };
    }
    //junk text besides the command
    return { mentionedInMessage: false };
  }

  //[Parse slash command name]
  function getSlashCommandName(interaction) {
    if (!interaction || !interaction.isChatInputCommand?.()) return interaction.commandName ?? null;
    const { commandName, options } = interaction;
    const subcommandGroup = options?.getSubcommandGroup(false);
    const subcommand = options?.getSubcommand(false);
    return [commandName, subcommandGroup, subcommand].filter(Boolean).join(" ") ?? null;
  }

  //[Find which command produced a bot reply - slash reply or plain reply chain]
  utilsLib.getMessageCommandName = async (message) => {
    if (!message) return null;
    if (message.interaction) return getSlashCommandName(message.interaction);
    if (message.reference?.messageId) {
      try {
        const refMsg = await message.fetchReference();
        const parsed = utilsLib.parseCommand(refMsg, true, { ignoreRequireMention: true });
        if (parsed?.commandNames?.length) return parsed.commandNames.join(" ");
      } catch {} //referenced message deleted or inaccessible
    }
    return null;
  };

  //[Map name segments to commandsLib camelCase function]
  utilsLib.getCommandsLibFuncName = (nameParts) => {
    const [name1, name2, name3] = nameParts.slice(0, 3);
    let functionName = "";
    if (name1) functionName += name1.charAt(0) + utilsLib.capitalize(name1).slice(1);
    if (name2) functionName += utilsLib.capitalize(name2);
    if (name3) functionName += utilsLib.capitalize(name3);
    return functionName;
  };

  //[Fetch clickable slash command mention]
  utilsLib.fetchCommandRef = async (fullName, { guild, fallback = true } = {}) => {
    const fallbackResult = fallback ? `\`/${fullName}\`` : null;
    const [name, ...rest] = fullName.split(" ");

    const id = await runtimeLib.fetchCommandID(name, guild);
    if (!id) return fallbackResult;

    const functionName = utilsLib.getCommandsLibFuncName([name, ...rest]);
    if (!commandsLib[functionName]) return fallbackResult;

    return `</${fullName}:${id}>`;
  };

  //[Swap [/fullName], [`/fullName`], [__`/fullName`__] for clickable refs]
  const COMMAND_REF_REGEX = new RegExp(`\\[(?:__)?\`?/(${NAME_FORMAT}(?: ${NAME_FORMAT})*)\`?(?:__)?\\]`, "g");
  utilsLib.replaceCommandRefs = async (text, guild) => {
    if (typeof text !== "string" || !text) return text;

    let result = text;
    for (const match of text.matchAll(COMMAND_REF_REGEX)) {
      const [marker, fullName] = match;
      const ref = await utilsLib.fetchCommandRef(fullName, { guild, fallback: false });
      if (ref) result = result.replaceAll(marker, ref);
    }
    return result;
  };
};
