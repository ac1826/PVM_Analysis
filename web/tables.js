const tables = [];
function statsTable(name, groups) {
  const rows = Object.entries(groups).map(([k, v]) => [k, ...v]);
  if (rows.length < 2)
    return box(
      esc(name),
      rows.length
        ? table(headers, [formatRow(rows[0])])
        : note("该范围没有可单列的汇总。"),
    );
  tables.push(rows);
  return box(
    esc(name),
    '<div data-stats="' + (tables.length - 1) + '"></div>',
    rows.length + " 组",
  );
}
const headers = [
  "分组",
  "收入 / 万元",
  "净重 / 吨",
  "均价 / 元/kg",
  "客户数",
  "SKU 数",
];
const formatRow = (row) =>
  row.map((x, i) => (i ? fmt(x, i > 3 ? 0 : 2) : esc(x)));
function mountTable(el) {
  const rows = tables[el.dataset.stats],
    hidden = new Set();
  let sort = metric + 1,
    dir = -1,
    size = 10,
    page = 0;
  el.innerHTML =
    '<div class="searchbar"><input aria-label="搜索分组" placeholder="搜索分组" type="search"><div class="spacer"></div><details class="columns"><summary>显示列</summary><div>' +
    headers
      .slice(1)
      .map(
        (h, i) =>
          '<label><input type="checkbox" checked value="' +
          (i + 1) +
          '">' +
          h +
          "</label>",
      )
      .join("") +
    '</div></details></div><div class="data"></div>';
  const search = el.querySelector("input"),
    data = el.querySelector(".data");
  function render() {
    const q = search.value.trim().toLowerCase();
    const list = rows
      .filter((r) => r[0].toLowerCase().includes(q))
      .sort((a, b) => {
        const x = a[sort],
          y = b[sort];
        if (!sort) return dir * x.localeCompare(y, "zh-CN");
        if (!Number.isFinite(x) || !Number.isFinite(y))
          return Number.isFinite(y) - Number.isFinite(x);
        return dir * (x - y);
      });
    const visible = (_, i) => !hidden.has(i),
      pages = Math.ceil(list.length / size);
    const head = headers
      .map(
        (h, i) =>
          '<button data-sort="' +
          i +
          '">' +
          h +
          (sort === i ? (dir > 0 ? " ↑" : " ↓") : " ↕") +
          "</button>",
      )
      .filter(visible);
    data.innerHTML = list.length
      ? table(
          head,
          list
            .slice(page * size, (page + 1) * size)
            .map((row) => formatRow(row).filter(visible)),
        ) +
        '<div class="pagebar"><span class="count">共 ' +
        list.length +
        " 组 · 第 " +
        (page + 1) +
        " / " +
        pages +
        ' 页</span><select aria-label="每页行数">' +
        [10, 20, 50]
          .map(
            (n) =>
              "<option " +
              (size === n ? "selected" : "") +
              ' value="' +
              n +
              '">' +
              n +
              " 行</option>",
          )
          .join("") +
        '</select><button data-step="-1" ' +
        (!page ? "disabled" : "") +
        '>上一页</button><button data-step="1" ' +
        (page + 1 >= pages ? "disabled" : "") +
        ">下一页</button></div>"
      : '<div class="empty">没有匹配的分组　<button data-clear>清空搜索</button></div>';
    data
      .querySelector('[data-sort="' + sort + '"]')
      ?.parentElement.setAttribute(
        "aria-sort",
        dir === 1 ? "ascending" : "descending",
      );
  }
  search.oninput = () => {
    page = 0;
    render();
  };
  el.onchange = (e) => {
    const i = +e.target.value;
    if (e.target.type === "checkbox") {
      if (e.target.checked) hidden.delete(i);
      else hidden.add(i);
      if (hidden.has(sort)) {
        sort = 0;
        dir = 1;
      }
    } else if (e.target.tagName === "SELECT") size = i;
    else return;
    page = 0;
    render();
  };
  data.onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const { step, sort: key } = btn.dataset;
    if (step) page += +step;
    else if (key) {
      dir = sort === +key ? -dir : +key ? -1 : 1;
      sort = +key;
      page = 0;
    } else {
      search.value = "";
      page = 0;
      search.focus();
    }
    render();
    if (key)
      data
        .querySelector('[data-sort="' + key + '"]')
        .focus({ preventScroll: true });
  };
  render();
}
