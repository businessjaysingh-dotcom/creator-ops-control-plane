import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { delimiter, join } from "node:path";

// npm exec puts the temporary package's bin on PATH, outside this project's
// ESM lookup paths. Resolve from that directory when necessary.
async function playwright() {
  try {
    return await import("playwright");
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    const bin = process.env.PATH.split(delimiter).find(p => p.includes("_npx") && p.endsWith(".bin"));
    if (!bin) throw error;
    return createRequire(join(bin, "shoot.cjs"))("playwright");
  }
}

const [ticket, ...requested] = process.argv.slice(2);
if (!/^[\w-]+$/.test(ticket ?? "")) throw Error("Supply a ticket ID, for example T13");
const publicRoutes = ["/", "/submit", "/login", "/signup", "/this-page-does-not-exist", "/privacy", "/terms"];
const privateRoutes = ["qa", "roster", "connections", "payouts", "campaigns"].map(view => "/app?view=" + view).concat("/portal");
// Only set this for a TEST account connected to a local or preview project.
const storageState = process.env.SHOOT_STORAGE_STATE;
const routes = (requested.length ? requested : [...publicRoutes, ...privateRoutes]).filter(route => {
  if (!/^\/(?!\/)[\w/?=&-]*$/.test(route)) throw Error("Expected a local route");
  if (!storageState && /^\/(app|portal)([/?]|$)/.test(route)) {
    console.warn("Skipping", route, "without a local or preview test account");
    return false;
  }
  return true;
});
const output = join("screenshots-app", ticket);
await mkdir(output, { recursive: true });
const { chromium, webkit, devices } = await playwright();
const profiles = [
  ["iphone15", webkit, devices["iPhone 15 Pro"]],
  ["se", webkit, devices["iPhone SE"]],
  ["mini", webkit, devices["iPad Mini"]],
  ["desktop", chromium, { viewport: { width: 1440, height: 900 } }],
  ["laptop", chromium, { viewport: { width: 1024, height: 768 } }],
];

function metrics() {
  const visible = selector => Array.from(document.querySelectorAll(selector)).filter(el => {
    const box = el.getBoundingClientRect();
    return box.width > 1 && box.height > 1 && getComputedStyle(el).visibility === "visible" && !el.closest("[inert]");
  });
  const inputs = visible("input,select,textarea");
  const targets = visible('a[href],button,input,select,textarea,summary,[role="button"],label[for]:has(+ input[type="file"])');
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    smallTargets: targets.filter(el => {
      const { width, height } = el.getBoundingClientRect();
      return width < 44 || height < 44;
    }).length,
    smallInputs: inputs.filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).length,
  };
}

const table = [];
async function capture([profile, engine, options]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext(options);
    const signedIn = storageState && await browser.newContext({ ...options, storageState });
    for (const route of routes) {
      const privatePage = /^\/(app|portal)([/?]|$)/.test(route);
      const page = await (privatePage ? signedIn : context).newPage();
      let errors = 0;
      page.on("console", msg => { if (msg.type() === "error") errors++; });
      page.on("pageerror", () => errors++);
      const response = await page.goto("http://localhost:3000" + route);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(route === "/" ? 1100 : 250);
      const path = join(output, profile + "-" + (route.slice(1).replace(/\W+/g, "-") || "home"));
      await page.screenshot({ path: path + ".png" });
      await page.screenshot({ path: path + "-full.png", fullPage: true });
      table.push({ route, profile, status: response.status(), ...await page.evaluate(metrics), errors });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
if (routes.length) await Promise.all(profiles.map(capture));
table.sort((a, b) => a.route.localeCompare(b.route) || a.profile.localeCompare(b.profile));
console.table(table);
await writeFile(join(output, "results.json"), JSON.stringify(table, null, 2) + "\n");
