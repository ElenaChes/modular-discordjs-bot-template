//[Imports]
const { ApplicationCommandOptionType } = require("discord.js");

const {
  Subcommand,
  SubcommandGroup,
  String: Str,
  Integer,
  Number: Num,
  Boolean: Bool,
  User,
  Role,
  Channel,
  Mentionable,
  Attachment,
} = ApplicationCommandOptionType;

const ATTACHMENT_TYPES = {
  json: { name: "test.json", contentType: "application/json", body: "{}" },
  png: { name: "test.png", contentType: "image/png", body: "png" },
  jpg: { name: "test.jpg", contentType: "image/jpeg", body: "jpg" },
  jpeg: { name: "test.jpg", contentType: "image/jpeg", body: "jpg" },
  gif: { name: "test.gif", contentType: "image/gif", body: "gif" },
  webp: { name: "test.webp", contentType: "image/webp", body: "webp" },
  csv: { name: "test.csv", contentType: "text/csv", body: "a,b\n1,2\n" },
  txt: { name: "test.txt", contentType: "text/plain", body: "test" },
  text: { name: "test.txt", contentType: "text/plain", body: "test" },
};

//[Flatten to leaf paths]
function expandCommandLeaves(json) {
  const leaves = [];
  const topOptions = json.options ?? [];
  const hasSubs = topOptions.some((o) => o.type === Subcommand || o.type === SubcommandGroup);

  if (!hasSubs) {
    leaves.push({ commandName: json.name, subcommand: null, subcommandGroup: null, options: topOptions });
    return leaves;
  }

  //[Walk subcommands]
  for (const opt of topOptions) {
    if (opt.type === Subcommand) {
      leaves.push({ commandName: json.name, subcommand: opt.name, subcommandGroup: null, options: opt.options ?? [] });
    } else if (opt.type === SubcommandGroup) {
      for (const sub of opt.options ?? []) {
        //skip non-subcommands
        if (sub.type !== Subcommand) continue;
        leaves.push({ commandName: json.name, subcommand: sub.name, subcommandGroup: opt.name, options: sub.options ?? [] });
      }
    }
  }
  return leaves;
}

//[Generate option value cases]
function buildOptionCases(leafOptions, fixtures, autocompleteValues = {}) {
  //leaf options only
  const options = leafOptions ?? [];
  const required = options.filter((o) => o.required);
  const optional = options.filter((o) => !o.required);

  //collect choice-like options
  const choiceLike = [];
  for (const opt of options) {
    if (opt.choices?.length) {
      choiceLike.push({ name: opt.name, choices: normalizeChoices(opt.choices) });
      continue;
    }
    const acChoices = autocompleteValues[opt.name];
    if (acChoices?.length) {
      choiceLike.push({ name: opt.name, choices: normalizeChoices(acChoices) });
    }
  }

  if (choiceLike.length) {
    return explodeChoices(options, choiceLike, fixtures, autocompleteValues);
  }

  const cases = [];
  const seen = new Set();

  //required-only base
  pushCase(cases, seen, fillRequiredWithDisplay(required, fixtures, autocompleteValues));

  //each optional alone
  for (const opt of optional) {
    const seq = createFillSeq([...required, opt]);
    const values = {};
    const displayByOption = {};
    fillOptionsInto(values, displayByOption, required, fixtures, autocompleteValues, seq);
    values[opt.name] = defaultForOption(opt, fixtures, autocompleteValues, seq);
    pushCase(cases, seen, { values, displayByOption });
  }

  //fill-all case
  if (optional.length) {
    pushCase(cases, seen, fillAllOptions(options, fixtures, autocompleteValues));
  }

  return cases.length ? cases : [{ label: "(no options)", values: {} }];
}

//[Unify choice shape]
function normalizeChoices(choices) {
  return (choices ?? [])
    .map((choice) => {
      if (choice == null) return null;
      if (typeof choice === "string" || typeof choice === "number") {
        return { name: String(choice), value: choice };
      }
      const value = choice.value ?? choice.name;
      if (value == null || value === "") return null;
      const name = choice.name != null && String(choice.name) !== "" ? String(choice.name) : String(value);
      return { name, value };
    })
    .filter(Boolean);
}

