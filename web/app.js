const root = document.documentElement;
const mobile = matchMedia("(max-width:900px)"),
  dark = matchMedia("(prefers-color-scheme:dark)");
const themes = ["浅色", "深色", "跟随系统"];
function pref(key, v) {
  try {
    const storage = ["page", "scope", "month"].includes(key)
      ? sessionStorage
      : localStorage;
    if (v === undefined) return storage.getItem("pvm-period-" + key);
    storage.setItem("pvm-period-" + key, v);
  } catch {}
}
function theme(i) {
  if (!themes[i]) i = 2;
  pref("theme", i);
  root.dataset.theme = i === 1 || (i === 2 && dark.matches) ? "dark" : "light";
  $("theme").innerHTML = icon(i + 10) + "<span>" + themes[i] + "</span>";
  $("themes").innerHTML = themes
    .map(
      (s, j) =>
        '<button data-theme-id="' +
        j +
        '" aria-pressed="' +
        (j === i) +
        '">' +
        icon(10 + j) +
        s +
        "</button>",
    )
    .join("");
}
const applyTheme = () => theme(+(pref("theme") ?? 2));
dark.onchange = applyTheme;
applyTheme();
function toggleThemes(show) {
  $("themes").hidden = !show;
  $("theme").setAttribute("aria-expanded", show);
}
$("theme").onclick = () => toggleThemes($("themes").hidden);
$("period").insertAdjacentHTML("afterbegin", icon(13));
$("find").innerHTML = icon(8) + "<span>搜索</span><kbd>Ctrl K</kbd>";
$("collapse").innerHTML = icon(7);
$("info").innerHTML = icon(9);
$("info").onclick = () => $("rules").showModal();
root.dataset.compact = pref("compact") === "true";
$("collapse").onclick = () => {
  if (mobile.matches) return $("drawer").showModal();
  root.dataset.compact = root.dataset.compact !== "true";
  pref("compact", root.dataset.compact);
};
mobile.onchange = () => $("drawer").close();
const ids = [
  "overview",
  "map",
  "pvm",
  "products",
  "customers",
  "factories",
  "internal",
];
tab = Math.max(0, ids.indexOf(pref("page")));
const navButton = (s, i) =>
  '<button data-view="' +
  i +
  '" aria-label="' +
  s +
  '" title="' +
  s +
  '">' +
  icon(i) +
  "<span>" +
  s +
  "</span></button>";
