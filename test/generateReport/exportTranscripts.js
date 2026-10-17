//[Imports]
const fs = require("fs");
const path = require("path");

const EXPORTS_ROOT = path.join(__dirname, "../exports");

//[Write case JSON files]
function exportTranscripts(results) {
  fs.mkdirSync(EXPORTS_ROOT, { recursive: true }); //create exports dir
  const testedAt = new Date().toISOString();
  const counters = new Map();
  const manifestFiles = [];
  let written = 0;

  //iterate over results
  for (const result of results) {
    if (result.skipped) {
      manifestFiles.push({
        file: null,
        topLevel: result.topLevel,
        commandKey: result.commandKey,
        testedAt,
        durationMs: result.durationMs ?? 0,
        result: "skip",
      });
      continue;
    }

    //sanitize file names
    const topLevel = sanitizePathSegment(result.topLevel || result.commandKey || "unknown");
    const commandKey = sanitizePathSegment(result.commandKey || "unknown");
    const isAutocomplete = result.kind === "autocomplete";
    const counterKey = `${topLevel}::${commandKey}::${isAutocomplete ? "autocomplete" : "command"}`;
    const n = (counters.get(counterKey) ?? 0) + 1;
    counters.set(counterKey, n);

    //create sub directory
    const dir = path.join(EXPORTS_ROOT, topLevel);
    fs.mkdirSync(dir, { recursive: true });
    const fileName = isAutocomplete ? `${commandKey}_autocomplete_${n}.json` : `${commandKey}_${n}.json`;
    //parse file path
    const relFile = path.join(topLevel, fileName).replace(/\\/g, "/");
    const absFile = path.join(dir, fileName);

    //write file
    const payload = buildExportPayload(result, testedAt);
    fs.writeFileSync(absFile, JSON.stringify(payload, null, 2) + "\n", "utf8");
    written++;
    manifestFiles.push({
      file: relFile,
      topLevel: result.topLevel,
      commandKey: result.commandKey,
      type: payload.type,
      testedAt,
      durationMs: result.durationMs ?? 0,
      result: result.ok ? "pass" : "fail",
    });
  }

  //write manifest file
  const manifest = { testedAt, files: manifestFiles };
  fs.writeFileSync(path.join(EXPORTS_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

  return { written, root: EXPORTS_ROOT, testedAt };
}

//[Case file body]
function buildExportPayload(result, testedAt) {
  const transcript = result.transcript ?? {};
  const type = exportCaseType(result);
  const payload = {
    topLevel: result.topLevel,
    commandKey: result.commandKey,
    type,
    testedAt,
    durationMs: result.durationMs ?? 0,
    result: result.ok ? "pass" : "fail",
  };
  if (!result.ok && result.reason) payload.reason = result.reason;

  if (type === "autocomplete") {
    const focusedName = result.focused?.name ?? transcript.options?.focused?.name;
    if (focusedName != null) payload.focused = String(focusedName);
  } else {
    payload.options = serializeValue(transcript.options ?? {});
  }

  payload.replies = serializeValue(mergeReplies(transcript));
  return payload;
}

//[Type label]
function exportCaseType(result) {
  if (result.kind === "autocomplete") return "autocomplete";
  if (result.contextMenu) return "context menu command";
  return "slash/plain-message command";
}

//[Combine replies + outbound]
function mergeReplies(transcript) {
  const merged = [];

  for (const entry of transcript.replies ?? []) {
    merged.push(entry);
  }
  for (const suggestions of transcript.responds ?? []) {
    merged.push({ method: "respond", payload: suggestions });
  }
  for (const entry of transcript.outbound ?? []) {
    const { target, payload, ...rest } = entry;
    merged.push({
      method: target ?? "outbound",
      ...rest,
      ...(payload !== undefined ? { payload } : {}),
    });
  }

  return merged;
}

//[Clear exports dir]
function wipeExportsDir() {
  if (!fs.existsSync(EXPORTS_ROOT)) return;
  fs.rmSync(EXPORTS_ROOT, { recursive: true, force: true });
}

//[Safe file name]
function sanitizePathSegment(name) {
  const cleaned = String(name ?? "unknown")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  const truncated = cleaned.slice(0, 80);
  return truncated || "unknown";
}

//[JSON-safe result]
function serializeValue(value, seen = new WeakSet(), keyHint = null) {
  if (value == null) return value;
  if (typeof value === "string") {
    if (shouldSplitMultiline(keyHint) && value.includes("\n")) return value.split("\n");
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function") return undefined;
  if (typeof value !== "object") return String(value);

  if (Buffer.isBuffer(value)) return { sizeBytes: value.length };

  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  const fileStub = shrinkFileLike(value);
  if (fileStub) return fileStub;

  if (typeof value.toJSON === "function") {
    try {
      return serializeValue(value.toJSON(), seen, keyHint);
    } catch {
      //fall through
    }
  }

  const shrunk = shrinkDiscordLike(value);
  if (shrunk) return shrunk;

  if (Array.isArray(value)) return value.map((item) => serializeValue(item, seen, keyHint));

  if (value instanceof Map) {
    const obj = {};
    for (const [k, v] of value.entries()) obj[String(k)] = serializeValue(v, seen, String(k));
    return obj;
  }
  if (value instanceof Set) return [...value].map((item) => serializeValue(item, seen, keyHint));
  if (value instanceof Date) return value.toISOString();

  //[Already-serialized buffer shape from nested toJSON]
  if (value.type === "Buffer" && Array.isArray(value.data)) {
    return { sizeBytes: value.data.length };
  }

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "function") continue;
    if (k.startsWith("_")) continue;
    const serialized = serializeValue(v, seen, k);
    if (serialized !== undefined) out[k] = serialized;
  }
  return out;
}

//[Split long text fields]
function shouldSplitMultiline(keyHint) {
  if (typeof keyHint !== "string") return false;
  return /^(content|description|text)$/i.test(keyHint);
}

//[Compact file payload]
function shrinkFileLike(value) {
  if (!value || typeof value !== "object") return null;

  //discord.js Attachment
  if (value.constructor?.name === "Attachment" || (value.url && value.name != null && value.size != null && !value.attachment)) {
    const stub = {};
    if (value.name != null) stub.name = String(value.name);
    if (value.size != null) stub.sizeBytes = Number(value.size);
    if (value.url) stub.link = String(value.url);
    if (value.contentType != null) stub.contentType = String(value.contentType);
    return stub;
  }

  //AttachmentBuilder / { attachment, name } / smoke stub with url+name
  const looksLikeStub = value.name != null && (value.attachment != null || value.url != null || value.contentType != null);
  if (!looksLikeStub && value.attachment == null && value.name == null) return null;
  if (!looksLikeStub && value.attachment == null && value.url == null) return null;

  const stub = {};
  const att = value.attachment;

  if (value.name != null) stub.name = String(value.name);
  else if (typeof att === "string") stub.name = path.basename(att);

  if (Buffer.isBuffer(att)) {
    stub.sizeBytes = att.length;
  } else if (att && typeof att === "object" && att.type === "Buffer" && Array.isArray(att.data)) {
    stub.sizeBytes = att.data.length;
  } else if (typeof value.size === "number") {
    stub.sizeBytes = value.size;
  } else if (typeof att === "string") {
    stub.link = att;
    try {
      if (fs.existsSync(att)) stub.sizeBytes = fs.statSync(att).size;
    } catch {
      //ignore
    }
  }

  if (value.url) stub.link = String(value.url);
  else if (typeof att === "string" && /^https?:\/\//i.test(att)) stub.link = att;

  if (value.contentType != null) stub.contentType = String(value.contentType);

  if (stub.name != null || stub.sizeBytes != null || stub.link != null || stub.contentType != null) return stub;
  return null;
}

//[Compact Discord object]
function shrinkDiscordLike(value) {
  const ctor = value?.constructor?.name;
  if (!ctor) return null;

  const id = value.id ?? value.user?.id ?? null;
  const name = value.name ?? value.username ?? value.globalName ?? value.displayName ?? null;

  if (
    [
      "User",
      "ClientUser",
      "GuildMember",
      "Role",
      "Guild",
      "GuildChannel",
      "TextChannel",
      "NewsChannel",
      "ThreadChannel",
      "DMChannel",
      "CategoryChannel",
      "VoiceChannel",
      "Message",
    ].includes(ctor) ||
    (id && (value.username != null || value.displayName != null || value.name != null) && typeof value.send === "function")
  ) {
    const stub = { id: id != null ? String(id) : undefined };
    if (name != null) stub.name = String(name);
    if (ctor) stub.type = ctor;
    return stub;
  }

  return null;
}

module.exports = { exportTranscripts, wipeExportsDir, EXPORTS_ROOT, serializeValue, sanitizePathSegment };
