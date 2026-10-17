//[Imports]
const { CONTEXT_TYPES } = require("../../src/config/constants");
const { createMockContext, findOrigin } = require("./MockCommandContext.js");
const { sealConsoleError, applyConsoleErrorFailure } = require("../seals/sealConsoleError.js");
const { normalizeChoices } = require("./optionMatrix.js");

//[Run autocomplete once]
async function probeAutocompleteOption(command, leaf, focusedName, context, fixtures) {
  const mock = createMockContext({
    libs: context,
    user: fixtures.user,
    member: fixtures.member,
    guild: fixtures.guild,
    channel: fixtures.channel,
    message: fixtures.message,
    commandName: leaf.commandName,
    subcommand: leaf.subcommand,
    subcommandGroup: leaf.subcommandGroup,
    options: {},
    focused: { name: focusedName, value: "" },
    type: CONTEXT_TYPES.Autocomplete,
  });

  const focusedOptions = { focused: { name: focusedName, value: "" } };
  const consoleCapture = sealConsoleError();
  const bucket = { consoleErrors: [] };
  consoleCapture.beginCase(bucket);

  let result;
  try {
    try {
      await command.autocomplete(mock, context);
    } catch (error) {
      //[Thrown before respond]
      result = {
        ok: false,
        reason: "Autocomplete threw an error.",
        detail: { message: error.message, error, location: null, origin: findOrigin(error), stack: error.stack },
        values: [],
        responds: [...mock.getResponds()],
        options: focusedOptions,
      };
    }

    //[handleError on mock]
    if (!result && mock.failed) {
      result = {
        ok: false,
        reason: "Autocomplete called handleError.",
        detail: mock.lastError,
        values: [],
        responds: [...mock.getResponds()],
        options: focusedOptions,
      };
    }

    //[No respond call]
    if (!result && !mock.hasRespond()) {
      result = {
        ok: false,
        reason: "Autocomplete did not call respond().",
        detail: { message: null, location: null, origin: null, stack: null },
        values: [],
        responds: [],
        options: focusedOptions,
      };
    }

    //[Success]
    if (!result) {
      result = {
        ok: true,
        reason: null,
        detail: null,
        values: extractRespondValues(mock.getResponds()),
        responds: [...mock.getResponds()],
        options: focusedOptions,
      };
    }

    result = applyConsoleErrorFailure(result, bucket.consoleErrors);
    return result;
  } finally {
    consoleCapture.endCase();
  }
}

//[Flatten respond payload]
function extractRespondValues(responds) {
  const last = responds?.[responds.length - 1];
  if (!Array.isArray(last)) return [];
  return normalizeChoices(last);
}

//[Execute autocomplete case]
async function runAutocompleteCase(testCase, context, fixtures) {
  const focusedOptions = testCase.focused
    ? { focused: { name: testCase.focused.name, value: testCase.focused.value ?? "" } }
    : {};

  //reuse cached probe
  if (testCase.cachedResult) {
    return {
      commandKey: testCase.commandKey,
      caseId: testCase.caseId,
      kind: testCase.kind,
      topLevel: testCase.topLevel,
      contextMenu: false,
      focused: testCase.focused ?? null,
      ok: testCase.cachedResult.ok,
      reason: testCase.cachedResult.reason,
      detail: testCase.cachedResult.detail,
      transcript: {
        options: testCase.cachedResult.options ?? focusedOptions,
        replies: [],
        responds: testCase.cachedResult.responds ?? [],
      },
    };
  }

  const probe = await probeAutocompleteOption(testCase.command, testCase.leaf, testCase.focused?.name, context, fixtures);

  return {
    commandKey: testCase.commandKey,
    caseId: testCase.caseId,
    kind: testCase.kind,
    topLevel: testCase.topLevel,
    contextMenu: false,
    focused: testCase.focused ?? null,
    ok: probe.ok,
    reason: probe.reason,
    detail: probe.detail,
    transcript: {
      options: probe.options ?? focusedOptions,
      replies: [],
      responds: probe.responds ?? [],
    },
  };
}

module.exports = { runAutocompleteCase, probeAutocompleteOption, extractRespondValues };