//[One case per choice]
function explodeChoices(allOptions, choiceOptions, fixtures, autocompleteValues = {}) {
  const cases = [];
  const seen = new Set();
  const required = allOptions.filter((o) => o.required);
  const optional = allOptions.filter((o) => !o.required);
  const baseFilled = fillRequiredWithDisplay(required, fixtures, autocompleteValues);

  //required-only base
  pushCase(cases, seen, baseFilled);

  for (const choiceOpt of choiceOptions) {
    for (const choice of choiceOpt.choices) {
      //fill required + choices
      const seq = createFillSeq([
        ...required,
        ...choiceOptions.map((c) => allOptions.find((o) => o.name === c.name)).filter(Boolean),
      ]);
      const values = {};
      const displayByOption = {};
      fillOptionsInto(values, displayByOption, required, fixtures, autocompleteValues, seq);
      for (const other of choiceOptions) {
        const selected = other.name === choiceOpt.name ? choice : other.choices[0];
        values[other.name] = selected.value;
        displayByOption[other.name] = selected.name;
      }
      pushCase(cases, seen, { values, displayByOption });
    }
  }

  //fill-all case
  if (optional.length) {
    pushCase(cases, seen, fillAllOptions(allOptions, fixtures, autocompleteValues));
  }

  return cases;
}

//[Track fill counters]
function createFillSeq(opts = []) {
  return { string: 0, date: 0, number: 0, numberBase: null, user: 0, role: 0, channel: 0, totals: countEntityOptions(opts) };
}

//[Tally user/channel options]
function countEntityOptions(opts) {
  let user = 0;
  let channel = 0;
  for (const opt of opts ?? []) {
    if (opt.type === User || opt.type === Mentionable) user += 1;
    else if (opt.type === Channel) channel += 1;
  }
  return { user, channel };
}

//[Required defaults only]
function fillRequiredWithDisplay(required, fixtures, autocompleteValues = {}) {
  const seq = createFillSeq(required);
  const values = {};
  const displayByOption = {};
  fillOptionsInto(values, displayByOption, required, fixtures, autocompleteValues, seq);
  return { values, displayByOption };
}

//[Required + optional defaults]
function fillAllOptions(allOptions, fixtures, autocompleteValues = {}) {
  const seq = createFillSeq(allOptions);
  const values = {};
  const displayByOption = {};
  fillOptionsInto(values, displayByOption, allOptions, fixtures, autocompleteValues, seq);
  return { values, displayByOption };
}

//[Write option values]
function fillOptionsInto(values, displayByOption, opts, fixtures, autocompleteValues, seq) {
  for (const opt of opts) {
    const choice = firstChoiceEntry(opt, autocompleteValues);
    //[Use choice label]
    if (choice) {
      values[opt.name] = choice.value;
      displayByOption[opt.name] = choice.name;
    } else {
      values[opt.name] = defaultForOption(opt, fixtures, autocompleteValues, seq);
    }
  }
}

//[First choice entry]
function firstChoiceEntry(opt, autocompleteValues = {}) {
  if (opt?.choices?.length) return normalizeChoices(opt.choices)[0] ?? null;
  if (autocompleteValues[opt?.name]?.length) return normalizeChoices(autocompleteValues[opt.name])[0] ?? null;
  return null;
}

//[Dedupe and push]
function pushCase(cases, seen, filled) {
  const values = filled.values ?? filled;
  const displayByOption = filled.displayByOption ?? {};
  const label = labelFromValues(values, displayByOption);
  if (seen.has(label)) return;
  seen.add(label);
  cases.push({ label, values });
}

//[Unwrap choice value]
function choiceValue(entry) {
  if (entry == null) return entry;
  if (typeof entry === "object" && "value" in entry) return entry.value;
  return entry;
}

//[Name + description text]
function optionHaystack(opt) {
  return `${opt?.name ?? ""} ${opt?.description ?? ""}`.toLowerCase();
}

//[Pick option default]
function defaultForOption(opt, fixtures, autocompleteValues = {}, seq = null) {
  const fillSeq = seq ?? createFillSeq();

  //[Message ID option]
  if (typeof opt.name === "string" && opt.name.endsWith("message-id")) {
    return fixtures.message?.id ?? "0";
  }
  //[Choice / autocomplete value]
  if (opt.choices?.length) return choiceValue(normalizeChoices(opt.choices)[0]);
  if (autocompleteValues[opt.name]?.length) return choiceValue(normalizeChoices(autocompleteValues[opt.name])[0]);

  const haystack = optionHaystack(opt);
  const name = String(opt.name ?? "");

  switch (opt.type) {
    case Str:
      return defaultStringOption(name, haystack, fillSeq);
    case Integer:
    case Num:
      return defaultNumberOption(opt, haystack, fillSeq);
    case Bool:
      return true;
    case User:
    case Mentionable:
      return nextEntity(fillSeq, "user", fixtures.user, fixtures.otherUser, fillSeq.totals?.user);
    case Role:
      return nextEntity(
        fillSeq,
        "role",
        fixtures.role ?? fixtures.guild?.roles?.everyone ?? { id: fixtures.guild?.id, name: "@everyone" },
        fixtures.otherRole,
      );
    case Channel:
      return defaultChannelOption(name, fixtures, fillSeq);
    case Attachment:
      return defaultAttachmentOption(haystack);
    default:
      return nextTestString(fillSeq);
  }
}

