const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const [months] = JSON.parse(
  require("zlib").gunzipSync(require("fs").readFileSync("analytics.json.gz")),
);
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  try {
    const page = await b.newPage({
      viewport: { width: 1440, height: 900 },
      colorScheme: "light",
    });
    let errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 180));
    });
    page.setDefaultTimeout(8000);
    await page.goto(process.env.PVM_URL || "http://127.0.0.1:8503");
    const f = page.frameLocator("iframe").first(),
      l = (s) => f.locator(s),
      click = (s) => l(s).first().click(),
      nav = (i) => click('#rail [data-view="' + i + '"]');
    await l(".big").first().waitFor();
    const snap = async (name) => {
      if (process.env.PVM_SHOTS)
        await page.screenshot({ path: "outputs/" + name + ".png" });
    };
    const keys = Object.keys(months).sort().reverse();
    assert.deepEqual(
      await l("#month option").evaluateAll((options) =>
        options.map((o) => o.value),
      ),
      keys,
    );
    for (const month of keys) {
      await l("#month").selectOption(month);
      const total = months[month]["14-全部工厂-全部业务"].total;
      assert.deepEqual(
        (await l(".big").allTextContents()).map((x) =>
          Number(x.replaceAll(",", "")),
        ),
        total,
      );
      assert.equal(
        await l(".hit").count(),
        new Date(+month.slice(0, 4), +month.slice(5), 0).getDate(),
      );
    }
    await l("#month").selectOption(keys[0]);
    const views = months[keys[0]];
    await snap("day");
    await click("#collapse");
    assert.equal(await l("html").getAttribute("data-compact"), "true");
    await click("#collapse");
    const check = async () =>
      assert(
        await l("html").evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        await l("h1").innerText(),
      );
    const fmt = (x, d = 2) =>
      x == null
        ? "—"
        : x.toLocaleString("zh-CN", {
            minimumFractionDigits: d,
            maximumFractionDigits: d,
          });
    for (const [key, a] of Object.entries(views)) {
      const [rev, city, kind] = key.split("-");
      for (const [id, val] of Object.entries({ revenue: rev, city, kind }))
        await l("#" + id).selectOption(val);
      assert.deepEqual(
        await l(".big").allTextContents(),
        a.total.map((x, i) => fmt(x, i > 2 ? 0 : 2)),
      );
      for (let i of [0, 1]) {
        await click('[data-metric="' + i + '"]');
        const d = Object.keys(a[0])[0];
        if (d)
          assert(
            (
              await l(".hit")
                .nth(+d - 1)
                .getAttribute("aria-label")
            ).includes(fmt(a[0][d][i]) + (i ? " 吨" : " 万元")),
          );
      }
    }
    console.log(Object.keys(views).length, "views passed");
    await click("#reset");
    await page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await l("html").getAttribute("data-theme"), "dark");
    await click("#theme");
    await click('#themes [data-theme-id="1"]');
    await page.emulateMedia({ colorScheme: "light" });
    await nav(1);
    await l(".region").first().waitFor();
    await snap("mapdark");
    await l(".mapgrid .rank").first().hover();
    assert.equal(await l(".region.linked").count(), 1);
    await click('[data-scale="1"]');
    assert(
      await l(".mapscroll").evaluate((e) => e.scrollWidth > e.clientWidth),
    );
    await click('[data-scale="0"]');
    assert.equal(await l(".atlas.enlarged").count(), 0);
    assert(await l(".mapkey").isVisible());
    await click('[data-name="辽宁省"]');
    await f.getByText("返回全国", { exact: true }).waitFor();
    await f.getByText("工厂流向", { exact: true }).click();
    assert.equal(await l("#body .segments button").count(), 2);
    assert.equal(await l("#rail nav button").count(), 6);
    await f.getByText("区域分布", { exact: true }).click();
    assert.equal(await l("#mapField option").count(), 5);
    await nav(2);
    const t = l("[data-stats]").last();
    await t.locator("input[type=search]").fill("zzzzz");
    await t.locator("[data-clear]").click();
    await t.locator('[data-sort="2"]').click();
    await t.locator("summary").click();
    await t.locator('input[value="2"]').uncheck();
    assert.equal(await t.locator('[data-sort="2"]').count(), 0);
    await t.locator("summary").click();
    if (await t.locator('[data-step="1"]').isEnabled())
      await t.locator('[data-step="1"]').click();
    await l("#city").selectOption("铁岭");
    await page.reload();
    await l("[data-stats]").first().waitFor();
    assert.equal(await l("html").getAttribute("data-theme"), "dark");
    assert.equal(await l("#city").inputValue(), "铁岭");
    await click("#reset");
    await click("#find");
    await l("#search").fill("经营总览");
    await l("#search").press("Enter");
    await l(".hit").first().focus();
    await page.keyboard.press("ArrowRight");
    await l("#tip").waitFor();
    for (const width of [390, 320, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (let i = 0; i < 6; i++) {
        if (width <= 900) {
          await click("#collapse");
          await click('#drawer [data-view="' + i + '"]');
        } else await nav(i);
        await check();
        if (width === 390 && i === 0) await snap("phone");
        if (i === 5) assert(await l("#kind").isHidden());
      }
    }
    assert.equal(await l("[download]").count(), 0);
    assert.deepEqual(errors, []);
    console.log("6 pages x 5 widths passed");
  } finally {
    await b.close();
  }
})();
