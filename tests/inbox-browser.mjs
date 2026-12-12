import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = process.env.BASE_URL || "http://127.0.0.1:3181";
const useWebKit = process.env.PLOT_TWIST_BROWSER === "webkit";
const browser = await (useWebKit ? webkit : chromium).launch(
  useWebKit ? {} : { channel: "chrome" },
);
const owner = await browser.newContext({
  viewport: { width: 390, height: 844 },
  permissions: useWebKit ? [] : ["clipboard-read", "clipboard-write"],
});
const friend = await browser.newContext({
  viewport: { width: 360, height: 780 },
});
const failures = [];
for (const ctx of [owner, friend])
  ctx.on("weberror", (e) => failures.push(e.error().message));
const a = await owner.newPage(),
  b = await friend.newPage();
let id;
try {
  await a.goto(base);
  await a.getByRole("link", { name: "Get my award link" }).click();
  await a.getByLabel("Your nickname").fill("Ari");
  await a.getByRole("button", { name: "Make my link" }).click();
  await a.getByRole("heading", { name: "Ari’s award inbox." }).waitFor();
  const state = await owner.request.post(base + "/api/awards", {
    headers: { origin: base },
    data: { action: "open" },
  });
  id = (await state.json()).inbox.id;
  const url = base + "/awards#" + id;
  if (!useWebKit) {
    await a.getByRole("button", { name: "Copy link" }).click();
    assert.equal(await a.evaluate(() => navigator.clipboard.readText()), url);
  }
  await b.goto(url);
  await b.getByRole("button", { name: "Soft spot" }).click();
  await b.getByRole("button", { name: "Roll a new question" }).click();
  await b.locator(".vibe-answer").first().click();
  await b.getByLabel("Your anonymous award").waitFor();
  const rolled = await b.getByLabel("Your anonymous award").inputValue();
  assert.ok(rolled.length);
  await b.getByRole("button", { name: "Use a song" }).click();
  await b.getByLabel("Song title or share link").fill("Night Bus");
  await b.getByRole("button", { name: "Make a song line" }).click();
  assert.ok((await b.getByLabel("Your anonymous award").inputValue()).includes("Night Bus"));
  const sent = "Night Bus navigator, forever calling the last stop";
  await b.getByLabel("Your anonymous award").fill(sent);
  await b.getByRole("button", { name: "Send award" }).click();
  await b.getByText("Sealed and delivered.").waitFor();
  await a.bringToFront();
  await a.getByRole("button", { name: "Refresh inbox" }).click();
  await a
    .getByRole("button", {
      name: sent,
    })
    .click();
  await a.locator('.story img[alt*="Night Bus"]').waitFor();
  const download = a.waitForEvent("download");
  await a.getByRole("button", { name: "Save PNG" }).click();
  const file = await download;
  const png = await readFile(await file.path());
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1920);
  await b.bringToFront();
  await b.getByRole("link", { name: "Get my own link" }).click();
  await b.getByLabel("Your nickname").waitFor();
  assert.deepEqual(failures, []);
  console.log(
    "PASS: personal link, anonymous sender, private inbox, PNG, sender starts another link.",
  );
} finally {
  if (id)
    await owner.request.post(base + "/api/awards", {
      headers: { origin: base },
      data: { action: "delete", id },
    });
  await browser.close();
}