//[Primary then other entity]
function nextEntity(seq, key, primary, other, total = null) {
  seq[key] = (seq[key] ?? 0) + 1;
  if (total === 1 && other) return other;
  if (seq[key] > 1 && other) return other;
  return primary;
}

//[Numbered test string]
function nextTestString(seq) {
  seq.string += 1;
  return `test ${seq.string}`;
}

//[String heuristics]
function defaultStringOption(name, haystack, seq) {
  if (/date|when/i.test(name)) return nextDateString(seq);
  if (/expression|calc/i.test(name)) return "1+1";
  if (/amount|count|qty|number/i.test(name)) return "10";
  if (/color|hex/i.test(name)) return "#ff0000";
  if (/url|image|link|thumbnail/i.test(name)) return "https://example.com/image.png";
  if (haystack.includes("hh:mm")) return "10:00";
  if (/unix|timestamp/.test(haystack)) return String(endOfTodayUnix());
  if (/time/i.test(name)) return "1h";
  return nextTestString(seq);
}

//[Number heuristics]
function defaultNumberOption(opt, haystack, seq) {
  if (/unix|timestamp/.test(haystack)) return endOfTodayUnix();
  seq.number += 1;
  if (seq.numberBase == null) seq.numberBase = opt.min_value ?? 1;
  let value = seq.numberBase + (seq.number - 1);
  if (opt.min_value != null && value < opt.min_value) value = opt.min_value;
  if (opt.max_value != null && value > opt.max_value) value = opt.max_value;
  return value;
}

//[Today then tomorrow]
function nextDateString(seq) {
  seq.date += 1;
  const d = new Date();
  if (seq.date > 1) d.setDate(d.getDate() + 1);
  return formatDMY(d);
}

//[DD/MM/YYYY]
function formatDMY(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

//[Unix at end of day]
function endOfTodayUnix() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return Math.floor(d.getTime() / 1000);
}

//[Channel heuristics]
function defaultChannelOption(name, fixtures, seq) {
  //[Destination channel name]
  if (/to|target|destination|move/i.test(name)) {
    seq.channel = (seq.channel ?? 0) + 1;
    return fixtures.otherChannel ?? fixtures.channel;
  }
  return nextEntity(seq, "channel", fixtures.channel, fixtures.otherChannel, seq.totals?.channel);
}

//[Fake attachment meta]
function defaultAttachmentOption(haystack) {
  const kind = detectAttachmentKind(haystack) ?? "json";
  const meta = ATTACHMENT_TYPES[kind] ?? ATTACHMENT_TYPES.json;
  return {
    id: "0",
    name: meta.name,
    url: `https://example.com/${meta.name}`,
    contentType: meta.contentType,
    size: Buffer.byteLength(meta.body),
  };
}

//[Guess file type]
function detectAttachmentKind(haystack) {
  if (/\bjson\b/.test(haystack)) return "json";
  if (/\bpng\b|image\/png/.test(haystack)) return "png";
  if (/\bjpe?g\b|image\/jpeg/.test(haystack)) return "jpg";
  if (/\bgif\b|image\/gif/.test(haystack)) return "gif";
  if (/\bwebp\b|image\/webp/.test(haystack)) return "webp";
  if (/\bcsv\b/.test(haystack)) return "csv";
  if (/\btxt\b|\btext\/plain\b|\bplain text\b/.test(haystack)) return "txt";
  if (/\bimage\b/.test(haystack)) return "png";
  return null;
}

//[Human case label]
function labelFromValues(values, displayByOption = {}) {
  const parts = Object.entries(values).map(([k, v]) => {
    if (Object.prototype.hasOwnProperty.call(displayByOption, k)) {
      return `${k}=${JSON.stringify(displayByOption[k])}`;
    }
    if (v == null) return `${k}=null`;
    if (typeof v === "object" && v.id) return `${k}=${v.id}`;
    if (typeof v === "object" && v.name) return `${k}=${v.name}`;
    return `${k}=${JSON.stringify(v)}`;
  });
  return parts.length ? parts.join(",") : "(no options)";
}

//[Prefer all or first two]
function pickAutocompleteValues(rawChoices) {
  const choices = normalizeChoices(rawChoices);
  if (!choices.length) return [];
  const allChoice = choices.find((c) => String(c.value) === "all" || String(c.name) === "all");
  if (allChoice) return [allChoice];
  return choices.slice(0, 2);
}

//[List autocomplete options]
function findAutocompleteOptions(leafOptions) {
  return (leafOptions ?? []).filter((o) => o.autocomplete);
}

module.exports = {
  expandCommandLeaves,
  buildOptionCases,
  findAutocompleteOptions,
  pickAutocompleteValues,
  defaultForOption,
  labelFromValues,
  normalizeChoices,
  endOfTodayUnix,
  formatDMY,
};
