const paths = new WeakMap();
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
  const color = (v) =>
    !Number.isFinite(v)
      ? "var(--soft)"
      : v === 0
        ? "#ccdfea"
        : (v < 0
            ? ["#ffd8c8", "#fba58c", "#ed7056", "#b13d34"]
            : mode === 2
              ? ["#b3e6d9", "#6fcab1", "#19997a", "#05705e"]
              : ["#c1defe", "#82b6f7", "#468ae4", "#1456b3"])[
            Math.min(3, Math.floor(4 * Math.sqrt(Math.abs(v) / max)))
          ];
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
  if (pick)
    head +=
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
  let svgMap = "",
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
    let titleText =
      n + "　" + (has ? mapNames[dim] + " " + show(value) : "未单列");
    svgMap +=
      '<path fill-rule="evenodd" d="' +
      path(polys) +
      '" fill="' +
      (n ? (mode === 1 && has ? "#dbeaff" : color(value)) : "#93a8bd") +
      '" stroke="' +
      (n ? "var(--border-map)" : "#7b91ad") +
      '" stroke-width="1" ' +
      (has
        ? 'class="region" role="button" tabindex="0" aria-label="' +
          esc(titleText) +
          '" data-name="' +
          esc(n) +
          '" ' +
          act(() => chooseRegion(n))
        : "") +
      ">" +
      (n ? "<title>" + esc(titleText) + "</title>" : "") +
      "</path>";
    if (!p || !n) continue;
    let [x, y] = xy(p);
    if (
      mode !== 1 &&
      (ln || has) &&
      !["香港特别行政区", "天津市", "上海市", "北京市"].includes(n)
    ) {
      let name = ln
        ? n.slice(0, -1)
        : n.slice(0, /^(黑龙江|内蒙古)/.test(n) ? 3 : 2);
      labels += txt(
        x,
        y + 4,
        name,
        !Number.isFinite(value)
          ? "var(--muted)"
          : Math.abs(value) / max > 0.56
            ? "white"
            : "#23425c",
      );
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
      labels +=
        '<circle cx="' +
        u +
        '" cy="' +
        v +
        '" r="6" stroke="white" stroke-width="2" fill="' +
        colors[c] +
        '"/>' +
        txt(
          u + 10,
          v - 8,
          c +
            (ln && ["沧州", "蚌埠", "津京商超"].includes(c) ? "（省外）" : ""),
          colors[c],
          "start",
        );
    }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches)
    arcs = arcs.replace(/<circle [^>]*><animateMotion [^>]*\/><\/circle>/g, "");
  const map =
    '<svg viewBox="0 0 760 ' +
    (ln ? 580 : 685) +
    '" class="atlas" font-size="13">' +
    svgMap +
    '<g pointer-events="none">' +
    arcs +
    labels +
    "</g></svg>";
  const legend = !known.some((x) => Number.isFinite(x[2]))
    ? "当前范围没有可单列的地区或可比值。"
    : mode === 1
      ? "蓝色为大连，绿色为铁岭，橙色为蚌埠，紫色为沧州，粉色为津京商超（天津示意点）。线宽表示收入绝对值，走向仅示意销售归属。"
      : (mode === 2
          ? "绿色增加，红色减少。灰色未单列或缺少可比期。"
          : "蓝色越深数值越大，负值用红色，灰色未单列或均价不可算。") +
        " 最大绝对值 " +
        show(max);
  let list = known
    .filter((x) => Number.isFinite(x[2]))
    .sort((a, b) => b[2] - a[2]);
  let ranks = list
    .slice(0, 10)
    .map(
      ([n, g, v], i) =>
        '<button class="rank" ' +
        act(() => chooseRegion(n)) +
        ">" +
        rankRow(n, i, v, max, color(v), show(v)) +
        "</button>",
    )
    .join("");

  return (
    head +
    '<div class="grid mapgrid">' +
    box(
      ln ? "辽宁销售分布" : "全国销售分布",
      map + "<small>" + legend + "</small>",
      mapNames[dim],
    ) +
    box("区域排名 TOP 10", ranks || note("没有可单列地区"), mapNames[dim]) +
    "</div>" +
    note(
      "覆盖 " +
        A.coverage[+ln][0] +
        " 个" +
        (ln ? "城市" : "省级地区") +
        "，待归属 " +
        A.coverage[+ln][1] +
        " 行。点击辽宁查看城市。小样本区域不单列。地图来自 DataV GeoAtlas。",
    ) +
    statsTable(
      "区域汇总",
      Object.fromEntries(buckets.map(([n, g]) => [n, g[0]])),
    )
  );
}
