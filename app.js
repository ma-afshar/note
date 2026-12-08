"use strict";

const KEY = "note-pro:notes";
const THEME_KEY = "note-pro:theme";
const $ = (id) => document.getElementById(id);

let notes = JSON.parse(localStorage.getItem(KEY) || "[]");
let currentId = null;

const save = () => localStorage.setItem(KEY, JSON.stringify(notes));
const parseTags = (s) => s.split(/[,،]/).map((t) => t.trim()).filter(Boolean);

function render() {
  const q = $("search").value.trim().toLowerCase();
  const list = notes
    .filter((n) =>
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.body.toLowerCase().includes(q) ||
      n.tags.some((t) => t.toLowerCase().includes(q)))
    .sort((a, b) => b.pinned - a.pinned || b.updated - a.updated);

  const ul = $("note-list");
  ul.replaceChildren();
  for (const n of list) {
    const li = document.createElement("li");
    if (n.id === currentId) li.className = "active";
    const t = document.createElement("div");
    t.className = "t";
    t.textContent = (n.pinned ? "📌 " : "") + (n.title || "بدون عنوان");
    const p = document.createElement("div");
    p.className = "p";
    p.textContent = n.body.slice(0, 60) || "—";
    li.append(t, p);
    for (const tag of n.tags) {
      const s = document.createElement("span");
      s.className = "tag";
      s.textContent = "#" + tag;
      li.append(s);
    }
    li.onclick = () => open(n.id);
    ul.append(li);
  }
}

function open(id) {
  const n = notes.find((x) => x.id === id);
  currentId = n ? id : null;
  $("editor").hidden = !n;
  $("empty").hidden = !!n;
  if (n) {
    $("title").value = n.title;
    $("tags").value = n.tags.join("، ");
    $("body").value = n.body;
    $("pin").textContent = n.pinned ? "📌 برداشتن پین" : "📌 پین";
    $("meta").textContent = "آخرین ویرایش: " + new Date(n.updated).toLocaleString("fa-IR");
  }
  render();
}

function current() { return notes.find((n) => n.id === currentId); }

function touch() {
  const n = current();
  if (!n) return;
  n.title = $("title").value;
  n.tags = parseTags($("tags").value);
  n.body = $("body").value;
  n.updated = Date.now();
  save();
  $("meta").textContent = "ذخیره شد " + new Date(n.updated).toLocaleTimeString("fa-IR");
  render();
}

$("new-note").onclick = () => {
  const n = { id: crypto.randomUUID(), title: "", body: "", tags: [], pinned: false, updated: Date.now() };
  notes.unshift(n);
  save();
  open(n.id);
  $("title").focus();
};

for (const id of ["title", "tags", "body"]) $(id).addEventListener("input", touch);
$("search").addEventListener("input", render);

$("pin").onclick = () => {
  const n = current();
  if (!n) return;
  n.pinned = !n.pinned;
  save();
  open(n.id);
};

$("delete").onclick = () => {
  if (!current() || !confirm("این یادداشت حذف شود؟")) return;
  notes = notes.filter((n) => n.id !== currentId);
  save();
  open(null);
};

$("export").onclick = () => {
  const md = notes
    .map((n) => `# ${n.title || "بدون عنوان"}\n\n${n.tags.map((t) => "#" + t).join(" ")}\n\n${n.body}\n`)
    .join("\n---\n\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  a.download = "notes.md";
  a.click();
  URL.revokeObjectURL(a.href);
};

function applyTheme(t) { document.documentElement.dataset.theme = t; }
applyTheme(localStorage.getItem(THEME_KEY) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("theme").onclick = () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, t);
  applyTheme(t);
};

render();
