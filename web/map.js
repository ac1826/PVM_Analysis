const paths = new WeakMap();
const mainlandPaths = new WeakMap();
const mapNames = [
  "销售收入（万元）",
  "销售净重（吨）",
  "均价（元/kg）",
  "客户数",
  "SKU 数",
  "收入变化（万元）",
  "销量贡献（万元）",
  "结构贡献（万元）",
  "价格贡献（万元）",
];

function chooseRegion(n) {
  if (n === "辽宁省") {
    ln = true;
    selected = "";
  } else selected = n;
}
function mapPage() {
  const shape = geo[+ln],
    dim = mode === 1 ? 0 : field;
  const buckets = Object.entries(A.map[+ln]).map(([n, g]) => [
    n,
    g,
    dim < 5 ? g[0][dim] : g[1]?.[dim - 3],
  ]);
  const known = buckets.filter(([n]) => shape.some((x) => x[0] === n));
  const dict = new Map(known.map(([n, g, v]) => [n, v]));
  const max = Math.max(
    0.001,
    ...Array.from(dict.values()).filter(Number.isFinite).map(Math.abs),
  );
  const show = (v) =>
    Number.isFinite(v) ? fmt(v, dim === 3 || dim === 4 ? 0 : 2) : "无可比值";
  const positive =
    mode === 2
      ? ["#b5eddc", "#5bcba9", "#09816b", "#03594e"]
      : ["#bddcff", "#77b6ff", "#306dd0", "#123f99"];
  const negative = ["#ffd7c6", "#ff9c7d", "#c94a39", "#8c2432"];
  const color = (v) =>
    !Number.isFinite(v)
      ? "var(--land)"
      : v === 0
        ? "#ccdfea"
        : (v < 0 ? negative : positive)[
            Math.min(3, Math.floor(4 * Math.sqrt(Math.abs(v) / max)))
          ];
  const leaders = {
    北京市: [633, 212],
    天津市: [636, 240],
    上海市: [624, 310],
    香港特别行政区: [550, 439],
    澳门特别行政区: [477, 474],
    江苏省: [622, 279],
    浙江省: [611, 347],
    宁夏回族自治区: [365, 195],
  };
  const offsets = {
    河北省: [3, 1],
    内蒙古自治区: [-25, 34],
    山西省: [-7, -1],
    安徽省: [-4, 0],
    重庆市: [-8, 2],
    江西省: [-5, 4],
    福建省: [2, 6],
    山东省: [2, 3],
    湖北省: [-3, 0],
    辽宁省: [-5, 0],
    广东省: [-3, -5],
    陕西省: [-2, 9],
    甘肃省: [-10, 0],
    黑龙江省: [-3, -4],
    辽阳市: [12, 0],
    鞍山市: [0, -2],
    吉林省: [-3, -4],
  };
  let tools = ["区域分布", "工厂流向", "区域 PVM"]
    .map(
      (n, i) =>
        '<button aria-pressed="' +
        (mode === i) +
        '" ' +
        act(() => {
          mode = i;
          selected = "";
          field = i === 2 ? 5 : 0;
        }) +
        ">" +
        n +
        "</button>",
    )
    .join("");
  tools = '<div class="segments">' + tools + "</div>";
  if (mode !== 1)
    tools +=
      '<select id="mapField" aria-label="地图指标">' +
      mapNames
        .map((n, i) =>
          (mode === 2 ? i > 4 : i < 5)
            ? '<option value="' +
              i +
              '" ' +
              (dim === i ? "selected" : "") +
              ">" +
              n +
              "</option>"
            : "",
        )
        .join("") +
      "</select>";

  if (ln)
    tools +=
      "<button " +
      act(() => {
        ln = false;
        selected = "";
      }) +
      ">返回全国</button>";
  let head = '<div class="tools">' + tools + "</div>";
  if (mode === 2)
    head += note(
      monthLabel + " 16–" + days + " 日对比 1–15 日，按区域独立拆分。",
    );
  const pick = buckets.find((x) => x[0] === selected);
  let details = "";
  if (pick)
    details =
      mode === 2
        ? box(
            esc(selected),
            table(mapNames.slice(5), [
              mapNames.slice(5).map((_, i) => fmt(pick[1][1]?.[i + 2])),
            ]),
            "万元",
          )
        : statsTable(selected, { [selected]: pick[1][0] });
  const proj = ([x, y]) =>
    ln
      ? [(x - 118.3) * 78 + 48, (43.9 - y) * 92 + 15]
      : [(x - 72) * 11.5 + 10, (54.5 - y) * 12.6 + 12];
  const xy = (p) => proj(p).map((x) => +x.toFixed(1));
  const path = (polys) => {
    if (!paths.has(polys))
      paths.set(
        polys,
        polys
          .map((poly) =>
            poly
              .map(
                (ring) =>
                  "M" + ring.map((p) => xy(p).join(",")).join("L") + "Z",
              )
              .join(""),
          )
          .join(""),
      );
    return paths.get(polys);
  };
  let offshore = "",
    svgMap = "",
    labels = "",
    arcs = "";
  const anchors = {
    津京商超: [117.2, 39.12],
    沧州: [116.84, 38.3],
    大连: geo[1].find((x) => x[0] === "大连市")[1],
    铁岭: geo[1].find((x) => x[0] === "铁岭市")[1],
    蚌埠: geo[2].find((x) => x[0] === "蚌埠市")[1],
  };
  const colors = {
    津京商超: "#ce3d81",
    沧州: "#9d4edd",
    大连: "#1161c5",
    铁岭: "#008870",
    蚌埠: "#cf6314",
  };
  for (const [n, p, polys] of shape) {
    let value = dict.get(n),
      has = dict.has(n);
    const titleText =
      n +
      "　" +
      mapNames[dim] +
      " " +
      show(value) +
      (mode === 1
        ? "\n" +
          Object.entries(A.map[+ln][n]?.[2] || {})
            .map(([c, x]) => c + " " + fmt(x) + " 万元")
            .join("\n")
        : "") +
      (n === "辽宁省" ? "\n点击查看城市" : "");
    const action = has ? act(() => chooseRegion(n)) : "";
    if (!ln && (n === "海南省" || !n)) {
      offshore +=
        '<path d="' +
        path(polys) +
        '" fill="' +
        (n ? color(value) : "var(--muted)") +
        '" stroke="' +
        (n ? "var(--land-name)" : "var(--muted)") +
        '" stroke-width="2.2"/>';
    }
    if (!ln && (!n || n === "海南省")) {
      if (!mainlandPaths.has(polys))
        mainlandPaths.set(
          polys,
          polys.filter((poly) => poly[0].some((point) => point[1] >= 18.1)),
        );
    }
    svgMap +=
      '<path fill-rule="evenodd" d="' +
      path(mainlandPaths.get(polys) || polys) +
      '" fill="' +
      (n ? (mode === 1 && has ? "#dbeaff" : color(value)) : "#93a8bd") +
      '" stroke="' +
      (n ? "var(--border-map)" : "#7b91ad") +
      '" stroke-width="1" ' +
      (has
        ? 'class="region' +
          (n === selected ? " chosen" : "") +
          '" role="button" tabindex="0" aria-label="' +
          esc(titleText) +
          '" data-name="' +
          esc(n) +
          '" ' +
          action
        : "") +
      ">" +
      (n && !has ? "<title>" + esc(n) + "　未单列</title>" : "") +
      "</path>";
    if (!p || !n) continue;
    let [x, y] = xy(p);
    if (mode !== 1) {
      const name = ln
        ? n.slice(0, -1)
        : n.slice(0, /^(黑龙江|内蒙古)/.test(n) ? 3 : 2);
      const leader = leaders[n],
        [dx, dy] = offsets[n] || [0, 0];
      const [tx, ty] = leader || [x + dx, y + dy];
      const ink = leader
        ? "var(--ink)"
        : !Number.isFinite(value)
          ? "var(--land-name)"
          : Math.abs(value) / max >= 0.25
            ? "#ffffff"
            : "#12305a";
      const outline = leader ? "var(--sea)" : color(value);
      labels +=
        '<g stroke="' +
        outline +
        '" stroke-width="2.7" paint-order="stroke" stroke-linejoin="round" class="place ' +
        (has ? (leader ? "active-place" : "inside-place") : "quiet") +
        '" ' +
        (has
          ? 'data-link="' +
            esc(n) +
            '" aria-label="' +
            esc(titleText) +
            '" ' +
            action
          : "") +
        ">";
      if (leader) {
        const end = tx + (tx > x ? -19 : 19);
        labels +=
          '<path d="M' +
          x +
          " " +
          y +
          " L" +
          (end + (tx > x ? -10 : 10)) +
          " " +
          ty +
          " H" +
          end +
          '" fill="none" stroke="var(--muted)" stroke-width="1.1"/><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="2.7" fill="' +
          (has ? color(value) : "var(--land-name)") +
          '" stroke="var(--panel)"/>';
      }
      labels += txt(tx, ty + 5, name, ink) + "</g>";
    }
    if (mode === 1 && has) {
      for (let [c, g] of Object.entries(known.find((v) => v[0] === n)[1][2])) {
        let [u, v] = xy(anchors[c]),
          amt = g;
        if (ln && ["沧州", "蚌埠", "津京商超"].includes(c)) {
          u = 125;
          v = c === "津京商超" ? 420 : c === "沧州" ? 355 : 525;
        }
        let bend = Math.max(18, Math.hypot(x - u, y - v) * 0.21);
        let d =
          "M" +
          u +
          "," +
          v +
          " Q" +
          ((x + u) / 2 + bend) +
          "," +
          ((y + v) / 2 - bend) +
          " " +
          x +
          "," +
          y;
        arcs +=
          '<path d="' +
          d +
          '" stroke="' +
          colors[c] +
          '" fill="none" opacity=".75" stroke-width="' +
          (1 + Math.min(7, 6 * Math.sqrt(Math.abs(amt) / (max || 1)))) +
          '"><title>' +
          c +
          " → " +
          n +
          "　" +
          money(amt * 10000) +
          ' 万元</title></path><circle fill="' +
          colors[c] +
          '" r="2.6"><animateMotion dur="3s" repeatCount="indefinite" path="' +
          d +
          '"/></circle>';
      }
      arcs += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="#294971"/>';
    }
  }
  if (mode === 1)
    for (let c of new Set(known.flatMap((x) => Object.keys(x[1][2])))) {
      let [u, v] =
        ln && ["沧州", "蚌埠", "津京商超"].includes(c)
          ? [125, c === "津京商超" ? 420 : c === "沧州" ? 355 : 525]
          : xy(anchors[c]);
      const [x, y] = ln
        ? [u, v - 23]
        : {
            津京商超: [451, 154],
            沧州: [420, 221],
            铁岭: [674, 140],
            大连: [678, 202],
            蚌埠: [640, 302],
          }[c];
      const label =
        c + (ln && ["沧州", "蚌埠", "津京商超"].includes(c) ? "（省外）" : "");
      const width = label.length * 15 + 18;
      labels += `<path d="M${u} ${v} L${x} ${y}" stroke="${colors[c]}" stroke-width="1.7"/>
        <circle cx="${u}" cy="${v}" r="6" stroke="white" stroke-width="2" fill="${colors[c]}"/>
        <rect x="${x - width / 2}" y="${y - 13}" width="${width}" height="26" rx="6" stroke="${colors[c]}" fill="var(--panel)"/>
        ${txt(x, y + 5, label, "var(--ink)")}`;
    }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches)
    arcs = arcs.replace(/<circle [^>]*><animateMotion [^>]*\/><\/circle>/g, "");
  // Reuse the Hainan and maritime outlines at a separate inset scale.
  const inset = ln
    ? ""
    : `<g pointer-events="none"><rect x="651" y="338" width="100" height="153" rx="5" fill="var(--sea)" stroke="var(--divider-map)"/>
    <svg x="654" y="341" width="94" height="128" viewBox="407 383 200 292" overflow="hidden">${offshore}</svg>
    ${txt(701, 484, "南海诸岛", "var(--muted)")}</g>`;
  const map = `<div class="mapframe"><div class="mapscroll" tabindex="0" aria-label="地图，放大后可滚动"><svg viewBox="${ln ? "52 25 620 510" : "0 0 760 501"}" class="atlas" font-size="15" overflow="hidden">
  <g id="landscape">${svgMap}</g><g pointer-events="none">${arcs}</g><g class="names">${labels}</g>${inset}</svg></div>
  <div class="zoom"><button data-scale="1" aria-label="放大地图">＋</button><button data-scale="-1" aria-label="缩小地图" disabled>−</button><button data-scale="0" aria-label="还原地图" disabled>还原</button></div></div>`;
  const swatch = (c) => '<i style="background:' + c + '"></i>';
  const ramp = (label, colors) =>
    "<span>" + label + "<b>" + colors.map(swatch).join("") + "</b></span>";
  const visible = known.filter((x) => Number.isFinite(x[2]));
  const legend =
    '<div class="mapkey">' +
    (!visible.length
      ? "当前范围没有可单列的地区或可比值。"
      : mode === 1
        ? Object.entries(colors)
            .filter(([c]) => known.some((x) => c in x[1][2]))
            .map(([c, v]) => "<span>" + swatch(v) + c + "</span>")
            .join("") + "<span>线宽表示收入绝对值</span>"
        : (visible.some((x) => x[2] > 0)
            ? ramp(mode === 2 ? "增加" : "低 → 高", positive)
            : "") +
          (visible.some((x) => x[2] < 0)
            ? ramp(mode === 2 ? "减少" : "负值", negative)
            : "") +
          "<span>" +
          swatch("var(--land)") +
          "未单列或不可比</span><span>最大绝对值 " +
          show(Math.max(...visible.map((x) => Math.abs(x[2])))) +
          "</span>") +
    "</div>";
  let list = known
    .filter((x) => Number.isFinite(x[2]))
    .sort((a, b) => b[2] - a[2]);
  let ranks = list
    .slice(0, 10)
    .map(
      ([n, g, v], i) =>
        '<button class="rank" data-link="' +
        esc(n) +
        '" aria-pressed="' +
        (selected === n) +
        '" ' +
        act(() => chooseRegion(n)) +
        ">" +
        rankRow(n, i, v, max, color(v), show(v)) +
        "</button>",
    )
    .join("");

  return (
    head +
    '<div class="grid mapgrid">' +
    box(ln ? "辽宁销售分布" : "全国销售分布", map + legend, mapNames[dim]) +
    box("区域排名 TOP 10", ranks || note("没有可单列地区"), mapNames[dim]) +
    "</div>" +
    details +
    note(
      "覆盖 " +
        A.coverage[+ln][0] +
        " 个" +
        (ln ? "城市" : "省级地区") +
        "，待归属 " +
        A.coverage[+ln][1] +
        " 行。" +
        (ln ? "" : dict.has("辽宁省") ? "点击辽宁查看城市。" : "") +
        (mode === 1 ? "流向仅示意销售归属。" : "") +
        "小样本区域不单列。地图来自 DataV GeoAtlas。",
    ) +
    statsTable(
      "区域汇总",
      Object.fromEntries(buckets.map(([n, g]) => [n, g[0]])),
    )
  );
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-scale]");
  if (!btn) return;
  const frame = btn.closest(".mapframe"),
    scroll = frame.querySelector(".mapscroll"),
    svg = scroll.querySelector("svg");
  const n = Number(btn.dataset.scale),
    level = n
      ? Math.min(4, Math.max(0, Number(frame.dataset.level || 0) + n))
      : 0;
  frame.dataset.level = level;
  const x = (scroll.scrollLeft + scroll.clientWidth / 2) / scroll.scrollWidth,
    y = (scroll.scrollTop + scroll.clientHeight / 2) / scroll.scrollHeight;
  if (!frame.style.height) frame.style.height = frame.offsetHeight + "px";
  scroll.style.height = "100%";
  svg.classList.toggle("enlarged", level > 0);
  svg.style.width = 100 + level * 50 + "%";
  scroll.scrollLeft = x * scroll.scrollWidth - scroll.clientWidth / 2;
  scroll.scrollTop = y * scroll.scrollHeight - scroll.clientHeight / 2;
  if (!level) {
    frame.style.height = "";
    scroll.style.height = "";
  }
  for (const b of frame.querySelectorAll("button"))
    b.disabled = Number(b.dataset.scale) > 0 ? level === 4 : level === 0;
});
