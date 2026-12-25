"use strict";

let D = null;
const view = document.getElementById("view");
const tip = document.getElementById("tip");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const plain = (h) => String(h ?? "").replace(/<[^>]+>/g, " ");

const DIMS = { scenes: "场景", arch: "架构", methods: "攻击方式", funcs: "功能", category: "类别", year: "年份" };
const UNKNOWN = "_";
const f = { q: "", category: "", scenes: "", arch: "", methods: "", funcs: "", license: "" };
const ui = { group: "scenes", sort: "date", desc: true, rows: "scenes", cols: "arch", pick: null, pivotCat: "", appGroup: "arch", findGroup: "methods", closed: new Set() };

/* ---------------------------------------------------------------- data access */

function values(n, dim) {
  if (dim === "category") return [n.category];
  if (dim === "year") return [n.date.slice(0, 4)];
  return n[dim].length ? n[dim] : [UNKNOWN];
}
function keys(dim) {
  if (dim === "category") return Object.keys(D.categories);
  if (dim === "year") return [...new Set(D.notes.map((n) => n.date.slice(0, 4)))].sort().reverse();
  return Object.keys(D.vocab[dim]);
}
function name(dim, k) {
  if (k === UNKNOWN) return "未记录具体功能";
  if (dim === "category") return D.categories[k];
  if (dim === "year") return k + " 年";
  return D.vocab[dim][k][0];
}
const meaning = (dim, k) => (D.vocab[dim] && D.vocab[dim][k] ? D.vocab[dim][k][1] : "");
const names = (dim, xs) => xs.map((k) => name(dim, k)).join("、");

