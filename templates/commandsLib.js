module.exports = ({ client, utilsLib, commandsLib, runtimeLib: { wrapWithCatch }, info: { color }, info }) => {
  //[/commandName]
  commandsLib.commandName = wrapWithCatch(
    async function commandName(interaction) {
      //command logic...
    },
    { errorMsg: "Custom user friendly error.", fileName: __filename },
  );
};
