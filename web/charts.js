const unit = () => (metric ? "吨" : "万元");
function svg(s, h = 262, width = 800) {
  return (
    '<div class="chart"><svg class="plot" viewBox="0 0 ' +
    width +
    " " +
    h +
    '" font-size="12" fill="var(--muted)">' +
    s +
    "</svg></div>"
  );
}
let narrow = false;
function trend() {
  let values = Array.from({ length: days }, (_, i) => [
    i + 1,
    A[0][i + 1]?.[metric] ?? NaN,
    A[0][i + 1]?.[2] ?? NaN,
  ]);
  let low = Math.min(0, ...values.map((x) => x[1]).filter(Number.isFinite)),
    high =
      Math.max(1, ...values.map((x) => x[1]).filter(Number.isFinite)) * 1.06;
  let prices = values.map((x) => x[2]).filter(Number.isFinite),
    pmax = Math.max(1, ...prices) * 1.08,
    pmin = Math.min(pmax * 0.8, ...prices);
  pmin -= Math.max(0.01, Math.abs(pmin) * 0.08);
  const width = narrow ? 380 : 720,
    span = width - 106;
  let s = "",
    w = span / values.length,
    y = (n) => 220 - (196 * (n - low)) / (high - low),
    prev;
  for (let j = 0; j <= 4; j++) {
    let py = 220 - 49 * j;
    s +=
      '<path stroke="var(--line)" stroke-dasharray="4 4" d="M55 ' +
      py +
      "h" +
      span +
      '"/>' +
      txt(
        46,
        py + 4,
        fmt(low + (j * (high - low)) / 4, high < 5 ? 2 : 0),
        undefined,
        "end",
      ) +
      txt(
        width - 44,
        py + 4,
        fmt(pmin + (j * (pmax - pmin)) / 4, 1),
        "var(--positive)",
        "start",
      );
  }
  values.forEach(([d, v, p], i) => {
    let x = 55 + w * (i + 0.5),
      py = 220 - (196 * (p - pmin)) / (pmax - pmin),
      bw = Math.min(38, w * 0.61);
    if (!narrow || i === 0 || d % 5 === 0) s += txt(x, 244, d);
    if (Number.isFinite(v))
      s +=
        '<rect rx="3" fill="' +
        (v < 0 ? "var(--negative)" : "var(--bar)") +
        '" x="' +
        (x - bw / 2) +
        '" y="' +
        Math.min(y(v), y(0)) +
        '" width="' +
        bw +
        '" height="' +
        Math.abs(y(v) - y(0)) +
        '"/>';
    if (Number.isFinite(p)) {
      if (prev)
        s +=
          '<path stroke="var(--positive)" stroke-width="2.6" d="M' +
          prev +
          " L" +
          x +
          " " +
          py +
          '"/>';
      s +=
        '<circle cx="' +
        x +
        '" cy="' +
        py +
        '" r="3.5" fill="var(--positive)" stroke="white"/>';
      prev = x + " " + py;
    } else prev = null;
  });
  values.forEach(([d, v, p], i) => {
    const label =
      monthLabel +
      " " +
      d +
      " 日　" +
      (Number.isFinite(v)
        ? fmt(v) + " " + unit() + "　均价 " + fmt(p) + " 元/kg"
        : "未单列");
    s +=
      '<rect class="hit" tabindex="' +
      (i ? -1 : 0) +
      '" aria-label="' +
      label +
      '" x="' +
      (55 + i * w) +
      '" y="5" width="' +
      w +
      '" height="248"/>';
  });
  return box(
    "每日销售趋势",
    svg(s, 258, width),
    '<span class="legend"><span style="color:var(--accent)">■ ' +
      (metric ? "净重（吨）" : "收入（万元）") +
      '</span><span class="pos">● 均价（元/kg）</span></span>',
  );
}
function rankRow(n, i, v, max, color, num) {
  return (
    '<span class="index">' +
    (i + 1) +
    '</span><span class="name" title="' +
    esc(n) +
    '">' +
    esc(n) +
    '</span><span class="track"><i style="background:' +
    color +
    ";width:" +
    (100 * Math.abs(v)) / max +
    '%"></i></span><b>' +
    num +
    "</b>"
  );
}
function ranking(name, groups) {
  const items = Object.entries(groups)
    .sort((a, b) => b[1][metric] - a[1][metric])
    .slice(0, 8);
  const max = Math.max(0.001, ...items.map((x) => Math.abs(x[1][metric])));
  return box(
    name,
    '<div class="ranks">' +
      (items
        .map(
          ([n, r], i) =>
            '<div class="rank">' +
            rankRow(
              n,
              i,
              r[metric],
              max,
              r[metric] < 0 ? "var(--negative)" : "var(--bar)",
              fmt(r[metric]),
            ) +
            "</div>",
        )
        .join("") || note("无可单列分组")) +
      "</div>",
    unit(),
  );
}
function factory() {
  let total = A.total[metric],
    offset = 0,
    arcs = "";
  const items = Object.entries(A[1]).sort(
    (a, b) => b[1][metric] - a[1][metric],
  );
  const ratio =
    total > 0 &&
    items.every(([, r]) => r[metric] >= 0) &&
    items.reduce((s, [, r]) => s + r[metric], 0) <= total + 0.02;
  const list = items
    .map(([name, r], i) => {
      const color = [
          "var(--bar)",
          "var(--positive)",
          "var(--third)",
          "#db8530",
          "#ce3d81",
        ][i],
        pct = ratio ? (100 * r[metric]) / total : 0;
      arcs +=
        '<circle cx="60" cy="60" r="50" stroke="' +
        color +
        '" pathLength="100" stroke-dasharray="' +
        Math.max(0, pct - 0.6) +
        ' 100" stroke-dashoffset="' +
        -offset +
        '"/>';
      offset += pct;
      return (
        '<button class="factrow" title="均价 ' +
        fmt(r[2]) +
        ' 元/kg" ' +
        act(() => {
          $("city").value = name;
        }) +
        '><i class="swatch" style="background:' +
        color +
        '"></i><span>' +
        esc(name) +
        "</span><b>" +
        fmt(r[metric]) +
        "</b><small>" +
        (ratio ? fmt(pct, 1) + "%" : "—") +
        "</small></button>"
      );
    })
    .join("");
  return (
    '<section class="factory">' +
    title("工厂表现", unit()) +
    (ratio
      ? '<div class="ringbox"><svg viewBox="0 0 120 120" fill="none" stroke-width="14" transform="rotate(-90)"><circle cx="60" cy="60" r="50" stroke="var(--soft)"/>' +
        arcs +
        '</svg><div class="ringlabel">' +
        (metric ? "净重" : "收入") +
        "占比<small>" +
        items.length +
        " 家工厂</small></div></div>"
      : "") +
    '<div class="factlist">' +
    (list || note("无可单列分组")) +
    "</div></section>"
  );
}
function bridge() {
  let tools =
    '<div class="tools"><div class="segments">' +
    [
      `1–15 日 → 16–${days} 日`,
      `${days - 13}–${days - 7} 日 → ${days - 6}–${days} 日`,
    ]
      .map(
        (s, i) =>
          '<button aria-pressed="' +
          (late === i) +
          '" ' +
          act(() => (late = i)) +
          ">" +
          s +
          "</button>",
      )
      .join("") +
    "</div></div>";
  if (!A.pvm[late])
    return (
      tools + note("对比期没有足够的可公开记录。请切换对比区间或扩大筛选范围。")
    );
  let [begin, end, delta, ...effects] = A.pvm[late].map((x) => x * 10000);
  let names = ["销量 V", "结构 M", "价格 P", "新增", "退出", "退货及调整"],
    steps = [begin, ...effects, end],
    bars = [],
    val = 0;
  steps.forEach((v, i) => {
    if (i === 7) val = 0;
    bars.push([val, val + v]);
    val += v;
  });
  let max = Math.max(...bars.flat(), 1),
    min = Math.min(...bars.flat()),
    y = (x) => 205 - (165 * (x - min)) / (max - min);
  let s = '<path stroke="var(--line)" d="M3 ' + y(0) + 'H795"/>';
  bars.forEach(([u, v], i) => {
    let x = i * 100 + 18,
      c =
        i === 0 || i === 7
          ? "var(--bar)"
          : v >= u
            ? "var(--positive)"
            : "var(--negative)";
    s +=
      '<rect x="' +
      x +
      '" y="' +
      Math.min(y(u), y(v)) +
      '" width="64" height="' +
      Math.max(1, Math.abs(y(u) - y(v))) +
      '" rx="3" fill="' +
      c +
      '"/>' +
      txt(
        x + 32,
        Math.min(y(u), y(v)) - 9,
        (i > 0 && i < 7 && v > u ? "+" : "") + money(v - u),
        c,
      ) +
      txt(x + 32, 230, ["基期", ...names, "本期"][i]);
    if (i < 7)
      s +=
        '<path stroke="#8aa2bd" stroke-dasharray="3 3" d="M' +
        (x + 64) +
        " " +
        y(v) +
        'h36"/>';
  });

  return (
    tools +
    cards([
      ["基期收入", money(begin), "万元"],
      ["本期收入", money(end), "万元"],
      ["收入变化", money(delta), "万元"],
    ]) +
    box(
      "收入变动瀑布图",
      '<div class="waterfall">' + svg(s, 245) + "</div>",
      "万元 · 绿色增加 / 红色减少",
    ) +
    box(
      "变动贡献",
      table(names, [
        effects.map(
          (e) =>
            '<span class="' +
            (e < 0 ? "neg" : "pos") +
            '">' +
            (e > 0 ? "+" : "") +
            money(e) +
            "</span>",
        ),
      ]),
      "万元",
    ) +
    note(
      "按工厂、业务和物料配对正净重 OR 单据，其他单据与非正净重单列。新增与退出按所选两期判断。",
    )
  );
}
