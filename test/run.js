console.time("Test load");
const loadStart = new Date();
//[Imports]
const chalk = require("chalk").default;
const { Client, Events } = require("discord.js");
const { clientOptions } = require("../src/index.js");
const bootstrap = require("../src/app.js");
const { setupMemoryMongo, teardownMemoryMongo } = require("./boot/memoryMongo.js");
const { runTestingReady } = require("./boot/testingReady.js");
const { buildFixturesFromClient } = require("./boot/fixturesFromClient.js");
const { loadTestConfig } = require("./boot/loadConfig.js");
const { sealClientEvents } = require("./seals/sealClientEvents.js");
const { sealDiscordOutbound } = require("./seals/sealDiscordOutbound.js");
const { sealConsoleError, applyConsoleErrorFailure } = require("./seals/sealConsoleError.js");
const { discoverCases } = require("./generateCases/discover.js");
const { runLibCase } = require("./generateCases/smokeLib.js");
const { runAutocompleteCase } = require("./generateCases/smokeAutocomplete.js");
const { orderCasesForRun, resultsInDiscoverOrder, caseResultKey } = require("./generateCases/runOrder.js");
const { printReport, printSnapshotTable, printFixturesTable, testLog } = require("./generateReport/report.js");
const { exportTranscripts, wipeExportsDir } = require("./generateReport/exportTranscripts.js");
//[Variables]
const { TOKEN, DBURL } = process.env;
const args = process.argv.slice(2);
const fullLogs = args.includes("--full");
const exportLogs = args.includes("--export");

(async () => {
  let client = null;
  let context = null;
  let consoleCapture = null;
  let exitCode = 1;
  let results = [];

  try {
    //[Require live token + prod DB for snapshot]
    if (!TOKEN) throw new Error("TOKEN is required to run smoke tests.");
    if (!DBURL) throw new Error("DBURL is required to snapshot database collections for smoke tests.");

    testLog("Starting smoke tests...");
    //[Wipe exports]
    if (exportLogs) wipeExportsDir();

    //[Setup memory mongo] - creates snapshot of prod DB
    const { memoryUri, snapshotMeta } = await setupMemoryMongo({ dbUrl: DBURL });
    printSnapshotTable(snapshotMeta.collections);

    //[Bootstrap against memory URI] - same intents/partials as prod
    client = new Client(clientOptions);
    const appFlags = {
      privateRegister: false,
      unregisterGuilds: false,
      unregisterGlobal: false,
      silent: false,
      guildOnly: false,
      noMessages: false,
      testing: true,
    };
    context = await bootstrap(client, loadStart, { appFlags, dbUrl: memoryUri });

    //[Stub clientReady]
    client.removeAllListeners(Events.ClientReady);
    const readyPromise = new Promise((resolve, reject) => {
      context._abortTesting = reject;
      client.once(Events.ClientReady, async () => {
        try {
          await runTestingReady(client, context);
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });

    //[Smoke login]
    await client.login(TOKEN);
    context.utilsLib.logTime("App", "Login");
    await readyPromise;

    //[Seal all Discord client events]
    const sealedEvents = sealClientEvents(client, context);
    testLog(`Sealed ${sealedEvents} client events.`);

    //[Seal live fixtures & outbound Discord I/O]
    const { testData } = loadTestConfig();
    const fixtures = await buildFixturesFromClient(context, testData);
    const { sealedCount, capture } = sealDiscordOutbound(client, fixtures); //seal Discord outbound
    consoleCapture = sealConsoleError(); //seal console output
    printFixturesTable(fixtures);
    testLog(`Sealed ${sealedCount} send paths.`);

    //[Discover cases]
    const cases = await discoverCases(context, fixtures);
    const caseWord = context.utilsLib.endPlural("case", cases.length);
    testLog(`Discovered ${cases.length} ${caseWord}.`);

    //[Order cases for run]
    const resultsByCaseId = new Map();
    const discoverIndexByCase = new Map(cases.map((c, i) => [c, i]));
    const runOrder = orderCasesForRun(cases);

    //[Run cases]
    for (const testCase of runOrder) {
      const discoverIndex = discoverIndexByCase.get(testCase);
      const resultKey = caseResultKey(testCase, discoverIndex);

      //[Skip commands from config]
      if (testCase.kind === "skip") {
        resultsByCaseId.set(resultKey, {
          commandKey: testCase.commandKey,
          caseId: testCase.caseId,
          kind: "skip",
          topLevel: testCase.topLevel,
          contextMenu: testCase.contextMenu === true,
          ok: true,
          skipped: true,
          reason: testCase.reason ?? "Skipped via test/config.json.",
          detail: null,
          durationMs: 0,
          transcript: { options: {}, replies: [], responds: [], outbound: [] },
        });
        continue;
      }

      //[Handle case]
      const bucket = { outbound: [], consoleErrors: [] };
      capture.beginCase(bucket);
      consoleCapture.beginCase(bucket);
      const start = new Date();
      let result;
      try {
        //[Autocomplete vs commandsLib/execute]
        result =
          testCase.kind === "autocomplete"
            ? await runAutocompleteCase(testCase, context, fixtures)
            : await runLibCase(testCase, context, fixtures);
      } finally {
        consoleCapture.endCase();
        capture.endCase();
      }
      result.durationMs = Date.now() - start.getTime();
      result = applyConsoleErrorFailure(result, bucket.consoleErrors);
      result.transcript = {
        ...(result.transcript ?? { options: {}, replies: [], responds: [] }),
        outbound: bucket.outbound,
      };
      resultsByCaseId.set(resultKey, result);
    }
    //[Restore discover order]
    results = resultsInDiscoverOrder(cases, resultsByCaseId);

    //[Print console report]
    const summary = printReport(results, {
      full: fullLogs,
      endPlural: context.utilsLib.endPlural,
      timeDiff: context.utilsLib.timeDiff,
    });
    exitCode = summary.ok ? 0 : 1;

    //[Export transcripts]
    if (exportLogs) {
      const { written } = exportTranscripts(results);
      const fileWord = context.utilsLib.endPlural("file", written);
      testLog(`Exported ${written} ${fileWord} to test/exports.`);
    }
  } catch (error) {
    console.error(chalk.red("Smoke test boot/run failed:"), error);
    exitCode = 1;
    //[Partial export on crash] - when --export and some results exist
    if (exportLogs && results.length) {
      try {
        const { written } = exportTranscripts(results);
        testLog(`Exported ${written} files to test/exports.`);
      } catch (exportError) {
        console.error(chalk.red("Transcript export failed:"), exportError);
      }
    }
  } finally {
    //restore console capture
    try { if (consoleCapture) consoleCapture.restore() } catch {} //prettier-ignore
    //destroy client
    try { if (client) client.destroy() } catch {} //prettier-ignore
    //teardown memory mongo
    await teardownMemoryMongo();
    //end timer
    console.timeEnd("Test load");
    process.exit(exitCode);
  }
})();
