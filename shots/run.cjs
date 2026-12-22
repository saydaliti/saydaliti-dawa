const { chromium } = require("playwright"), fs = require("fs"), out = process.argv[2], log = [];
const B = "http://localhost:8080/";
(async () => {
  const br = await chromium.launch();
  for (const [w, hgt] of [[360, 740], [1280, 800]]) {
    const cx = await br.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: w < 500 ? 2 : 1, locale: "ar-EG", hasTouch: w < 500, isMobile: w < 500 });
    const p = await cx.newPage();
    p.on("console", (m) => m.type() === "error" && log.push(`${w} console ${m.text()}`)); p.on("pageerror", (e) => log.push(`${w} error ${e}`));
    const snap = async (n, full = false) => { await p.waitForTimeout(350); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); log.push(`${w} ${n} overflow ${o} y ${await p.evaluate(() => scrollY)}`); await p.screenshot({ path: `${out}/${w}-${n}.png`, fullPage: full }); };
    await p.goto(B); await p.waitForFunction(() => /صنف/.test(document.querySelector("#status")?.textContent || "")); await snap("home");
    log.push(`${w} bell first visit: ${await p.getAttribute(".bell", "aria-label")} «${await p.textContent(".bell-n")}» brand cut ${await p.evaluate(() => { const b = document.querySelector(".brand-name"), t = document.querySelector(".top"); return b.scrollWidth - b.clientWidth + "/" + (t.scrollWidth - t.clientWidth) + " h" + t.offsetHeight; })}`); await p.click(".bell"); await p.waitForSelector(".pc-group"); await snap("list");
    log.push(`${w} heads ${(await p.$$eval(".pc-group h2", (x) => x.map((e) => e.textContent))).join(" / ")} rows ${await p.$$eval(".pcbox .res", (x) => x.length)}`);
    log.push(`${w} after opening: «${await p.textContent(".bell-n")}» kept ${await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter((x) => /alerts/.test(x[0]))))}`);
    for (let i = 0; i < 3; i++) { await p.click(".pcbox .more"); await p.waitForTimeout(300); }
    log.push(`${w} heads ${(await p.$$eval(".pc-group h2", (x) => x.map((e) => e.textContent))).join(" / ")} rows ${await p.$$eval(".pcbox .res", (x) => x.length)} more «${await p.textContent(".pcbox .more")}»`);
    await p.evaluate(() => [...document.querySelectorAll(".pc-group")].at(-1).scrollIntoView()); await snap("list-period");
    const y = await p.evaluate(() => scrollY); await p.locator(".pc-group").last().locator(".res").nth(2).click(); await p.waitForSelector(".card.drug"); await snap("from-list");
    await p.goBack(); await p.waitForTimeout(400); log.push(`${w} back: y ${y} -> ${await p.evaluate(() => scrollY)} hash ${await p.evaluate(() => location.hash)}`);
    for (const [n, id] of [["card-dated", "4811"], ["card-period", "7795"], ["card-before", "1"], ["card-unsure", "6253"], ["card-none", "16765"]]) { await p.goto(`${B}#d=${id}`); await p.waitForFunction((i) => location.hash === "#d=" + i && document.querySelector(".card.drug"), id); await p.waitForTimeout(300); log.push(`${w} ${n}: ${await p.evaluate(() => (() => { const m = document.querySelector(".moves"); return m ? `open ${m.open} h ${m.offsetHeight} inside visible ${m.lastElementChild.checkVisibility?.()} | ${m.textContent}` : "no block"; })())}`); if (w < 500 || n === "card-dated") await snap(n); if (n === "card-dated") { await p.focus(".moves summary"); await p.keyboard.press("Enter"); log.push(`${w} by keyboard: open ${await p.evaluate(() => document.querySelector(".moves").open)}`); await snap("card-open"); } }
    await p.goto(`${B}#pc`); await p.waitForTimeout(400); await p.fill("#q", "panadol"); await p.waitForTimeout(500); log.push(`${w} search from the list: ${await p.evaluate(() => location.hash + " " + getComputedStyle(document.querySelector(".pcbox")).display + " " + document.querySelector("#status").textContent)}`);
    await p.goto(B + "?2"); await p.waitForTimeout(900); log.push(`${w} next visit: «${await p.textContent(".bell-n")}»`); await snap("home-seen");
    await p.evaluate(() => localStorage.setItem("dawa.alertsSeen", "2026-12-19")); await p.goto(B + "?3"); await p.waitForTimeout(900); log.push(`${w} older mark: «${await p.textContent(".bell-n")}» ${await p.getAttribute(".bell", "aria-label")}`);
    await p.click(".bell"); await p.waitForSelector(".pc-group"); await snap("list-back"); await p.locator(".pc-tabs button").nth(1).click(); await snap("products-empty");
    // an invented later version: 2 increases + 3 new products
    const d = JSON.parse(require("zlib").gunzipSync(fs.readFileSync(`${process.env.GITHUB_WORKSPACE}/public/data/drugs.json.gz`))); d.version = "2027-01-04"; for (const r of d.rows.slice(20, 23)) d.history.added.push([r[0], "2027-01-04"]);
    let n = 0; for (const r of d.rows) { if (n < 2 && r[3] > 20 && !d.history.events.some((e) => e[0] === r[0])) { d.history.events.push([r[0], r[3], r[3] + 5, "2027-01-02", null, "2027-01-04"]); r[4] = r[3]; r[3] += 5; n++; } }
    await p.route("**/drugs.json.gz", (r) => r.fulfill({ body: JSON.stringify(d) })); await p.evaluate(() => localStorage.setItem("dawa.alertsSeen", "2026-12-22")); await p.goto(B + "?4"); await p.waitForTimeout(1200);
    log.push(`${w} invented update: «${await p.textContent(".bell-n")}» ${await p.getAttribute(".bell", "aria-label")}`); await snap("try-home"); await p.click(".bell"); await p.waitForSelector(".pc-group"); await snap("try-list"); await p.locator(".pc-tabs button").nth(1).click(); await snap("try-products");
    await cx.close();
  }
  await br.close();
})().catch((e) => log.push("FAILED " + e)).finally(() => fs.writeFileSync(`${out}/log.txt`, log.join("\n") + "\n"));
// 2