for (const id of ["rail", "drawer"]) {
  $(id).innerHTML =
    '<div class="brand"><svg viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#295ed7"/><path d="M10 26V16M18 26V9M26 26V13" stroke="white" stroke-width="4"/></svg><span>PVM<small>销售经营分析</small></span></div><nav>' +
    pages
      .map(
        (s, i) =>
          (({
            0: '<div class="group">经营分析</div>',
            3: '<div class="group">专项分析</div>',
          })[i] || "") + navButton(s, i),
      )
      .join("") +
    '</nav><div class="navfoot"><button data-info title="指标口径" aria-label="指标口径">' +
    icon(9) +
    "<span>指标口径</span></button></div>";
}
$("search").oninput = () => {
  const q = $("search").value.toLowerCase().trim();
  $("results").innerHTML =
    [...pages, ...themes]
      .map((s, i) =>
        (s + " " + (ids[i] || "主题")).toLowerCase().includes(q)
          ? i < 7
            ? navButton(s, i)
            : '<button data-theme-id="' +
              (i - 7) +
              '">' +
              icon(i + 3) +
              s +
              "</button>"
          : "",
      )
      .join("") || note("无匹配项");
};
$("find").onclick = () => {
  $("search").value = "";
  $("search").oninput();
  $("commands").showModal();
  $("search").focus();
};
document.addEventListener("click", (e) => {
  const t = e.target;
  if (!t.closest("#theme")) toggleThemes(false);
  if (
    t.matches("dialog") &&
    document.elementFromPoint(e.clientX, e.clientY) === t
  ) {
    const b = t.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      t.close();
  }
  const btn = t.closest("button,[data-action]");
  if (!btn) return;
  const d = btn.dataset;
  btn.closest("dialog")?.close();
  if ("info" in d) $("info").click();
  if ("themeId" in d) theme(+d.themeId);
  if ("view" in d) {
    tab = +d.view;
    pref("page", ids[tab]);
    selected = "";
    draw();
    $("content").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if ("action" in d) {
    actions[d.action]();
    draw();
  }
  if ("metric" in d) {
    metric = +d.metric;
    draw();
  }
});
document.onkeydown = (e) => {
  const t = e.target;
  if (e.key === "Escape") toggleThemes(false);
  if (e.key === "Enter" && t === $("search"))
    $("results").querySelector("button")?.click();
  if (t.matches(".region") && [" ", "Enter"].includes(e.key)) {
    e.preventDefault();
    actions[t.dataset.action]();
    draw();
  }
  if (t.matches(".hit") && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    (e.key === "ArrowLeft" ? t.previousElementSibling : t.nextElementSibling)
      ?.closest(".hit")
      ?.focus();
  }
  if ((e.ctrlKey || e.metaKey) && !document.querySelector("dialog[open]")) {
    const id = { k: "find", b: "collapse" }[e.key.toLowerCase()];
    if (id) {
      e.preventDefault();
      $(id).click();
    }
  }
};
let activeRegion;
function highlight(name) {
  if (activeRegion === name) return;
  activeRegion = name;
  for (const el of document.querySelectorAll(".mapgrid .region,.mapgrid .rank"))
    el.classList.toggle(
      "linked",
      !!name && (el.dataset.name || el.dataset.link) === name,
    );
}
function tooltip(e) {
  const t = e.target,
    tip = $("tip");
  const target = t.closest(".region,.active-place,.mapgrid .rank");
  highlight(target?.dataset.name || target?.dataset.link);
  tip.hidden = !t.matches(".hit") && !target?.matches(".region,.active-place");
  if (tip.hidden) return;
  const b = (target || t).getBoundingClientRect();
  tip.textContent = (target || t).getAttribute("aria-label");
  tip.style.left =
    Math.max(
      4,
      Math.min(innerWidth - tip.offsetWidth - 5, (e.clientX || b.x) + 10),
    ) + "px";
  tip.style.top =
    Math.max(4, (e.clientY || b.y) - tip.offsetHeight - 10) + "px";
}
for (const ev of ["pointermove", "pointerdown", "focusin"])
  document.addEventListener(ev, tooltip);
document.addEventListener("pointerout", (e) => {
  if (
    e.target.closest(".region,.active-place,.mapgrid .rank") &&
    !e.relatedTarget?.closest?.(".region,.active-place,.mapgrid .rank")
  ) {
    highlight(null);
    $("tip").hidden = true;
  }
  if (e.pointerType === "mouse" && e.target.matches(".hit"))
    $("tip").hidden = true;
});
window.onscroll = () => {
  $("tip").hidden = true;
};
$("body").onchange = (e) => {
  if (e.target.id === "mapField") {
    field = +e.target.value;
    draw();
  }
};
async function unpack(s) {
  const raw = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return new Response(
    new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
let pending;
function lazyMap() {
  if (geo) return mapPage();
  pending ??= unpack(geometry)
    .then((g) => {
      geo = g;
      if (tab === 1) draw();
    })
    .catch(() => {
      pending = null;
      if (tab === 1) $("body").textContent = "地图加载失败，请刷新重试。";
    });
  return note("正在加载地图…");
}
let days, monthLabel, allViews, allFlows;
const filterIds = ["city", "kind", "revenue"];
try {
  const values = JSON.parse(pref("scope"));
  if (
    Array.isArray(values) &&
    filterIds.every((id, i) =>
      Array.from($(id).options).some((o) => o.value === values[i]),
    )
  ) {
    filterIds.forEach((id, i) => ($(id).value = values[i]));
    metric = Number(values[3] === 1);
  }
} catch {}
function draw() {
  if (!allViews) return;
  const t = $("month").value;
  views = allViews[t];
  internal = (allFlows[t] || []).filter((r) => r[1] !== "转食品厂");
  const [y, m] = t.split("-").map(Number);
  days = new Date(y, m, 0).getDate();
  monthLabel = y + " 年 " + m + " 月";
  $("period").innerHTML = icon(13) + monthLabel;
  pref("month", t);
  const inside = tab === 6;
  const units = Array.from($("city").options)
    .slice(1)
    .map((o) => o.value)
    .filter((c) => views["14-" + c + "-全部业务"]);
  let warning =
    "可单列的销售单位：" +
    units.join("、") +
    "。小样本计入合计。跨月比较请保持范围一致。";
  $("coverage").textContent = inside
    ? [
        internal.some((r) => r[1] === "转调理") ? "" : "本月缺少转调理原料表。",
        internal.some((r) => r[1] === "调拨") ? "" : "本月未提供调拨记录。",
        "内部流转与销售分开统计，缺失项不补零。",
      ].join("")
    : warning;
  for (const o of $("city").options)
    o.disabled =
      o.index > 0 &&
      !(inside
        ? internal.some((r) => r[0] === o.value)
        : views["14-" + o.value + "-全部业务"]);
  if ($("city").selectedOptions[0]?.disabled) $("city").selectedIndex = 0;
  if (!inside) {
    for (const o of $("kind").options)
      o.disabled = !views["14-" + $("city").value + "-" + o.value];
    if ($("kind").selectedOptions[0]?.disabled) $("kind").selectedIndex = 0;
  }
  pref(
    "scope",
    JSON.stringify([...filterIds.map((id) => $(id).value), metric]),
  );
  actions = [];
  tables.length = 0;
  $("tip").hidden = true;
  $("current").textContent = $("heading").textContent = pages[tab];
  document
    .querySelectorAll("nav button")
    .forEach((b) =>
      b.setAttribute(
        "aria-current",
        +b.dataset.view === tab ? "page" : "false",
      ),
    );
  $("kind").parentElement.hidden = $("revenue").parentElement.hidden =
    tab === 6;
  $("measure").hidden = ![0, 3, 4, 5].includes(tab);
  $("measure").innerHTML = ["收入", "净重"]
    .map(
      (n, i) =>
        '<button type="button" data-metric="' +
        i +
        '" aria-pressed="' +
        (metric === i) +
        '">' +
        n +
        "</button>",
    )
    .join("");
  A = views[[$("revenue").value, $("city").value, $("kind").value].join("-")];
  if (inside) {
    const rows = internal.filter(
      (r) => $("city").value === "全部工厂" || r[0] === $("city").value,
    );
    $("body").innerHTML =
      box(
        "月度内部流转",
        rows.length
          ? table(
              ["工厂", "业务", "净量", "单位"],
              rows.map(([c, k, v, u]) => [
                c,
                k.replace("（箱）", ""),
                v === null ? "不足 5 行，未单列" : fmt(v),
                u,
              ]),
            )
          : note("没有可展示的流转记录，不能据此认定数量为零。"),
      ) +
      note(
        "转调理按报表批次与文件名归月，转出数量暂按千克折吨。调拨按记账日期，箱数不折算为吨。蚌埠转食品厂表仅用于核对，避免与调拨重复。",
      );
    $("body").setAttribute("aria-busy", "false");
    return;
  }
  if (!Object.keys(A[0]).length)
    $("coverage").textContent +=
      " 每日分组均未达到公开展示门槛，仅显示月度指标。";
  const kpi = cards(
    ["销售收入", "销售净重", "加权均价", "往来客户", "销售 SKU"].map((n, i) => [
      n,
      fmt(A.total[i], i > 2 ? 0 : 2),
      ["万元", "吨", "元 / kg", "售达方 · 家", "物料 · 个"][i],
      Array.from({ length: days }, (_, d) => A[0][d + 1]?.[i]),
    ]),
  );
  let body = kpi;
  if (tab === 0)
    body +=
      '<div class="grid">' +
      (Object.keys(A[0]).length
        ? trend()
        : box(
            "每日销售趋势",
            note("各日少于 5 行或不足 2 名客户，不单列日趋势。"),
          )) +
      factory() +
      '</div><div class="grid half">' +
      ranking("产品大类", A[4]) +
      ranking("销售通路", A[3]) +
      "</div>";
  if (tab === 1) body = lazyMap();
  if (tab === 2) body = bridge();
  if (tab === 3)
    body += statsTable("产品大类", A[4]) + statsTable("产品细类", A[5]);
  if (tab === 4) {
    body += box(
      "客户主档匹配",
      note(
        "本期销售 " +
          fmt(A.customers[0], 0) +
          " 行。数据目录没有完整客户主档，无法核算匹配率。客户数及集中度按销售凭证中的售达方编码统计。",
      ),
    );
  }
  if (tab === 4)
    body +=
      box(
        "客户集中度",
        Object.keys(A.share).length
          ? table(
              ["客户范围", "收入占比"],
              Object.entries(A.share).map(([n, x]) => [
                "前 " + n + " 家",
                fmt(x, 1) + "%",
              ]),
            )
          : "<p>客户数不足，不单列。</p>",
      ) + statsTable("通路表现", A[3]);
  if (tab === 5)
    body += statsTable("工厂对标", A[1]) + statsTable("业务构成", A[2]);
  $("body").innerHTML = body;
  document.querySelectorAll("[data-stats]").forEach(mountTable);
  $("body").setAttribute("aria-busy", "false");
}
$("filters").onchange = () => {
  selected = "";
  draw();
};
$("reset").onclick = () => {
  document
    .querySelectorAll("#filters select:not(#month)")
    .forEach((s) => (s.selectedIndex = 0));
  mode = field = metric = late = 0;
  ln = false;
  selected = "";
  draw();
};

new ResizeObserver(() => {
  const next = $("content").clientWidth < 590;
  if (next !== narrow) {
    narrow = next;
    if (tab === 0) draw();
  }
}).observe($("content"));
unpack(payload)
  .then((data) => {
    [allViews, allFlows] = data;
    const keys = Object.keys(allViews).sort().reverse();
    keys.forEach((t) => $("month").add(new Option(t, t)));
    if (keys.includes(pref("month"))) $("month").value = pref("month");
    draw();
  })
  .catch((err) => {
    console.error(err);
    $("body").textContent = "看板加载失败，请刷新或使用新版浏览器。";
  });
