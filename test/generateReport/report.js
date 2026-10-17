//[Imports]
const chalk = require("chalk").default;
const AsciiTable = require("ascii-table");
//[Variables]
const indent = " ".repeat(2);
const headerIndent = " ".repeat(6);
const gap = " ".repeat(8);

//[Test prefix]
const testLog = (message) => console.log(`${chalk.cyan("[Test]")} ${chalk.white(message)}`);

//[Smoke test report]
function printReport(results, { full = false, endPlural = (t, n) => (n === 1 ? t : t + "s"), timeDiff } = {}) {
  //group cases under each top-level command
  const byTop = groupByTopLevel(results);
  const formatTime = makeTimeFormatter(timeDiff);

  let passedCommands = 0;
  let failedCommands = 0;
  let skippedCommands = 0;
  const totalCases = results.length;
  const passLabel = chalk.green("PASS");
  const failLabel = chalk.red("FAIL");
  const skipLabel = chalk.yellow("SKIP");

  console.log("\n========== Smoke Test Report ==========\n");

  //[One block per top-level command]
  for (const [topLevel, topResults] of byTop) {
    const byKey = groupByCommandKey(topResults);
    let passedKeys = 0;
    let failedKeys = 0;
    let skippedKeys = 0;

    //[Score each commandKey group as skip/fail/pass]
    for (const cases of byKey.values()) {
      if (cases.every((c) => c.skipped)) skippedKeys++;
      else if (cases.some((c) => !c.ok && !c.skipped)) failedKeys++;
      else passedKeys++;
    }

    passedCommands += passedKeys;
    failedCommands += failedKeys;
    skippedCommands += skippedKeys;

    //[Header - [/name] for slash, [Name] for context menus]
    const runKeys = passedKeys + failedKeys;
    const isContextMenu = topResults.some((r) => r.contextMenu);
    const topLabel = isContextMenu ? `[${topLevel}]` : `[/${topLevel}]`;
    const headerBits = [];
    if (runKeys > 0) headerBits.push(`${passedKeys}/${runKeys} passed`);
    if (skippedKeys) headerBits.push(`${skippedKeys} skipped`);
    if (!headerBits.length) headerBits.push("0/0 passed");
    const topMs = sumDurationMs(topResults);
    console.log(`${headerIndent}${topLabel} ${headerBits.join(", ")} | ${formatTime(topMs)}`);

    //[Full mode - one line per case]
    if (full) {
      for (const cases of byKey.values()) {
        for (const c of cases) {
          const timed = formatTime(c.durationMs ?? 0);
          if (c.skipped) console.log(`${skipLabel}  ${c.commandKey} | ${timed}`);
          else if (c.ok) console.log(`${passLabel}  ${c.caseId} | ${timed}`);
          else printCaseDetail(failLabel, c, { indent: "", timed });
        }
      }
    }
    //[Partial mode - one line per commandKey]
    else {
      for (const [commandKey, cases] of byKey) {
        const groupMs = sumDurationMs(cases);
        const timed = formatTime(groupMs);

        //[Entire group skipped]
        if (cases.every((c) => c.skipped)) {
          console.log(`${skipLabel}  ${commandKey} | ${timed}`);
          continue;
        }
        const okCases = cases.filter((c) => c.ok && !c.skipped);
        const failCases = cases.filter((c) => !c.ok && !c.skipped);

        //[All run cases passed]
        if (!failCases.length) {
          console.log(`${passLabel}  ${commandKey} | ${timed}`);
          continue;
        }

        //[Group failed - expand fail details]
        console.log(`${failLabel}  ${commandKey} | ${timed}`);

        //[Mixed pass/fail - list fails, then summarize passes]
        if (okCases.length && failCases.length) {
          for (const c of failCases) printCaseDetail(failLabel, c, { timed: formatTime(c.durationMs ?? 0) });
          if (okCases.length) {
            const ids = okCases.map((c) => c.caseId).join(", ");
            console.log(`${indent}${passLabel}  ${ids} | ${formatTime(sumDurationMs(okCases))}`);
          }
        }
        //[Every run case failed]
        else {
          console.log(`${indent}(all ${failCases.length} ${endPlural("case", failCases.length)} failed)`);
          for (const c of failCases) printCaseDetail(failLabel, c, { timed: formatTime(c.durationMs ?? 0) });
        }
      }
    }
    console.log("");
  }

  //[Footer totals]
  const runCases = results.filter((r) => !r.skipped);
  const passedCases = runCases.filter((r) => r.ok).length;

  console.log("---------------------------------------");
  const footerCmds = [`${passedCommands} ${endPlural("command", passedCommands)} passed`, `${failedCommands} failed`];
  if (skippedCommands) footerCmds.push(`${skippedCommands} skipped`);
  console.log(footerCmds.join(", "));
  console.log(`${passedCases}/${runCases.length} ${endPlural("case", runCases.length)} passed`);
  console.log("=======================================\n");

  return { passedCommands, failedCommands, skippedCommands, totalCases, passedCases, ok: failedCommands === 0 };
}

