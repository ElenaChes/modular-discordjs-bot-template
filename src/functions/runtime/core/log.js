module.exports = ({ utilsLib, runtimeLib, info }) => {
  //[Notify when something changes]
  runtimeLib.handleLog = async ({ consoleMsg, discordMsg } = {}) => {
    try {
      if (!consoleMsg && !discordMsg) {
        return utilsLib.throwError(__filename, "No message received, pass a consoleMsg and/or a discordMsg.");
      }

      //[Print log]
      if (consoleMsg) console.log(consoleMsg);

      //[Log in discord]
      if (info.appFlags?.testing) return; //skip discord log spam during smoke tests
      if (!info.logChannel) return;
      const logChannel = await utilsLib.fetchChannel(info.logChannel);
      if (!logChannel) return;
      await logChannel.send(utilsLib.ansiBlock(discordMsg || consoleMsg));
    } catch (error) {
      console.error(error);
    }
  };
};
