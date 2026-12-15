// Final submission — builds an email (mailto) from the form. No server involved.
// Groups, members and titles are read from the final presentation schedule in script.js (DATA.emi.presentations).
const CONTACT_EMAIL = "yutung@ntunhs.edu.tw";
const COURSE_NAME = "Safety Education (EMI)";
const STORE_KEY = "emi-final-draft-v1";
const MAILTO_SAFE_LENGTH = 1800; // longer bodies are copied to the clipboard instead

try { localStorage.setItem("course", "emi"); } catch (e) {}

const form = document.getElementById("reportForm");
const sel = document.getElementById("groupSelect");
const fbList = document.getElementById("fbList");
const errEl = document.getElementById("reportError");
const noteEl = document.getElementById("reportNote");
const previewEl = document.getElementById("previewText");

let TEAMS = [];                       // [{group, title, members, order, date}]
let draft = { group: "", title: "", members: "", url: "", plan: "", fb: {} };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s) => String(s || "").trim();

function saveDraft() { try { localStorage.setItem(STORE_KEY, JSON.stringify(draft)); } catch (e) {} }
function loadDraft() {
  try { const d = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); if (d && typeof d === "object") draft = { ...draft, ...d, fb: d.fb || {} }; } catch (e) {}
}

async function init() {
  try {
    const res = await fetch("script.js?v=" + Date.now());
    const txt = await res.text();
    const a = txt.indexOf("const DATA = ");
    const b = txt.indexOf("\n};", a);
    const DATA = new Function("return " + txt.slice(a + 13, b + 2))();
    TEAMS = DATA.emi.presentations.sessions.flatMap((s) => s.slots.map((x) => ({ ...x, date: s.date })));
  } catch (e) {
    sel.innerHTML = '<option value="">Could not load the group list</option>';
    errEl.textContent = "The group list could not be loaded. Open this page from the course website link (not as a local file) and try again.";
    return;
  }
  loadDraft();
  sel.innerHTML = '<option value="">Choose your group</option>' +
    TEAMS.slice().sort((x, y) => groupNo(x.group) - groupNo(y.group))
      .map((t) => `<option value="${esc(t.group)}">${esc(t.group)} · ${esc(t.title)}</option>`).join("");
  sel.value = TEAMS.some((t) => t.group === draft.group) ? draft.group : "";
  form.elements.title.value = draft.title;
  form.elements.members.value = draft.members;
  form.elements.url.value = draft.url;
  form.elements.plan.value = draft.plan;
  renderFeedback();
  refresh();
}
function groupNo(g) { const m = String(g).match(/\d+/); return m ? +m[0] : 999; }

function renderFeedback() {
  const mine = sel.value;
  if (!mine) { fbList.innerHTML = ""; document.getElementById("fbIntro").textContent = "Choose your group above and the other groups will appear here."; return; }
  const others = TEAMS.filter((t) => t.group !== mine).sort((x, y) => x.order - y.order);
  document.getElementById("fbIntro").innerHTML = `Write a short comment for each of the other ${others.length} groups: one thing that worked well and one concrete suggestion. <span class="fb-count" id="fbCount"></span>`;
  fbList.innerHTML = others.map((t) => `
    <div class="fb ${clean(draft.fb[t.group]) ? "done" : ""}" data-g="${esc(t.group)}">
      <div class="fb-h"><b>${esc(t.group)} · ${esc(t.title)}</b><small>${esc(t.members)} · presented ${esc(t.date)}, #${t.order}</small></div>
      <textarea rows="3" data-g="${esc(t.group)}" placeholder="What worked well? One suggestion to improve it?" aria-label="Feedback for ${esc(t.group)}">${esc(draft.fb[t.group] || "")}</textarea>
    </div>`).join("");
  fbList.querySelectorAll("textarea").forEach((ta) => ta.addEventListener("input", () => {
    draft.fb[ta.dataset.g] = ta.value; ta.closest(".fb").classList.toggle("done", !!clean(ta.value));
    saveDraft(); refresh();
  }));
  updateCount();
}
function otherTeams() { return TEAMS.filter((t) => t.group !== sel.value).sort((x, y) => x.order - y.order); }
function updateCount() {
  const el = document.getElementById("fbCount"); if (!el) return;
  const others = otherTeams(); const n = others.filter((t) => clean(draft.fb[t.group])).length;
  el.textContent = `Completed: ${n} of ${others.length}.`;
}

