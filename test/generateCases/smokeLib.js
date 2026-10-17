//[Imports]
const { CONTEXT_TYPES } = require("../../src/config/constants");
const { createMockContext, findOrigin } = require("./MockCommandContext.js");
const { ApplicationCommandType } = require("discord.js");

//[Capture mock replies]
function transcriptFromMock(mock, options = {}) {
  return {
    options,
    replies: mock?.getReplies?.() ? [...mock.getReplies()] : [],
    responds: mock?.getResponds?.() ? [...mock.getResponds()] : [],
  };
}

//[Shared result shape]
function caseResult(testCase, topLevel, { ok, reason, detail, transcript }) {
  return {
    commandKey: testCase.commandKey,
    caseId: testCase.caseId,
    kind: testCase.kind,
    topLevel,
    contextMenu: testCase.contextMenu === true,
    ok,
    reason,
    detail,
    transcript,
  };
}

//[Execute one command case]
async function runLibCase(testCase, context, fixtures) {
  const { commandsLib } = context;
  const topLevel = testCase.topLevel ?? testCase.leaf?.commandName ?? testCase.commandKey;
  const options = testCase.optionValues ?? {};

  //[Missing commandsLib]
  if (testCase.kind === "missingCommandsLib") {
    return caseResult(testCase, topLevel, {
      ok: false,
      reason: "No matching commandsLib function was found.",
      detail: { message: `Couldn't find function '${testCase.libName ?? "?"}()'.`, location: null, origin: null, stack: null },
      transcript: { options, replies: [], responds: [] },
    });
  }

  //[Need message fixture for message menus]
  if (testCase.menuType === ApplicationCommandType.Message && !fixtures.message) {
    return caseResult(testCase, topLevel, {
      ok: false,
      reason: "No message fixture was available for this context menu.",
      detail: {
        message: "No recent message was available to use for this message context menu.",
        location: null,
        origin: null,
        stack: null,
      },
      transcript: { options, replies: [], responds: [] },
    });
  }

  const mock = createMockContext({
    libs: context,
    user: fixtures.user,
    member: fixtures.member,
    guild: fixtures.guild,
    channel: fixtures.channel,
    message: fixtures.message,
    commandName: testCase.leaf.commandName,
    subcommand: testCase.leaf.subcommand,
    subcommandGroup: testCase.leaf.subcommandGroup,
    options,
    type: testCase.contextMenu ? CONTEXT_TYPES.ContextMenu : CONTEXT_TYPES.ChatInput,
    menuType: testCase.menuType ?? null,
    targetUser: testCase.menuType === ApplicationCommandType.User ? fixtures.user : null,
    targetMessage: testCase.menuType === ApplicationCommandType.Message ? fixtures.message : null,
  });

  try {
    //[Inline execute vs commandsLib]
    if (testCase.kind === "execute") await testCase.command.execute(mock);
    else await commandsLib[testCase.libName](mock);
  } catch (error) {
    return caseResult(testCase, topLevel, {
      ok: false,
      reason: "The command threw an error.",
      detail: {
        message: error.message,
        error,
        location: null,
        origin: findOrigin(error),
        stack: error.stack,
      },
      transcript: transcriptFromMock(mock, options),
    });
  }

  //[handleError on mock]
  if (mock.failed) {
    return caseResult(testCase, topLevel, {
      ok: false,
      reason: "The command called handleError.",
      detail: mock.lastError,
      transcript: transcriptFromMock(mock, options),
    });
  }

  //[No reply recorded]
  if (!mock.hasReply()) {
    return caseResult(testCase, topLevel, {
      ok: false,
      reason: "The command did not send a reply.",
      detail: { message: "No reply, editReply, followUp, or update was recorded.", location: null, origin: null, stack: null },
      transcript: transcriptFromMock(mock, options),
    });
  }

  return caseResult(testCase, topLevel, {
    ok: true,
    reason: null,
    detail: null,
    transcript: transcriptFromMock(mock, options),
  });
}

module.exports = { runLibCase };
