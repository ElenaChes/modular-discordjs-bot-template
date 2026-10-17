//[Imports]
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
//[Variables]
let mongod = null;
const SCHEMAS_DIR = path.join(__dirname, "../../src/schemas");

//[Setup stubbed memory mongo]
async function setupMemoryMongo({ dbUrl }) {
  //[Check dbUrl exists]
  if (!dbUrl) throw new Error("DBURL is required to snapshot database collections for testing.");

  //[Get schema collections]
  const collectionTargets = findSchemaCollections();

  //[Start ephemeral mongo]
  mongod = await MongoMemoryServer.create();
  const memoryUri = mongod.getUri();

  //[Snapshot prod collections]
  const snapshot = {};
  const prodClient = new MongoClient(dbUrl);
  try {
    await prodClient.connect();
    const prodDb = prodClient.db();
    for (const { modelName, collectionName } of collectionTargets) {
      const docs = await prodDb.collection(collectionName).find({}).toArray();
      snapshot[collectionName] = { modelName, docs };
    }
  } finally {
    await prodClient.close();
  }

  //[Require Access docs]
  const accessSnap = snapshot.access;
  if (!accessSnap?.docs?.length) {
    throw new Error("Access document not found in prod DB - cannot run tests without Access data.");
  }

  //[Seed memory clone]
  const memClient = new MongoClient(memoryUri);
  try {
    await memClient.connect();
    const memDb = memClient.db();
    for (const [collectionName, { docs }] of Object.entries(snapshot)) {
      if (!docs.length) continue;
      await memDb.collection(collectionName).insertMany(docs.map(cloneDoc));
    }
  } finally {
    await memClient.close();
  }

  //[Build snapshot meta]
  const snapshotMeta = {
    collections: Object.fromEntries(
      Object.entries(snapshot).map(([name, { modelName, docs }]) => [name, { modelName, count: docs.length }]),
    ),
  };
  return { memoryUri, snapshotMeta };
}

//[Map schemas to collections]
function findSchemaCollections() {
  loadSchemaFolder(SCHEMAS_DIR);
  const targets = mongoose.modelNames().map((modelName) => ({
    modelName,
    collectionName: mongoose.model(modelName).collection.collectionName,
  }));
  //unregister so app.js can re-register
  for (const modelName of mongoose.modelNames()) {
    mongoose.deleteModel(modelName);
  }
  if (!targets.length) throw new Error("No mongoose schemas found under src/schemas.");
  return targets;
}

//[Get schema files]
function loadSchemaFolder(folder) {
  const entries = fs.readdirSync(folder, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(folder, entry.name);
    if (entry.isDirectory()) loadSchemaFolder(fullPath);
    else if (entry.name.endsWith(".js")) require(fullPath)({});
  }
}

//[Stop stubbed memory mongo]
async function teardownMemoryMongo() {
  try {
    if (mongoose.connection?.readyState === 1) await mongoose.connection.close();
  } catch (error) {
    console.error(error);
  }
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

//[Strip version key]
function cloneDoc(doc) {
  const clone = { ...doc };
  delete clone.__v; //drop mongoose version key
  return clone;
}

module.exports = { setupMemoryMongo, teardownMemoryMongo };