// ---------- build the text ----------
function buildReport() {
  const L = [];
  L.push(`${COURSE_NAME} — Final submission`);
  L.push(`${draft.group || "(group not chosen)"}: ${clean(draft.title)}`);
  L.push("");
  L.push("A. GROUP AND WORK");
  L.push(`- Members: ${clean(draft.members)}`);
  L.push(`- Game / website link: ${clean(draft.url)}`);
  L.push(`- Lesson plan or slides link: ${clean(draft.plan) || "(not provided)"}`);
  L.push("");
  L.push("B. FEEDBACK FOR THE OTHER GROUPS");
  otherTeams().forEach((t) => {
    L.push(`- ${t.group} (${t.title}): ${clean(draft.fb[t.group]) || "(left blank)"}`);
  });
  L.push("");
  L.push(`Submitted from the course site on ${new Date().toISOString().slice(0, 10)}.`);
  return L.join("\n");
}
const buildSubject = () => `NTNU ${COURSE_NAME} Final Submission - ${draft.group} - ${clean(draft.title)}`;
function refresh() { previewEl.textContent = buildReport(); updateCount(); }

// ---------- validation ----------
function validate() {
  const bad = [];
  if (!draft.group) bad.push("group");
  if (!clean(draft.title)) bad.push("title");
  if (!clean(draft.members)) bad.push("members");
  if (!/^https?:\/\/\S+\.\S+/i.test(clean(draft.url))) bad.push("url");
  if (clean(draft.plan) && !/^https?:\/\//i.test(clean(draft.plan))) bad.push("plan");
  form.querySelectorAll(".invalid").forEach((e) => e.classList.remove("invalid"));
  bad.forEach((n) => form.elements[n].classList.add("invalid"));
  if (bad.length) {
    const names = { group: "Group", title: "Project title", members: "Members", url: "Link to your game or website (must start with https://)", plan: "Lesson plan link (must start with https://)" };
    errEl.textContent = "Please fix: " + bad.map((n) => names[n]).join("; ") + ".";
    form.elements[bad[0]].focus();
    return false;
  }
  errEl.textContent = "";
  return true;
}
function checkFeedbackComplete() {
  const missing = otherTeams().filter((t) => !clean(draft.fb[t.group]));
  if (!missing.length) return true;
  return window.confirm(`You have not written feedback for ${missing.length} group${missing.length > 1 ? "s" : ""} (${missing.map((t) => t.group).join(", ")}). Send anyway?`);
}

// ---------- actions ----------
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta); return ok;
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate() || !checkFeedbackComplete()) return;
  const report = buildReport(); let body = report;
  if (report.length > MAILTO_SAFE_LENGTH) {
    const ok = await copyText(report);
    body = ok ? "(Your full submission has been copied. Paste it here with Ctrl+V or Cmd+V, then send.)"
              : "(Copying failed. Use 'Download as .txt' on the form and attach the file, then send.)";
    noteEl.textContent = ok ? "The text is long, so it was copied to your clipboard. Paste it into the email body before sending."
                            : "The text is long and could not be copied automatically. Download it as .txt and attach it to the email.";
  } else {
    noteEl.textContent = "Your email app should have opened. Check the text, then press send.";
  }
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(buildSubject())}&body=${encodeURIComponent(body)}`;
});
document.getElementById("copyBtn").addEventListener("click", async () => {
  if (!validate()) return;
  noteEl.textContent = (await copyText(buildReport()))
    ? `Copied. Paste it into an email to ${CONTACT_EMAIL} with the subject: ${buildSubject()}`
    : "Copy failed. Use 'Download as .txt' instead.";
});
document.getElementById("downloadBtn").addEventListener("click", () => {
  if (!validate()) return;
  const url = URL.createObjectURL(new Blob([buildReport()], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url;
  a.download = `final-submission-${(draft.group || "group").replace(/[^\w-]+/g, "-")}.txt`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  noteEl.textContent = `Downloaded. Attach the file to an email to ${CONTACT_EMAIL} with the subject: ${buildSubject()}`;
});
document.getElementById("clearBtn").addEventListener("click", () => {
  if (!window.confirm("Clear everything you have typed on this form?")) return;
  draft = { group: "", title: "", members: "", url: "", plan: "", fb: {} };
  try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  sel.value = ""; ["title", "members", "url", "plan"].forEach((n) => (form.elements[n].value = ""));
  errEl.textContent = ""; noteEl.textContent = ""; renderFeedback(); refresh();
});

// choosing a group fills members and title from the schedule (editable)
sel.addEventListener("change", () => {
  const t = TEAMS.find((x) => x.group === sel.value);
  draft.group = sel.value;
  if (t) {
    draft.title = t.title; draft.members = t.members;
    form.elements.title.value = t.title; form.elements.members.value = t.members;
  }
  saveDraft(); renderFeedback(); refresh();
});
["title", "members", "url", "plan"].forEach((n) => form.elements[n].addEventListener("input", (e) => {
  draft[n] = e.target.value; e.target.classList.remove("invalid"); saveDraft(); refresh();
}));

init();
