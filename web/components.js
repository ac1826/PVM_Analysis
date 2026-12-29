const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const fmt = (n, k = 2) =>
    Number.isFinite(n)
      ? n.toLocaleString("zh-CN", {
          minimumFractionDigits: k,
          maximumFractionDigits: k,
        })
      : "—",
  money = (n) => fmt(n / 1e4),
  price = (a, q) => (q > 0 ? a / q : NaN);

let views,
  geo,
  internal,
  A,
  tab = 0,
  mode = 0,
  field = 0,
  metric = 0,
  actions = [],
  ln = false,
  selected = "",
  late = 0;
const pages = [
  "经营总览",
  "销售地图",
  "PVM 差异",
  "产品分析",
  "客户与通路",
  "工厂对标",
  "转调理与调拨",
];
const act = (fn) => 'data-action="' + (actions.push(fn) - 1) + '"';
const icons = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15",
  "M3 3v18h18M7 16v-5m5 1V5m5 10V8",
  "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10",
  "M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21a8 7 0 0 1 16 0M17 4q6 4 0 8M19 15q3 1 3 6",
  "M4 20V9h4v11zM10 20V3h4v17zM16 20V6h4v14z",
  "M3 7h18l-5-5M21 17H3l5 5",
  "M3 3h18v18H3zM9 3v18",
  "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 12v5m0-10v1",
  "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z",
  "M3 4h18v13H3zM12 17v4m-5 0h10",
  "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
  "M6 4l6 8 6-8M6 12h12M6 16h12M12 12v9",
  "M3 17l6-6 4 4 8-9m-6 0h6v6",
];
const icon = (i) =>
  '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
  icons[i] +
  '"/></svg>';
function title(name, extra = "") {
  return (
    '<div class="title"><h2>' +
    name +
    "</h2>" +
    (extra ? "<small>" + extra + "</small>" : "") +
    "</div>"
  );
}
const box = (n, s, e = "") => "<section>" + title(n, e) + s + "</section>",
  note = (s) => '<div class="note">' + s + "</div>";
const table = (h, r) =>
  '<div class="scroll"><table><thead><tr>' +
  h.map((x) => "<th>" + x + "</th>").join("") +
  "</tr></thead><tbody>" +
  r
    .map(
      (row) => "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";

function spark(v, c) {
  const good = v.filter(Number.isFinite),
    lo = Math.min(...good),
    hi = Math.max(...good);
  const path = v
    .map((x, i) =>
      Number.isFinite(x)
        ? (Number.isFinite(v[i - 1]) ? "L" : "M") +
          (i * 99) / (days - 1) +
          "," +
          (29 - (25 * (x - lo)) / (hi - lo || 1))
        : "",
    )
    .join("");
  return (
    '<svg aria-hidden="true" class="spark" viewBox="0 0 100 32" preserveAspectRatio="none"><path fill="none" stroke="' +
    c +
    '" stroke-width="2" d="' +
    path +
    '"/></svg>'
  );
}
function cards(a) {
  return (
    '<div class="cards ' +
    (a.length === 3 ? "three" : "") +
    '">' +
    a
      .map(
        ([l, v, u, s], i) =>
          '<section class="' +
          (i ? "" : "hero") +
          '"><div class="metric-head">' +
          l +
          icon([14, 5, 15, 4, 3][i]) +
          '</div><div class="big">' +
          v +
          "</div><small>" +
          u +
          "</small>" +
          (s
            ? spark(
                s,
                i ? (i === 2 ? "var(--positive)" : "var(--bar)") : "#cbe5ff",
              )
            : "") +
          "</section>",
      )
      .join("") +
    "</div>"
  );
}
const txt = (x, y, v, c = "var(--muted)", a = "middle") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" text-anchor="' +
  a +
  '" fill="' +
  c +
  '">' +
  v +
  "</text>";
