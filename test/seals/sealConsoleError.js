//[Variables]
let installed = false;
let originalError = null;
let activeCase = null;

//[Hook console.error]
function sealConsoleError() {
  //[Patch once]
  if (!installed) {
    originalError = console.error;
    console.error = (...args) => {
      //[Record on active case]
      if (activeCase) {
        if (!Array.isArray(activeCase.consoleErrors)) activeCase.consoleErrors = [];
        activeCase.consoleErrors.push(serializeConsoleArgs(args));
      }
      return originalError.apply(console, args);
    };
    installed = true;
  }

  return {
    beginCase(caseRef) {
      activeCase = caseRef;
      if (activeCase && !Array.isArray(activeCase.consoleErrors)) activeCase.consoleErrors = [];
    },
    endCase() {
      activeCase = null;
    },
    restore() {
      if (!installed) return;
      console.error = originalError;
      originalError = null;
      installed = false;
      activeCase = null;
    },
  };
}

//[Flatten console.error args]
function serializeConsoleArgs(args) {
  return (args ?? []).map((arg) => {
    if (arg == null) return arg;
    if (arg instanceof Error) {
      return { name: arg.name, message: arg.message, stack: arg.stack };
    }
    if (typeof arg === "string" || typeof arg === "number" || typeof arg === "boolean") return arg;
    try {
      return String(arg);
    } catch {
      return "[Unserializable]";
    }
  });
}

//[Fail from console.error]
function consoleErrorFailure(consoleErrors) {
  const first = consoleErrors?.[0];
  const message =
    first?.find?.((a) => a && typeof a === "object" && a.message)?.message ??
    first?.map?.((a) => (typeof a === "object" && a?.message ? a.message : String(a))).join(" ") ??
    "console.error was called.";

  return {
    ok: false,
    reason: "console.error was called.",
    detail: {
      message: String(message),
      location: null,
      origin: null,
      stack: first?.find?.((a) => a && typeof a === "object" && a.stack)?.stack ?? null,
      consoleErrors,
    },
  };
}

//[Attach console.error fail]
function applyConsoleErrorFailure(result, consoleErrors) {
  //only fail otherwise-passing cases
  if (!consoleErrors?.length || !result || result.ok === false) return result;
  const fail = consoleErrorFailure(consoleErrors);
  return {
    ...result,
    ok: fail.ok,
    reason: fail.reason,
    detail: fail.detail,
  };
}

module.exports = { sealConsoleError, consoleErrorFailure, applyConsoleErrorFailure, serializeConsoleArgs };
