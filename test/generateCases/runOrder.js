//[Variables]
const READ_RE = /view|check|list|info|get|search|find/i; //read regex
const DESTROY_RE = /delete|remove|clear/i; //destroy regex
const PHASE_MUTATE = 0;
const PHASE_READ = 1;
const PHASE_DESTROY = 2;

//[Check phase]
function caseRunPhase(testCase) {
  const haystack = `${testCase?.commandKey ?? ""} ${testCase?.libName ?? ""}`;
  if (DESTROY_RE.test(haystack)) return PHASE_DESTROY;
  if (READ_RE.test(haystack)) return PHASE_READ;
  return PHASE_MUTATE;
}

//[Sort by phase]
function orderCasesForRun(cases) {
  //run order: mutate first, then read, then destroy
  return cases
    .map((testCase, index) => ({ testCase, index, phase: caseRunPhase(testCase) }))
    .sort((a, b) => a.phase - b.phase || a.index - b.index)
    .map(({ testCase }) => testCase);
}

//[Map back to discover order]
function resultsInDiscoverOrder(cases, resultsByCaseId) {
  return cases.map((testCase, index) => {
    const key = caseResultKey(testCase, index);
    const result = resultsByCaseId.get(key);
    if (result) return result;
    //else - no results
    return {
      commandKey: testCase.commandKey,
      caseId: testCase.caseId,
      kind: testCase.kind,
      topLevel: testCase.topLevel,
      contextMenu: testCase.contextMenu === true,
      ok: false,
      reason: "Case was not run.",
      detail: null,
      durationMs: 0,
      transcript: { options: {}, replies: [], responds: [], outbound: [] },
    };
  });
}

//[Case result key]
function caseResultKey(testCase, index) {
  return testCase?.caseId != null ? `${index}::${testCase.caseId}` : `idx::${index}`;
}

module.exports = {
  caseRunPhase,
  orderCasesForRun,
  resultsInDiscoverOrder,
  caseResultKey,
  PHASE_MUTATE,
  PHASE_READ,
  PHASE_DESTROY,
};
