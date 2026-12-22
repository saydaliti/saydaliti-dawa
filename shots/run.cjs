const { chromium } = require("playwright");
const fs = require("fs");
const OUT = process.argv[2];
const sets = { a: "7733,4906,1767", b: "481,16358", c: "14369,140", d: "29985,6954" };
(async () => {
  // not localhost: the page must behave as on the site (reviewed rules only)
  const br = await chromium.launch({ args: ["--host-resolver-rules=MAP dawa.test 127.0.0.1"] });
  const log = [];
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const cx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, isMobile: w < 500, hasTouch: w < 500 });
    await cx.route(/supabase/, (r) => r.abort());
    for (const [k, ids] of Object.entries(sets)) {
      const p = await cx.newPage();
      p.on("pageerror", (e) => log.push(`${w}${k} error ${e.message}`));
      await p.goto(`http://dawa.test:8080/#ix=${ids}`);
      await p.waitForSelector(".ix-caution", { timeout: 30000 });
      await p.waitForFunction(() => !document.querySelector(".ix-result .spin"), null, { timeout: 30000 });
      if (k === "a") await p.locator(".ix-src summary").first().click();
      await p.screenshot({ path: `${OUT}/${w}-${k}.png`, fullPage: true });
      log.push(`${w}${k} scrollW=${await p.evaluate(() => document.documentElement.scrollWidth)} text=${(await p.locator(".ix-result").innerText()).replace(/\s+/g, " ").slice(0, 700)}`);
      if (k === "a" && w < 500) {
        await p.route(/\/fda\//, (r) => r.abort());
        await p.reload();
        await p.waitForSelector(".ix-rule", { timeout: 30000 });
        await p.waitForTimeout(800);
        await p.screenshot({ path: `${OUT}/${w}-offline.png`, fullPage: true });
      }
      await p.close();
    }
  }
  fs.writeFileSync(`${OUT}/log.txt`, log.join("\n"));
  await br.close();
})().catch((e) => { fs.writeFileSync(`${OUT}/log.txt`, String(e.stack)); });