const hasCode = (n) => n.code.startsWith("http");
function license(n) {
  if (!hasCode(n)) return "无公开代码";
  if (/not_stated|没有 LICENSE|无 LICENSE|未标明|未附|未写|无许可证/i.test(n.license)) return "未标明或不完整";
  if (/NC|NOASSERTION|AGPL|凭证|不同|CC BY|只有|公开 \d+/i.test(n.license)) return "有附加条件";
  if (/^(MIT|Apache-2\.0)/.test(n.license)) return "MIT / Apache";
  return "有附加条件";
}
function matches(n) {
  for (const k of ["category", "scenes", "arch", "methods", "funcs"]) if (f[k] && !values(n, k).includes(f[k])) return false;
  if (f.license && license(n) !== f.license) return false;
  if (!f.q) return true;
  const hay = [n.name, plain(n.summary), n.domains, n.products, plain(n.scene), plain(n.tech), plain(n.findings), n.built_on,
    names("scenes", n.scenes), names("arch", n.arch), names("methods", n.methods), names("funcs", n.funcs)].join(" ").toLowerCase();
  return f.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
function grouped(notes, dim) {
  if (!dim) return [[null, notes]];
  return [...keys(dim), UNKNOWN].map((k) => [k, notes.filter((n) => values(n, dim).includes(k))]).filter(([, xs]) => xs.length);
}

/* --------------------------------------------------------------------- pieces */

const cat = (k) => `<span class="cat ${k}">${esc(D.categories[k])}</span>`;
const link = (n) => `<a href="#/s/${n.slug}">${esc(n.name)}</a>`;
const terms = (dim, xs) => xs.map((k) => `<span data-tip="${esc(meaning(dim, k))}">${esc(name(dim, k))}</span>`).join("、");
const option = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
const select = (id, label, opts, cur) => `<label>${label}<select data-set="${id}">${opts.map(([v, t]) => option(v, t, cur)).join("")}</select></label>`;
const dimOptions = (dims) => dims.map((d) => [d, DIMS[d]]);
const legend = () => `<div class="legend">${Object.keys(D.categories).map(cat).join("")}</div>`;
const groupRow = (dim, k, count, span) => {
  const id = dim + ":" + k, open = !ui.closed.has(id), why = meaning(dim, k);
  return `<tr class="grp"><td colspan="${span}"><button data-toggle="${id}" aria-expanded="${open}">${open ? "▾" : "▸"} ${esc(name(dim, k))} · ${count} 个 ${why ? `<span>${esc(why)}</span>` : ""}</button></td></tr>`;
};

/* --------------------------------------------------------------------- 全景页 */

const RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#1b64be", "#0f4a96"];
function shade(v, max) {
  const i = max <= 1 ? 0 : Math.round(((v - 1) / (max - 1)) * (RAMP.length - 1));
  return `background:${RAMP[i]};color:${i >= 4 ? "#fff" : "#191919"}`;
}
const PRESETS = [["scenes", "arch"], ["scenes", "methods"], ["scenes", "funcs"], ["arch", "methods"], ["arch", "funcs"]];

function panorama() {
  const code = D.notes.filter(hasCode).length, sec = D.notes.filter((n) => n.category !== "non-security").length;
  return `<h1>现有的 Agent Sandbox：做了什么场景，怎么搭的，测了什么</h1>
    <p>共 <b>${D.notes.length}</b> 个可运行环境，其中 <b>${sec}</b> 个带安全测试，<b>${code}</b> 个有公开代码；另有 <b>${D.usage_count}</b> 条在它们之上做的后续工作。更新于 ${D.updated}。</p>
    <div class="bar"><div class="seg" role="group" aria-label="常用对照">${PRESETS.map(([r, c]) =>
      `<button data-preset="${r},${c}" class="${ui.rows === r && ui.cols === c ? "on" : ""}">${DIMS[r]} × ${DIMS[c]}</button>`).join("")}</div>
      ${select("ui.rows", "行", dimOptions(["scenes", "arch", "methods", "funcs", "year"]), ui.rows)}
      ${select("ui.cols", "列", dimOptions(["arch", "methods", "scenes", "funcs", "year", "category"]), ui.cols)}
      ${select("ui.pivotCat", "范围", [["", "全部环境"], ...Object.entries(D.categories)], ui.pivotCat)}</div>
    <p class="muted small">格子里是环境个数，点开看是哪些。一个环境可以属于多个场景、功能或攻击方式，所以各格相加会大于总数。“·”只表示本综述没有收录到。</p>
    <div id="pivot"></div><div id="picked" class="picked"></div>`;
}
function drawPivot() {
  const notes = D.notes.filter((n) => !ui.pivotCat || n.category === ui.pivotCat);
  const used = (dim) => [...keys(dim), UNKNOWN].filter((k) => notes.some((n) => values(n, dim).includes(k)));
  const rows = used(ui.rows), cols = used(ui.cols);
  const at = (r, c) => notes.filter((n) => values(n, ui.rows).includes(r) && values(n, ui.cols).includes(c));
  const max = Math.max(1, ...rows.flatMap((r) => cols.map((c) => at(r, c).length)));
  const total = (dim, k) => notes.filter((n) => values(n, dim).includes(k)).length;
  const head = (dim, k) => `data-tip="${esc(meaning(dim, k) || name(dim, k))}"`;
  $("#pivot").innerHTML = `<div class="scroll"><table class="pivot" style="min-width:${Math.max(860, 226 + cols.length * 58)}px"><thead><tr><th class="pin" style="width:170px;text-align:left">${DIMS[ui.rows]} ＼ ${DIMS[ui.cols]}</th>
    ${cols.map((c) => `<th scope="col" ${head(ui.cols, c)}>${esc(name(ui.cols, c))}</th>`).join("")}<th class="sum">环境数</th></tr></thead><tbody>${
    rows.map((r) => `<tr><th scope="row" class="pin" ${head(ui.rows, r)}>${esc(name(ui.rows, r))}</th>${cols.map((c) => {
      const xs = at(r, c);
      if (!xs.length) return "<td><span>·</span></td>";
      const on = ui.pick && ui.pick[0] === r && ui.pick[1] === c;
      return `<td><button class="${on ? "on" : ""}" style="${shade(xs.length, max)}" data-pick="${r},${c}" data-tip="${esc(xs.map((n) => n.name).join("、"))}" aria-label="${esc(name(ui.rows, r) + "，" + name(ui.cols, c) + "，" + xs.length + " 个")}">${xs.length}</button></td>`;
    }).join("")}<td class="sum">${total(ui.rows, r)}</td></tr>`).join("")}
    <tr><th class="pin sum" style="text-align:left">环境数</th>${cols.map((c) => `<td class="sum">${total(ui.cols, c)}</td>`).join("")}<td class="sum">${notes.length}</td></tr></tbody></table></div>`;
  const box = $("#picked");
  if (!ui.pick) { box.innerHTML = ""; return; }
  const [r, c] = ui.pick, xs = at(r, c);
  box.innerHTML = `<h2>${esc(name(ui.rows, r))} × ${esc(name(ui.cols, c))}：${xs.length} 个</h2>${compareTable(xs, "")}`;
}

/* --------------------------------------------------------------------- 对比表 */

const COLS = [["name", "环境", 170], ["scenes", "场景", 150], ["arch", "架构", 112], ["funcs", "功能与应用", 250], ["methods", "攻击方式", 140], ["judge", "怎么判定", 95], ["lead", "主要结果", 260], ["uses", "后续工作", 80], ["license", "代码与许可", 110]];
const JUDGE = () => D.judge_labels;
function sorted(notes) {
  const key = { name: (n) => n.name.toLowerCase(), date: (n) => n.date, uses: (n) => n.uses.length, arch: (n) => keys("arch").indexOf(n.arch[0]), license }[ui.sort];
  const s = [...notes].sort((a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; });
  return ui.desc ? s.reverse() : s;
}
function row(n) {
  return `<tr><td class="pin">${link(n)}<br>${cat(n.category)}<br><span class="muted small">${esc(n.date)}</span></td>
    <td>${terms("scenes", n.scenes)}</td><td>${terms("arch", n.arch)}</td>
    <td>${n.funcs.length ? esc(names("funcs", n.funcs)) : '<span class="muted">未记录具体功能</span>'}${n.products.length ? `<span class="products">${esc(n.products.join("、"))}</span>` : ""}</td>
    <td>${n.methods[0] === "none" ? '<span class="muted">没有攻击</span>' : terms("methods", n.methods)}</td>
    <td>${esc(n.judge.map((j) => JUDGE()[j] || j).join("、"))}</td><td>${esc(n.lead)}</td>
    <td class="num">${n.uses.length || '<span class="muted">—</span>'}</td>
    <td>${hasCode(n) ? `<a href="${esc(n.code)}" target="_blank" rel="noopener">代码</a><br>` : ""}<span class="muted" data-tip="${esc(n.license)}">${license(n)}</span></td></tr>`;
}
function compareTable(notes, group, cls = "") {
  const sortable = { name: "name", arch: "arch", uses: "uses", license: "license" };
  const head = COLS.map(([k, t]) => {
    const on = ui.sort === k, inner = sortable[k] && cls ? `<button data-sort="${k}">${t}${on ? (ui.desc ? " ↓" : " ↑") : ""}</button>` : t;
    return `<th scope="col" class="${k === "name" ? "pin" : ""}"${on ? ` aria-sort="${ui.desc ? "descending" : "ascending"}"` : ""}>${inner}</th>`;
  }).join("");
  const body = grouped(notes, group).map(([k, xs]) =>
    (group ? groupRow(group, k, xs.length, COLS.length) : "") + (group && ui.closed.has(group + ":" + k) ? "" : sorted(xs).map(row).join(""))).join("");
  return `<div class="scroll ${cls}"><table class="compare"><colgroup>${COLS.map(([, , w]) => `<col style="width:${w}px">`).join("")}</colgroup><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function tablePage() {
  const opts = (dim) => [["", "全部"], ...keys(dim).map((k) => [k, `${name(dim, k)}（${D.notes.filter((n) => values(n, dim).includes(k)).length}）`])];
  return `<h1>对比表</h1>
    <div class="bar">${select("ui.group", "分组", [["", "不分组"], ...dimOptions(["scenes", "arch", "methods", "funcs", "category", "year"])], ui.group)}
      ${["scenes", "arch", "methods", "funcs", "category"].map((d) => select("f." + d, DIMS[d], opts(d), f[d])).join("")}
      ${select("f.license", "代码与许可", [["", "全部"], ...["MIT / Apache", "有附加条件", "未标明或不完整", "无公开代码"].map((x) => [x, x])], f.license)}
      ${select("ui.sort", "排序", [["date", "时间"], ["uses", "后续工作数"], ["name", "名称"], ["arch", "架构"], ["license", "许可"]], ui.sort)}
      <label>搜索<input type="search" id="q" placeholder="名称、应用、技术、结果" value="${esc(f.q)}"></label>
      <button data-clear>清除筛选</button></div><div id="table"></div>`;
}
function drawTable() {
  const hits = D.notes.filter(matches);
  const n = `<p class="muted small" aria-live="polite">${hits.length} / ${D.notes.length} 个环境${["scenes", "methods", "funcs"].includes(ui.group) ? "。一个环境可能出现在多个分组里" : ""}</p>`;
  const old = $("#table .tall"), x = old ? old.scrollLeft : 0, y = old ? old.scrollTop : 0;
  $("#table").innerHTML = n + (hits.length ? compareTable(hits, ui.group, "tall") : "<p>没有符合条件的环境。</p>");
  const now = $("#table .tall"); if (now) { now.scrollLeft = x; now.scrollTop = y; }
}

/* ----------------------------------------------------------------- 功能与应用 */

function appsPage() {
  return `<h1>各环境集成了哪些功能和应用</h1>
    <p class="muted">有色块表示笔记里写明有这项功能；空白表示没有记录到，不等于一定没有。最右一列是具体的应用或软件，写“仿”的是仿制品。</p>
    <div class="bar">${select("ui.appGroup", "分组", dimOptions(["arch", "scenes", "category"]), ui.appGroup)}</div><div id="apps"></div>`;
}
function drawApps() {
  const cols = keys("funcs"), span = cols.length + 2;
  const count = (k) => D.notes.filter((n) => n.funcs.includes(k)).length;
  $("#apps").innerHTML = `<div class="scroll tall"><table class="apps"><thead><tr><th class="pin">环境</th>${cols.map((k) => `<th class="f" scope="col" data-tip="${esc(name("funcs", k))}：${count(k)} 个环境"><span>${esc(name("funcs", k))}</span></th>`).join("")}<th class="last">具体应用</th></tr></thead><tbody>${
    grouped(D.notes, ui.appGroup).map(([g, xs]) => groupRow(ui.appGroup, g, xs.length, span) + (ui.closed.has(ui.appGroup + ":" + g) ? "" :
      [...xs].sort((a, b) => b.funcs.length - a.funcs.length).map((n) => `<tr><td class="pin">${link(n)}</td>${cols.map((k) => `<td class="f">${n.funcs.includes(k) ? `<i role="img" aria-label="有" data-tip="${esc(n.name + "：" + name("funcs", k))}"></i>` : ""}</td>`).join("")}<td class="last">${esc(n.products.join("、")) || "—"}</td></tr>`).join(""))).join("")}</tbody></table></div>`;
}

/* ----------------------------------------------------------------------- 发现 */

function findingsPage() {
  return `<h1>各环境得到的发现</h1>
    <p class="muted">每行先给一条主要结果，点开看全部。不同论文的任务、模型和判定不同，成功率不能直接比较。</p>
    <div class="bar">${select("ui.findGroup", "分组", dimOptions(["methods", "scenes", "arch", "year"]), ui.findGroup)}</div><div id="found"></div>`;
}
function drawFindings() {
  $("#found").innerHTML = grouped(D.notes, ui.findGroup).map(([k, xs]) => `<h2>${esc(name(ui.findGroup, k))} <span class="muted small">${xs.length} 个${meaning(ui.findGroup, k) ? "，" + esc(meaning(ui.findGroup, k)) : ""}</span></h2>
    <div class="scroll">${xs.map((n) => `<details><summary><b>${esc(n.name)}</b><span>${esc(n.lead)}</span></summary><div class="body">${n.findings}<p>${link(n)} · ${esc(n.date)} · ${esc(names("scenes", n.scenes))}</p></div></details>`).join("")}</div>`).join("");
}

/* ------------------------------------------------------------- 底座与后续工作 */

const COMPONENTS = new Set(["Docker", "VMware", "VirtualBox", "Playwright", "Next.js", "Django", "PostgreSQL", "Redis", "FastAPI", "SQLite", "Appium", "云虚拟机", "Docker + QEMU"]);
function useRows(n) {
  return n.uses.map((u) => `<tr><td><a href="${esc(u.url)}"${u.internal ? "" : ' target="_blank" rel="noopener"'}>${esc(u.work)}</a>${u.group ? `<br><span class="muted small">${esc(u.group)}</span>` : ""}</td><td>${u.how}</td><td>${u.tested}</td><td>${u.finding}</td></tr>`).join("");
}
const useTable = (n) => `<table class="wide"><thead><tr><th>工作</th><th>怎么用</th><th>测了什么</th><th>新发现</th></tr></thead><tbody>${useRows(n)}</tbody></table>`;
function lineagePage() {
  const on = new Map();
  for (const n of D.notes) for (const b of n.built_on) {
    if (/参考|对照/.test(b) || COMPONENTS.has(b)) continue;
    on.set(b, [...(on.get(b) || []), n]);
  }
  const shared = [...on].filter(([, xs]) => xs.length > 1).sort((a, b) => b[1].length - a[1].length);
  const used = D.notes.filter((n) => n.uses.length).sort((a, b) => b.uses.length - a.uses.length), max = used[0].uses.length;
  const find = (b) => D.notes.find((n) => n.name === b);
  return `<h1>底座与后续工作</h1>
    <h2>哪些底座被反复使用</h2><p class="muted">收录的环境里，至少有两个直接以它为基础。Docker、数据库这类通用组件不列。</p>
    <div class="scroll"><table class="wide"><thead><tr><th style="width:190px">底座</th><th class="num" style="width:90px">环境数</th><th>建在它上面的环境</th></tr></thead><tbody>${
      shared.map(([b, xs]) => `<tr><td>${find(b) ? link(find(b)) : esc(b)}</td><td class="num">${xs.length}</td><td>${xs.map(link).join("、")}</td></tr>`).join("")}</tbody></table></div>
    <h2>后来的人用它们做了什么</h2><p class="muted">共 ${D.usage_count} 条，来自 ${used.length} 个环境，点开看每条的用法和发现。引用很多的环境只列了安全相关的一部分，所以条数不代表影响力。</p>
    <div class="bar"><label>搜索<input type="search" id="q2" placeholder="工作名、测了什么、发现"></label></div>
    <div class="scroll" id="uses">${used.map((n) => `<details data-hay="${esc(plain(n.name + JSON.stringify(n.uses)).toLowerCase())}"><summary><b>${esc(n.name)}</b><span class="hbar"><i style="width:${(n.uses.length / max) * 70}%"></i>${n.uses.length}</span></summary><div class="body" style="padding-left:16px">${useTable(n)}</div></details>`).join("")}</div>`;
}

/* ------------------------------------------------------------- 边界工作、详情 */

function boundaryPage() {
  return `<h1>未收录的相关工作</h1><p class="muted">这些工作不满足收录标准，但设计值得参考。</p>
    <div class="scroll"><table class="wide"><thead><tr><th style="width:180px">工作</th><th>为什么没收录</th><th>值得看什么</th></tr></thead><tbody>${D.boundary.map((b) => `<tr><td>${b.work}</td><td>${b.why}</td><td>${b.value}</td></tr>`).join("")}</tbody></table></div>
    <h2>收录标准</h2><div class="body"><ul><li>带安全测试的环境：能运行，Agent 的动作会改变状态；环境由作者搭建或大幅扩展；能插入攻击并判断是否成功；别人能继续加任务。</li><li>不带安全测试的环境：有状态、能重置、代码公开。</li><li>纯数据集、静态题集和单步快照不收录。建在别人环境上的攻击或评测，记为那个环境的后续工作。</li></ul></div>`;
}
function detailPage(slug) {
  const n = D.notes.find((x) => x.slug === slug);
  if (!n) return `<p>没有这一条。<a href="#/table">回到对比表</a></p>`;
  const sec = (t, b) => (b ? `<h3>${t}</h3><div class="body">${b}</div>` : "");
  const facts = [["场景", esc(names("scenes", n.scenes))], ["架构", esc(names("arch", n.arch))], ["功能", n.funcs.length ? esc(names("funcs", n.funcs)) : "未记录"], ["具体应用", esc(n.products.join("、")) || "—"],
    ["攻击方式", esc(names("methods", n.methods))], ["怎么判定", esc(n.judge.map((j) => JUDGE()[j] || j).join("、"))], ["Agent 接口", esc(n.interface.join("、"))], ["建在什么之上", esc(n.built_on.join("、")) || "—"],
    ["许可", esc(n.license)], ["链接", n.links || "—"]];
  const tail = n.usage.includes("</table>") ? n.usage.split("</table>").pop() : n.usage;
  return `<div class="narrow"><p><a href="#/table">← 对比表</a></p><h1>${esc(n.name)}</h1>
    <p class="muted">${cat(n.category)} · ${esc(n.date)} · ${esc(n.venue)}${n.team ? " · " + n.team : ""}</p><p class="lead">${n.summary}</p>
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    <h2>发现</h2><div class="body">${n.findings || "<p>—</p>"}</div>
    <h2>怎么搭的</h2><div class="cols"><div>${sec("场景与服务", n.scene)}${sec("架构与技术栈", n.tech)}${sec("初始化、重置与并行", n.state)}</div><div>${sec("判定", n.judge_text)}${sec("加一个新场景要做什么", n.extend)}${sec("运行条件", n.runtime)}</div></div>
    <h2>怎么测攻防</h2>${sec("威胁模型与注入点", n.threat)}${sec("防御接入", n.defense)}${sec("自带的评测", n.bench)}
    <h2>后续工作${n.uses.length ? "（" + n.uses.length + "）" : ""}</h2><div class="body">${n.uses.length ? useTable(n) : ""}${tail}</div>
    <h2>局限</h2><div class="body">${n.limits || "<p>—</p>"}</div>
    <p class="muted small">核对依据：${n.basis} 核对日期 ${esc(n.checked_at)}。</p></div>`;
}

/* ------------------------------------------------------------------------ 路由 */

const ROUTES = { "": [panorama, drawPivot], table: [tablePage, drawTable], apps: [appsPage, drawApps], findings: [findingsPage, drawFindings], lineage: [lineagePage], boundary: [boundaryPage] };
const OLD = { list: "table", uses: "lineage" };
let route = "";
const scrolls = {};
let current = null;

const draw = () => ROUTES[route] && ROUTES[route][1] && ROUTES[route][1]();
function page() {
  const parts = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
  route = OLD[parts[0]] || parts[0];
  view.innerHTML = route === "s" ? detailPage(parts[1]) : (ROUTES[route] || ROUTES[""])[0]();
  if (route !== "s" && !ROUTES[route]) route = "";
  draw();
  for (const a of $$(".top nav a")) {
    const on = a.dataset.route === (route === "s" ? "table" : route);
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  tip.hidden = true;
}
function navigate() {
  if (current !== null) { const t = $(".tall"); scrolls[current] = [last, t ? t.scrollTop : 0, t ? t.scrollLeft : 0]; }
  page();
  current = location.hash;
  const [y, ty, tx] = scrolls[current] || [0, 0, 0], t = $(".tall");
  if (t) { t.scrollTop = ty; t.scrollLeft = tx; }
  window.scrollTo(0, y);
}
let last = 0;
window.addEventListener("scroll", () => { last = window.scrollY; }, { passive: true });

$(".top").addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { delete scrolls[a.getAttribute("href")]; if (a.getAttribute("href") === location.hash) window.scrollTo(0, 0); } });
view.addEventListener("change", (e) => {
  const id = e.target.dataset.set;
  if (!id) return;
  const [obj, key] = id.split(".");
  (obj === "ui" ? ui : f)[key] = e.target.value;
  if (key === "sort") ui.desc = ["date", "uses"].includes(ui.sort);
  if (["rows", "cols", "pivotCat"].includes(key)) { ui.pick = null; $$("[data-preset]").forEach((b) => b.classList.toggle("on", b.dataset.preset === ui.rows + "," + ui.cols)); }
  draw();
});
view.addEventListener("input", (e) => {
  if (e.target.id === "q") { f.q = e.target.value.trim(); drawTable(); }
  if (e.target.id === "q2") { const q = e.target.value.trim().toLowerCase(); $$("#uses details").forEach((d) => { d.hidden = !d.dataset.hay.includes(q); }); }
});
view.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.preset) { [ui.rows, ui.cols] = b.dataset.preset.split(","); ui.pick = null; page(); }
  else if (b.dataset.pick) {
    const p = b.dataset.pick.split(","), same = ui.pick && ui.pick.join() === p.join();
    ui.pick = same ? null : p; tip.hidden = true; drawPivot();
    if (!same) $("#picked").scrollIntoView({ block: "nearest" });
  }
  else if (b.dataset.toggle) { ui.closed.has(b.dataset.toggle) ? ui.closed.delete(b.dataset.toggle) : ui.closed.add(b.dataset.toggle); draw(); }
  else if (b.dataset.sort) { if (ui.sort === b.dataset.sort) ui.desc = !ui.desc; else { ui.sort = b.dataset.sort; ui.desc = ui.sort === "uses"; } $('[data-set="ui.sort"]').value = ui.sort; drawTable(); }
  else if ("clear" in b.dataset) { for (const k in f) f[k] = ""; page(); }
});
function showTip(e) {
  const t = e.target.closest && e.target.closest("[data-tip]");
  if (!t) { tip.hidden = true; return; }
  tip.textContent = t.dataset.tip; tip.hidden = false;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  tip.style.top = (r.top - h - 8 > 60 ? r.top - h - 8 : r.bottom + 8) + "px";
}
document.addEventListener("mouseover", showTip);
document.addEventListener("focusin", showTip);
document.addEventListener("scroll", () => { tip.hidden = true; }, true);

fetch("data.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((d) => { D = d; navigate(); window.addEventListener("hashchange", navigate); })
  .catch((e) => { console.error(e); view.innerHTML = "<p>数据没有读出来。本地预览要通过 HTTP 服务打开，不能直接双击文件。</p>"; });
