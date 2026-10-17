//[Access to database]
const mongoose = require("mongoose");
const Access = mongoose.model("Access");

module.exports = (context) => {
  const { utilsLib, runtimeLib, info } = context;
  //[Load access information into "info"]
  runtimeLib.loadAccess = async () => {
    const { appLoaded, load } = context;
    const start = new Date();
    if (!appLoaded && load) await load.dbReady; //wait for handler
    const actual = new Date();
    const success = await loadAccessFields();

    //[Bot loading]
    if (!appLoaded && load) {
      load.accessResult = success ? "✓" : "x"; //to display later
      utilsLib.logTime("Access", "Handler", start, actual);
    }
    //[Bot already online]
    if (!success) return null;
    return utilsLib.timeDiff(start);
  };

  //[Find bot access singleton]
  runtimeLib.findAllAccess = async () => {
    return await Access.find().lean();
  };

  //[Load links and IDs from database]
  async function loadAccessFields() {
    const accessObject = await Access.findOne().select("-_id -__v").lean();
    if (!accessObject) {
      await Access.create({ IDs: [], Aliases: [] });
      utilsLib.warn("loadAccessFields", accessWarningMsg());
      return "x";
    }
    const copyModes = getCopyModes();
    try {
      for (const [label, field] of Object.entries(accessObject)) {
        loadFieldsPattern(label, field, copyModes[label]);
      }
      return true;
    } catch (error) {
      await runtimeLib.handleError(error, __filename);
      return false;
    }
  }
  function accessWarningMsg() {
    const example = [
      "{",
      '  "IDs": [',
      '    { "label": "OWNER_ID", "value": "123456789012345678", "roles": ["owner"], "idType": "user" },',
      '    { "label": "HOME_GUILD", "value": "234567890123456789", "roles": ["homeGuild"], "idType": "guild" }',
      "  ],",
      '  "Aliases": [ { "label": "234567890123456789", "value": "[test server]" } ]',
      "}",
    ];
    const msg = [
      "Access object not found, creating default...",
      "Make sure to add your Discord user ID for the bot to recognize you as the owner, add the bot's test server ID to get homeGuild commands working.",
      "Example: ",
      utilsLib.colorMsg(example.join("\n"), "blackBright"),
    ];
    return msg.join("\n");
  }
  //[Fields' copy modes]
  function getCopyModes() {
    return Object.fromEntries(
      Object.entries(Access.schema.paths)
        .filter(([_, schemaType]) => schemaType.options.copyMode)
        .map(([path, schemaType]) => [path, schemaType.options.copyMode]),
    );
  }
  //[Load contents of a single field]
  function loadFieldsPattern(label, field, copyMode) {
    switch (copyMode) {
      //field: { label: "label", value: any } -> info.label = any
      case "direct":
        if (label === "IDs") {
          utilsLib.refreshRoleMap(field);
        }
        for (const entry of field) info[entry.label] = entry.value;
        return;

      //field: any -> info.field = any
      case "keep":
        info[label] = field;
        return;

      //field: { label: "label", value: any } -> info.field.label = any
      default:
        info[label] = Object.fromEntries(field.map((item) => [item.label, item.value]));
        return;
    }
  }
};