//[Total group ms]
function sumDurationMs(cases) {
  return cases.reduce((sum, c) => sum + (c.durationMs ?? 0), 0);
}

//[Color by duration]
function makeTimeFormatter(timeDiff) {
  return (ms) => {
    const safeMs = Math.max(0, Number(ms) || 0);
    const label =
      typeof timeDiff === "function"
        ? timeDiff(new Date(0), new Date(safeMs))
        : safeMs > 999
          ? `${(safeMs / 1000).toFixed(safeMs > 9999 ? 1 : 2)}s`
          : `${safeMs}ms`;
    if (safeMs >= 3000) return chalk.red(label);
    if (safeMs >= 500) return chalk.yellow(label);
    return chalk.white(label);
  };
}

//[Group results by top-level command]
function groupByTopLevel(results) {
  const byTop = new Map();
  for (const result of results) {
    const top = result.topLevel || result.commandKey;
    if (!byTop.has(top)) byTop.set(top, []);
    byTop.get(top).push(result);
  }
  return byTop;
}

//[Group results by commandKey]
function groupByCommandKey(results) {
  const byKey = new Map();
  for (const result of results) {
    if (!byKey.has(result.commandKey)) byKey.set(result.commandKey, []);
    byKey.get(result.commandKey).push(result);
  }
  return byKey;
}

//[PASS/FAIL/SKIP line]
function printCaseDetail(tag, result, { timed = null } = {}) {
  const suffix = timed != null ? ` | ${timed}` : "";
  console.log(`${indent}${tag}  ${result.caseId}${suffix}`);
  if (!result.detail && !result.reason) return;
  if (result.reason) console.log(`${indent}${gap}${result.reason}`);
  const d = result.detail;
  if (!d) return;
  const origin = d.origin || null;
  if (origin) {
    console.log(`${indent}${gap}Origin:`);
    console.log(`${indent}${gap}${origin}`);
  }
  if (d.message) console.log(`${indent}${gap}${d.message}`);
}

//[Snapshot counts table]
function printSnapshotTable(collections) {
  const table = new AsciiTable("Snapshots").setBorder("|", "=", "0", "0").setAlign(1, AsciiTable.CENTER);
  for (const [name, { count }] of Object.entries(collections)) {
    table.addRow(name, count);
  }
  testLog("Snapshots collected.");
  console.log(chalk.white(table.toString().replaceAll(" ", "_")));
}

//[Selected fixtures table]
function printFixturesTable(fixtures) {
  const display = fixtures.member?.displayName || fixtures.user?.globalName || fixtures.user?.username || fixtures.ownerId;
  const otherUserDisplay =
    fixtures.otherMember?.displayName ||
    fixtures.otherUser?.globalName ||
    fixtures.otherUser?.username ||
    fixtures.otherUser?.id ||
    "none";
  const channelLabel = fixtures.channel?.name ? `#${fixtures.channel.name}` : "none";
  const otherChannelLabel = fixtures.otherChannel?.name ? `#${fixtures.otherChannel.name}` : "none";
  const messageLabel = fixtures.message?.id ? fixtures.message.id : "none";
  const roleLabel = fixtures.role?.name ? `@${fixtures.role.name}` : "none";
  const otherRoleLabel = fixtures.otherRole?.name ? `@${fixtures.otherRole.name}` : "none";

  const table = new AsciiTable("Selected data").setBorder("|", "=", "0", "0");
  table.addRow("User", display);
  table.addRow("Other user", otherUserDisplay);
  table.addRow("Guild", fixtures.guild.name);
  table.addRow("Channel", channelLabel);
  table.addRow("Other channel", otherChannelLabel);
  table.addRow("Message", messageLabel);
  table.addRow("Role", roleLabel);
  table.addRow("Other role", otherRoleLabel);

  testLog("Selected data.");
  console.log(chalk.white(table.toString().replaceAll(" ", "_")));
}

module.exports = { printReport, printSnapshotTable, printFixturesTable, testLog };
