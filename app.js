"use strict";

const KEY = "note-pro:notes";
const THEME_KEY = "note-pro:theme";
const $ = (id) => document.getElementById(id);

let notes = JSON.parse(localStorage.getItem(KEY) || "[]");
let currentId = null;
let activeTag = null;
let previewOn = false;

const save = () => localStorage.setItem(KEY, JSON.stringify(notes));
const parseTags = (s) => s.split(/[,،]/).map((t) => t.trim()).filter(Boolean);
const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);
const esc = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Minimal, safe Markdown renderer (all input is HTML-escaped first).
function md(src) {
  const out = [];
  let inCode = false;
  let inList = false;
  const inline = (t) =>
    esc(t)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const closeList = () => {
    if (inList) { out.push("</ul>"); inList = false; }
  };
  for (const line of src.split("\n")) {
    if (line.startsWith("```")) {
      closeList();
      out.push(inCode ? "</pre>" : "<pre>");
      inCode = !inCode;
      continue;
    }
    if (inCode) { out.push(esc(line)); continue; }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) {
      closeList();
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
    } else if ((m = line.match(/^[-*]\s+(.*)/))) {
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^>\s?(.*)/))) {
      closeList();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  if (inCode) out.push("</pre>");
  return out.join("\n");
}

function render() {
  const q = $("search").value.trim().toLowerCase();

  const allTags = [...new Set(notes.flatMap((n) => n.tags))].sort();
  if (activeTag && !allTags.includes(activeTag)) activeTag = null;
  const chips = $("tag-filter");
  chips.replaceChildren();
  for (const t of allTags) {
    const b = document.createElement("button");
    b.className = "chip" + (t === activeTag ? " on" : "");
    b.textContent = "#" + t;
    b.onclick = () => { activeTag = activeTag === t ? null : t; render(); };
    chips.append(b);
  }

  const list = notes
    .filter((n) => !activeTag || n.tags.includes(activeTag))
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

function current() { return notes.find((n) => n.id === currentId); }

function metaText(n) {
  const w = wordCount(n.body);
  return w + " کلمه · ≈" + Math.max(1, Math.ceil(w / 200)) + " دقیقه مطالعه · آخرین ویرایش: " + new Date(n.updated).toLocaleString("fa-IR");
}

function showPreview() {
  const n = current();
  $("preview").hidden = !previewOn || !n;
  $("body").hidden = previewOn && !!n;
  $("toggle-preview").textContent = previewOn ? "✏️ ویرایش" : "👁 پیش‌نمایش";
  if (previewOn && n) $("preview").innerHTML = md(n.body);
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
    $("meta").textContent = metaText(n);
  }
  showPreview();
  render();
}

function touch() {
  const n = current();
  if (!n) return;
  n.title = $("title").value;
  n.tags = parseTags($("tags").value);
  n.body = $("body").value;
  n.updated = Date.now();
  save();
  $("meta").textContent = "ذخیره شد · " + metaText(n);
  render();
}

$("new-note").onclick = () => {
  const n = { id: crypto.randomUUID(), title: "", body: "", tags: [], pinned: false, updated: Date.now() };
  notes.unshift(n);
  save();
  previewOn = false;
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

$("duplicate").onclick = () => {
  const n = current();
  if (!n) return;
  const c = { ...n, id: crypto.randomUUID(), title: n.title + " (کپی)", tags: [...n.tags], pinned: false, updated: Date.now() };
  notes.unshift(c);
  save();
  open(c.id);
};

$("delete").onclick = () => {
  if (!current() || !confirm("این یادداشت حذف شود؟")) return;
  notes = notes.filter((n) => n.id !== currentId);
  save();
  open(null);
};

$("toggle-preview").onclick = () => { previewOn = !previewOn; showPreview(); };

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

$("export").onclick = () => {
  const text = notes
    .map((n) => `# ${n.title || "بدون عنوان"}\n\n${n.tags.map((t) => "#" + t).join(" ")}\n\n${n.body}\n`)
    .join("\n---\n\n");
  download("notes.md", text, "text/markdown");
};

$("backup").onclick = () => download("note-pro-backup.json", JSON.stringify(notes, null, 2), "application/json");
$("import").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  const text = await f.text();
  try {
    if (f.name.endsWith(".json")) {
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error("bad format");
      const ids = new Set(notes.map((n) => n.id));
      for (const n of data) {
        if (!n || typeof n.body !== "string" || ids.has(n.id)) continue;
        notes.push({
          id: n.id || crypto.randomUUID(),
          title: String(n.title || ""),
          body: n.body,
          tags: Array.isArray(n.tags) ? n.tags.map(String) : [],
          pinned: !!n.pinned,
          updated: +n.updated || Date.now(),
        });
      }
    } else {
      notes.unshift({
        id: crypto.randomUUID(),
        title: f.name.replace(/\.\w+$/, ""),
        body: text,
        tags: [],
        pinned: false,
        updated: Date.now(),
      });
    }
    save();
    render();
  } catch {
    alert("فایل نامعتبر است.");
  }
};

document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); $("search").focus(); }
  if (mod && e.altKey && e.key.toLowerCase() === "n") { e.preventDefault(); $("new-note").click(); }
});

function applyTheme(t) { document.documentElement.dataset.theme = t; }
applyTheme(localStorage.getItem(THEME_KEY) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("theme").onclick = () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, t);
  applyTheme(t);
};

render();
