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
    await p.click('a.tool-card[href="#pc"]'); await p.waitForSelector(".pc-group"); await snap("list");
    log.push(`${w} heads ${(await p.$$eval(".pc-group h2", (x) => x.map((e) => e.textContent))).join(" / ")} rows ${await p.$$eval(".pcbox .res", (x) => x.length)}`);
    for (let i = 0; i < 3; i++) { await p.click(".pcbox .more"); await p.waitForTimeout(300); }
    log.push(`${w} heads ${(await p.$$eval(".pc-group h2", (x) => x.map((e) => e.textContent))).join(" / ")} rows ${await p.$$eval(".pcbox .res", (x) => x.length)} more «${await p.textContent(".pcbox .more")}»`);
    await p.evaluate(() => [...document.querySelectorAll(".pc-group")].at(-1).scrollIntoView()); await snap("list-period");
    const y = await p.evaluate(() => scrollY); await p.locator(".pc-group").last().locator(".res").nth(2).click(); await p.waitForSelector(".card.drug"); await snap("from-list");
    await p.goBack(); await p.waitForTimeout(400); log.push(`${w} back: y ${y} -> ${await p.evaluate(() => scrollY)} hash ${await p.evaluate(() => location.hash)}`);
    for (const [n, id] of [["card-dated", "4811"], ["card-period", "7795"], ["card-before", "1"], ["card-unsure", "6253"], ["card-none", "16765"]]) { await p.goto(`${B}#d=${id}`); await p.waitForFunction((i) => location.hash === "#d=" + i && document.querySelector(".card.drug"), id); await p.waitForTimeout(300); log.push(`${w} ${n}: ${await p.evaluate(() => document.querySelector(".moves")?.textContent ?? "no block")}`); if (w < 500 || n === "card-dated") await snap(n); }
    await p.goto(`${B}#pc`); await p.waitForTimeout(400); await p.fill("#q", "panadol"); await p.waitForTimeout(500); log.push(`${w} search from the list: ${await p.evaluate(() => location.hash + " " + getComputedStyle(document.querySelector(".pcbox")).display + " " + document.querySelector("#status").textContent)}`);
    await cx.close();
  }
  await br.close();
})().catch((e) => log.push("FAILED " + e)).finally(() => fs.writeFileSync(`${out}/log.txt`, log.join("\n") + "\n"));
// 2
