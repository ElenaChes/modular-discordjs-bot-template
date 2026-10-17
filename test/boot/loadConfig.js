//[Imports]
const fs = require("fs");
const path = require("path");

//[Read test config]
function loadTestConfig() {
  const configPath = path.join(__dirname, "../config.json");
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    const parsed = JSON.parse(raw);

    //parse skipCommands + testData
    const skipCommands = Array.isArray(parsed?.skipCommands)
      ? parsed.skipCommands.filter((name) => typeof name === "string" && name.length)
      : [];
    const testData = parsed?.testData && typeof parsed.testData === "object" ? parsed.testData : {};
    return { skipCommands, testData };
  } catch {
    //missing or invalid file
    return { skipCommands: [], testData: {} };
  }
}

//[Match skip entry]
function isSkipped(skipSet, { topLevel, libName, commandKey } = {}) {
  if (!skipSet?.size) return false;
  if (topLevel && skipSet.has(topLevel)) return true;
  if (libName && skipSet.has(libName)) return true;
  if (commandKey && skipSet.has(commandKey)) return true;
  return false;
}

module.exports = { loadTestConfig, isSkipped };
