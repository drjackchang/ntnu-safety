// Private scoreboard: scores live only in this browser (localStorage). Nothing is uploaded.
// Edit CRITERIA to change what is scored. Each criterion is scored 0 to MAX.
const MAX = 20;
const CRITERIA = [
  { key: "obj",  zh: "學習目標與實證基礎", en: "Objectives and evidence" },
  { key: "game", zh: "遊戲設計與互動",     en: "Game design and interactivity" },
  { key: "acc",  zh: "安全內容正確性",     en: "Safety content accuracy" },
  { key: "teach", zh: "試教表現",          en: "Teaching delivery" },
  { key: "ai",   zh: "AI 使用紀錄與反思",  en: "AI-use log and reflection" },
];
const STORE_KEY = "emi-presentation-scores-v1";

let DATA_EMI = null, scores = {}, current = 0;

function load() { try { scores = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch (e) { scores = {}; } }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(scores)); } catch (e) { alert("無法儲存到瀏覽器，請改用匯出備份。"); } }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function idOf(x) { return x.group; }
function total(id) { const s = scores[id]; if (!s) return 0; return CRITERIA.reduce((a, c) => a + (parseFloat(s[c.key]) || 0), 0); }
function hasAny(id) { const s = scores[id]; return !!s && CRITERIA.some((c) => s[c.key] !== undefined && s[c.key] !== ""); }
function allTeams() { return DATA_EMI.presentations.sessions.flatMap((s) => s.slots.map((x) => ({ ...x, date: s.date }))); }

async function init() {
  const host = document.getElementById("teams");
  try {
    const res = await fetch("script.js?v=" + Date.now());
    const txt = await res.text();
    const a = txt.indexOf("const DATA = ");
    const b = txt.indexOf("\n};", a);
    const DATA = new Function("return " + txt.slice(a + 13, b + 2))();
    DATA_EMI = DATA.emi;
  } catch (e) { host.innerHTML = '<p class="empty-state">讀取不到上台順序（請用網址開啟，不要直接開檔案）。</p>'; return; }
  if (!DATA_EMI.presentations) { host.innerHTML = '<p class="empty-state">網站上還沒有上台順序。</p>'; return; }
  load(); renderTabs(); render();
}

function renderTabs() {
  const el = document.getElementById("tabs");
  el.innerHTML = DATA_EMI.presentations.sessions.map((s, i) => `<button data-i="${i}" class="${i === current ? "on" : ""}">${esc(s.date || s.label || "場次 " + (i + 1))}</button>`).join("");
  el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { current = +b.dataset.i; renderTabs(); render(); }));
}

function render() {
  const ses = DATA_EMI.presentations.sessions[current];
  document.getElementById("sessionTitle").textContent = ses.date || ses.label || "";
  document.getElementById("teams").innerHTML = ses.slots.map((x) => {
    const id = idOf(x), s = scores[id] || {};
    return `<div class="team" data-id="${esc(id)}">
      <div class="team-h"><div class="ord">${x.order}</div>
        <div class="tt"><b>${esc(x.group)} · ${esc(x.title)}</b><small>${esc(x.time)} · ${esc(x.topic)}</small></div>
        <div class="tot"><span data-tot>${fmt(total(id))}</span><small>/ ${MAX * CRITERIA.length}</small></div></div>
      <div class="team-b">
        ${CRITERIA.map((c) => `<label class="crit"><span>${esc(c.zh)}<small>${esc(c.en)}</small></span><input type="number" inputmode="decimal" min="0" max="${MAX}" step="0.5" data-k="${c.key}" value="${s[c.key] ?? ""}" placeholder="0–${MAX}" /></label>`).join("")}
        <textarea rows="2" data-k="note" placeholder="備註（只有你看得到）">${esc(s.note || "")}</textarea>
      </div></div>`;
  }).join("");
  document.querySelectorAll(".team").forEach((card) => card.addEventListener("input", (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const id = card.dataset.id; scores[id] = scores[id] || {};
    let v = e.target.value;
    if (k !== "note" && v !== "") { v = Math.min(MAX, Math.max(0, parseFloat(v))); if (isNaN(v)) v = ""; if (e.target.value !== String(v)) e.target.value = v; }
    scores[id][k] = v; save();
    card.querySelector("[data-tot]").textContent = fmt(total(id));
    renderRank();
  }));
  renderRank();
}

function fmt(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }

function renderRank() {
  const list = allTeams().filter((x) => hasAny(idOf(x))).sort((a, b) => total(idOf(b)) - total(idOf(a)));
  const el = document.getElementById("rank");
  if (!list.length) { el.innerHTML = '<p class="empty-state">還沒有分數。</p>'; return; }
  el.innerHTML = list.map((x, i) => `<div class="${i === 0 ? "no1" : ""}"><span>${i + 1}. ${esc(x.group)}<br><small style="color:var(--muted)">${esc(x.title.split("/")[0].trim())}</small></span><b>${fmt(total(idOf(x)))}</b></div>`).join("");
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.getElementById("exportCsv").addEventListener("click", () => {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["場次", "順序", "組別", "題目", "成員", ...CRITERIA.map((c) => c.zh), "總分", "備註"];
  const rows = allTeams().map((x) => { const s = scores[idOf(x)] || {}; return [x.date, x.order, x.group, x.title, x.members, ...CRITERIA.map((c) => s[c.key] ?? ""), total(idOf(x)), s.note ?? ""].map(q).join(","); });
  download("試教計分.csv", "﻿" + [head.map(q).join(","), ...rows].join("\n"), "text/csv;charset=utf-8");
});
document.getElementById("exportJson").addEventListener("click", () => download("試教計分備份.json", JSON.stringify(scores, null, 2), "application/json"));
document.getElementById("importBtn").addEventListener("click", () => document.getElementById("importFile").click());
document.getElementById("importFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { const obj = JSON.parse(await f.text()); if (typeof obj !== "object" || Array.isArray(obj)) throw 0; scores = obj; save(); render(); alert("已匯入。"); }
  catch (err) { alert("匯入失敗：檔案格式不正確。"); }
  e.target.value = "";
});
document.getElementById("clearAll").addEventListener("click", () => {
  if (!confirm("確定要清除所有分數嗎？這個動作無法復原，建議先匯出備份。")) return;
  scores = {}; save(); render();
});
init();
