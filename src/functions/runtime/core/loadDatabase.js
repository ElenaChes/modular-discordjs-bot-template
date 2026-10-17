//[Imports]
const AsciiTable = require("ascii-table");
//[Variables]
let errorsCount = 0;

//[Load database data]
module.exports = (context) => {
  const { utilsLib, runtimeLib, info } = context;

  //[Loader functions map]
  const schemaLoaders = {
    profile: loadProfile,
    /* Add new schemas like so:
       schemaName: loadSchemaName,
       Note: 
        if loadSchemaName returns a single object -> logs will display a ✓
        if loadSchemaName returns an array -> logs will display the length of the array
    */
  };

  //[Load data from database]
  runtimeLib.loadDatabase = async (schemaName) => {
    const { load } = context;
    const start = new Date();
    if (load) await load.accessReady;
    const actual = new Date();

    //[Run single database loader]
    if (schemaName) {
      if (!(schemaName in schemaLoaders)) {
        console.warn(`loadDatabase: no loader registered for schema "${schemaName}".`);
        return null;
      }
      const result = await runWithCatch(schemaLoaders[schemaName]); //load single schema
      if (result == null) {
        console.warn(`loadDatabase: loader for "${schemaName}" returned with an error.`);
        return null;
      }
      return utilsLib.timeDiff(start);
    }
    if (!load) return utilsLib.throwError(__filename, "Can't load the entire DB, pass a valid schemaName.");

    //[Run all database loaders]
    const schemaResults = {};
    await Promise.all(
      Object.entries(schemaLoaders).map(async ([name, load]) => {
        schemaResults[name] = (await runWithCatch(load)) ?? "x"; //update result
      }),
    );

    //[Format logs]
    const table = new AsciiTable("Database").setBorder("|", "=", "0", "0").setAlign(1, AsciiTable.CENTER);
    table.addRow("Access", load.accessResult ?? "x");
    for (const [name, result] of Object.entries(schemaResults)) {
      table.addRow(utilsLib.capitalize(name), result);
    }
    if (load.accessResult !== "✓") errorsCount++;
    table.addRow("Errors", errorsCount);

    const msg = table.toString().replaceAll(" ", "_");
    const { consoleMsg, discordMsg } = utilsLib.dualColorMsg(msg, "cyan");
    load.addLogs(discordMsg);
    console.log(consoleMsg);
    utilsLib.logTime("DB", "Handler", start, actual);
  };

  //[Wrapper for loaders]
  async function runWithCatch(loader) {
    try {
      const result = await loader();
      if (!result) return null;
      if (Array.isArray(result)) return result.length;
      return "✓";
    } catch (error) {
      await runtimeLib.handleError(error, __filename);
      errorsCount++;
    }
  }

  //[Load bot profile or create new]
  async function loadProfile() {
    const profile = await runtimeLib.findOrCreateProfile();

    info.appLabel = profile.botLabel;
    info.logChannel = profile.logChannel ?? undefined;
    info.extraRole = profile.extraRole ?? undefined;
    runtimeLib.refreshPresence(profile.presence); //refresh bot presence

    return profile;
  }
};
