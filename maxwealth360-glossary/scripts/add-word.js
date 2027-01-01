// Adds or updates one word in public/terms.json. Run by the "Add a word" workflow.
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "public", "terms.json");
const env = k => (process.env[k] || "").trim();
const fail = m => { console.log("::error::" + m); process.exit(1); };
const CATEGORIES = ["Life Cover", "Health Cover", "Investing", "Retirement & Goals", "Tax Basics", "Jargon Buster"];

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const nextDay = d => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;

const terms = JSON.parse(fs.readFileSync(FILE, "utf8"));
const term = env("TERM_NAME"), category = env("CATEGORY"), meaning = env("MEANING"), example = env("EXAMPLE"), question = env("QUESTION");
for (const [k, v] of Object.entries({ term, meaning, example, question })) if (!v) fail("Please fill in: " + k);
if (!CATEGORIES.includes(category)) fail("Unknown category: " + category);
let publish = env("PUBLISH");
if (publish && !validDate(publish)) fail("Date must look like 2027-01-15");

const id = term.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
if (!id) fail("The word needs at least one letter");
const i = terms.findIndex(t => t.id === id);
if (!publish) {
  if (i >= 0) publish = terms[i].publish;
  else { const used = new Set(terms.map(t => t.publish)); publish = today; while (used.has(publish)) publish = nextDay(publish); }
}
const entry = { id, term, tamil: env("TAMIL") || (i >= 0 ? terms[i].tamil : ""), category, meaning, example, question, publish };
if (i >= 0 && terms[i].live) entry.live = true;   // launch words stay visible before their featured day
if (i >= 0) terms[i] = entry; else terms.push(entry);
terms.sort((a, b) => a.term.localeCompare(b.term));
fs.writeFileSync(FILE, JSON.stringify(terms, null, 2) + "\n");
const msg = `${i >= 0 ? "Updated" : "Added"} "${term}". Word of the day on: ${publish}. Total words: ${terms.length}. Days still queued: ${terms.filter(t => t.publish > today).length}.`;
console.log(msg);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, msg + "\n");
