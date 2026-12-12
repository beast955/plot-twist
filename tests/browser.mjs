import sharp from "sharp";
import { chromium, firefox, webkit } from "playwright";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = process.env.BASE_URL || "http://127.0.0.1:3181";
const engine =
  process.env.PLOT_TWIST_BROWSER || process.env.GROUPLORE_BROWSER || "chromium";
const browserType = { chromium, firefox, webkit }[engine];
assert.ok(browserType, "Unsupported test browser");
const browser = await browserType.launch({
  channel:
    engine === "chromium" ? process.env.CHROME_CHANNEL || "chrome" : undefined,
  headless: true,
});
const errors = [];
const policyReports = [];
const make = async (width, height) => {
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: width < 600,
    permissions:
      engine === "chromium" ? ["clipboard-read", "clipboard-write"] : [],
    acceptDownloads: true,
  });
  await ctx.exposeBinding("reportPolicyViolation", (_, directive) =>
    policyReports.push(directive),
  );
  await ctx.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (e) => {
      if (e.disposition === "enforce")
        void window.reportPolicyViolation(e.effectiveDirective);
    }),
  );
  ctx.setDefaultTimeout(20000);
  ctx.on("weberror", (e) => errors.push(e.error().message));
  return ctx.newPage();
};
const click = async (p, name) => {
  await p.bringToFront();
  await p.getByRole("button", { name, exact: true }).click();
};
const show = (p, text) =>
  p.getByText(text, { exact: true }).first().waitFor({ state: "visible" });
const shot = async (p, name) => {
  if (process.env.SHOTS)
    await p.screenshot({
      path: process.env.SHOTS + "/" + name + ".png",
      fullPage: true,
    });
};
let a, b, invitePage, cleanup;
async function visitInvitation(page, link) {
  const target = new URL(link);
  assert.equal(target.origin, base);
  assert.match(target.hash, /^#g\/[\w-]{22}$/);
  // An actual, separate origin, owned by this test. No invite leaves the local fixture.
  const openInTab = engine === "webkit";
  invitePage = createServer((_req, res) => {
    res.writeHead(200, {
      "content-type": "text/html",
      "cache-control": "no-store",
    });
    res.end(
      "<!doctype html><title>Invitation test</title><a " +
        (openInTab ? 'target="_blank" rel="noopener" ' : "") +
        'href="' +
        target.origin +
        "/" +
        target.hash +
        '">Open Plot Twist invitation</a>',
    );
  });
  await new Promise((resolve) => invitePage.listen(0, "127.0.0.1", resolve));
  await page.goto("http://127.0.0.1:" + invitePage.address().port);
  const opened = openInTab
    ? page.context().waitForEvent("page")
    : Promise.resolve(page);
  await page.getByRole("link", { name: "Open Plot Twist invitation" }).click();
  return opened;
}
try {
  a = await make(1440, 950);
  b = await make(390, 844);
  await Promise.all([a.goto(base), b.goto(base)]);
  for (const [p, name] of [
    [a, "desktop"],
    [b, "mobile"],
  ]) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(650);
    const strip = await p.locator(".filmstrip").boundingBox();
    assert.ok(
      strip &&
        strip.y >= 0 &&
        strip.y + strip.height <= p.viewportSize().height,
    );
    assert.equal(await p.evaluate(() => scrollY), 0);
    await shot(p, name);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const lamp = b.getByRole("button", { name: "Switch to dark theme", disabled: false });
  const lampBox = await lamp.boundingBox();
  assert.ok(lampBox);
  const lampX = lampBox.x + lampBox.width / 2;
  const lampY = lampBox.y + lampBox.height / 2;
  await b.mouse.move(lampX, lampY);
  await b.mouse.down();
  await b.mouse.move(lampX, lampY + 15, { steps: 4 });
  await b.mouse.up();
  await b.getByRole("button", { name: "Switch to light theme" }).waitFor();
  assert.equal(await b.locator("html").getAttribute("data-theme"), "dark");
  await shot(b, "mobile-night");
  await b.getByRole("link", { name: "Try the palette" }).click();
  await b.locator(".solo-palette").waitFor();
  await b.getByRole("button", { name: "Switch to light theme", disabled: false }).focus();
  await b.keyboard.press("Enter");
  await b.getByRole("button", { name: "Switch to dark theme" }).waitFor();
  await b.locator(".vibe-answer").last().waitFor();
  assert.equal(await b.locator(".vibe-tabs button").count(), 3);
  assert.equal(await b.locator(".vibe-answer").count(), 2);
  const lastPick = await b.locator(".vibe-answer").last().boundingBox();
  assert.ok(lastPick && lastPick.y + lastPick.height <= b.viewportSize().height);
  await shot(b, "mobile-palette");
  await b.locator(".vibe-answer").first().click();
  await b.getByRole("button", { name: "Share my line", disabled: false }).waitFor();
  await b.context().addCookies([{name:"pt_print_theme",value:"dark",url:base}]);
  await b.emulateMedia({colorScheme:"dark"});
  await b.goto(base);
  await click(b, "Switch to dark theme");
  await b.reload();
  await b.getByRole("button",{name:"Switch to dark theme",disabled:false}).waitFor();
  assert.equal(await b.locator("html").getAttribute("data-theme"), "light");
  assert.equal(await b.locator("body").evaluate(el=>getComputedStyle(el).backgroundColor), "rgb(255, 252, 244)");
  assert.equal(await b.locator('head meta[name="theme-color"]').getAttribute("content"), "#fffcf4");
  await click(b, "Pause moving awards");
  assert.equal(
    await b
      .locator(".strip-track")
      .evaluate((el) => getComputedStyle(el).animationPlayState),
    "paused",
  );
  await click(b, "Play moving awards");
  await click(b, "Roll for the chat");
  const firstRoll = await b.locator(".chat-roll-result p").innerText();
  await click(b, "Roll again");
  assert.notEqual(
    await b.locator(".chat-roll-result p").innerText(),
    firstRoll,
  );
  await click(b, "Next award preview");
  await b.locator(".ticket h3").getByText("The Plan Maker").waitFor();
  await b.emulateMedia({ reducedMotion: "reduce" });
  await click(b, "Play the sample recap");
  await b.locator(".story img").waitFor();
  await b.waitForFunction(() => document.querySelector("#recap-score").currentTime > 0.1);
  await click(b, "Mute soundtrack");
  await b.waitForFunction(() => document.querySelector("#recap-score").paused);
  await click(b, "Play soundtrack");
  await b.waitForFunction(() => !document.querySelector("#recap-score").paused);
  await b.keyboard.press("ArrowRight");
  await b.locator('.story img[alt*="Hype"]').waitFor();
  if (engine === "chromium") {
    const frame = await b.locator(".story").boundingBox();
    assert.ok(frame);
    const input = await b.context().newCDPSession(b);
    const y = frame.y + frame.height * 0.5;
    for (const [type, ratio] of [
      ["touchStart", 0.8],
      ["touchMove", 0.5],
      ["touchMove", 0.2],
      ["touchEnd", 0],
    ]) {
      await input.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd" ? [] : [{ x: frame.x + frame.width * ratio, y }],
      });
    }
    await b.locator('.story img[alt*="Memory Keeper"]').waitFor();
    await input.detach();
  } else {
    await b.keyboard.press("ArrowRight");
    await b.locator('.story img[alt*="Memory Keeper"]').waitFor();
  }
  await b.keyboard.press("Escape");
  await b.getByRole("heading", { name: "How it works" }).waitFor();
  await click(a, "Create a group");
  await a.locator("input[name=name]").fill("Weekend crew");
  assert.equal(await a.locator(".print-title strong").innerText(), "Weekend crew");
  const fixture = await sharp({create:{width:320,height:180,channels:3,background:"#e93273"}}).png().toBuffer();
  await a.getByLabel("Group photo (optional)").setInputFiles({name:"crew.png",mimeType:"image/png",buffer:fixture});
  await a.locator('.recap-print img[src^="data:image/jpeg"]').waitFor();
  await shot(a, "create-print");
  await a.locator("input[name=nickname]").fill("River");
  await click(a, "Create group");
  await show(a, "Weekend crew");
  await click(a, "Soft spot");
  const q = await a.locator(".vibe-question h3").innerText();
  await click(a, "Roll a new question");
  assert.notEqual(await a.locator(".vibe-question h3").innerText(), q);
  const choice = a.locator(".vibe-answer").first();
  const pick = await choice.innerText();
  await choice.click();
  assert.ok(pick.length > 8);
  await click(a, "Use this line");
  await show(a, "Your line is in the recap.");
  await click(a, "Edit your memory");
  assert.equal(await a.getByLabel("Your memory").inputValue(), pick);
  await click(a, "Remove memory");
  const link = a.url();
  cleanup = { id: new URL(link).hash.slice(3), context: a.context() };
  if (engine === "chromium") {
    await click(a, "Copy invite link");
    assert.equal(await a.evaluate(() => navigator.clipboard.readText()), link);
  }
  b = await visitInvitation(b, link);
  await b.locator("input[name=nickname]").fill("Sky");
  await click(b, "On aux");
  const starter = "That midnight train ride to Jaipur";
  await b.locator(".vibe-answer").last().click();
  const draft = b.getByLabel("Your memory (optional)", {exact:true});
  assert.ok((await draft.inputValue()).length);
  await draft.fill(starter);
  await click(b, "Join & save memory");
  await show(b, "Give a friend a title");
  await b.locator('.recap-print img[alt="Your group photo"]').evaluate(img=>img.decode());

  await a.reload();
  await a.getByRole("button",{name:"Choose a title for Sky"}).waitFor();
  assert.equal(await b.getByLabel("Host settings").count(), 0);
  await b.locator(".group-music summary").click();
  await b.getByLabel("Your public profile link").fill("https://open.spotify.com/user/spotify");
  await click(b, "Save profile");
  await show(b, "Music profile shared with your group.");
  await a.reload();
  await a.locator(".group-music summary").click();
  const profile = a.getByRole("link", { name: "Sky on Spotify" });
  assert.equal(await profile.getAttribute("href"), "https://open.spotify.com/user/spotify");
  await click(b, "Pick a music memory");
  const songInput = b.getByLabel("Song title or share link");
  await songInput.waitFor();
  await songInput.fill("Dancing in the Moonlight");
  await click(b, "Make a song line");
  assert.match(await b.getByLabel("Your memory", { exact: true }).inputValue(), /Dancing in the Moonlight/);
  await click(b, "Back");
  await click(b, "Edit your memory");
  assert.equal(
    await b.getByLabel("Your memory", { exact: true }).inputValue(),
    starter,
  );
  await b
    .getByLabel("Your memory", { exact: true })
    .fill(starter + " in the rain");
  await click(b, "Save memory");
  await show(b, "Memory saved.");
  await click(b, "Choose a title for River");
  const choose = b.getByLabel("Choose a title",{exact:true});
  await choose.waitFor();
  assert.equal(await choose.locator("option").count(),31);
  await choose.selectOption("The Closing Credits");
  await b.getByLabel("Your custom title").fill("The Train Whisperer");
  assert.equal(await choose.inputValue(),"");
  await click(b,"Give title");
  await show(b,"Title saved for River. You’re done!");
  await a.reload();
  await click(a,"Choose a title for Sky");
  await a.getByLabel("Your custom title").fill("The Pancake MVP");
  await a.locator(".title-picker summary").click();
  await a.getByLabel("Spotify track link").fill("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=fixture");
  await shot(a,"give-title");
  await click(a,"Give title");
  await show(a,"Title saved for Sky. You’re done!");
  await click(a,"Close round & reveal");
  await click(a, "Reveal recap");
  await a.locator(".story img").waitFor();
  await shot(a, "story");
  const coverPixel = await a.locator(".story img").evaluate(async img => {
    await img.decode(); const canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height=1920; const ctx=canvas.getContext("2d");
    ctx.drawImage(img,0,0); return [...ctx.getImageData(540,438,1,1).data];
  });
  assert.ok(coverPixel[0]>200 && coverPixel[1]<90 && coverPixel[2]>80, "opening PNG includes uploaded photo");
  await b.reload();
  await click(b, "Play recap");
  await click(b, "Next");
  await b.locator('.story img[alt*="The Train Whisperer"][alt*="River"]').waitFor();
  await b.waitForFunction(()=>document.querySelector("#recap-score").currentSrc.endsWith("/recap-fanfare.m4a") && document.querySelector("#recap-score").currentTime>0);
  await shot(b, "winner");
  await click(b, "Next");
  await b.locator('.story img[alt*="The Pancake MVP"][alt*="Sky"]').waitFor();
  await b.waitForFunction(()=>document.querySelector("#recap-score").currentSrc.endsWith("/recap-afterglow.m4a") && document.querySelector("#recap-score").currentTime>0);
  assert.equal(await b.getByRole("link",{name:"Open song in Spotify"}).getAttribute("href"),"https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT");
  const pending = b.waitForEvent("download");
  await click(b, "Save PNG");
  const file = await pending;
  const raw = await readFile(await file.path());
  assert.equal(raw.readUInt32BE(16), 1080);
  assert.equal(raw.readUInt32BE(20), 1920);
  await click(b, "Next");
  await b.locator('.story img[alt*="midnight train ride to Jaipur in the rain"]').waitFor();
  await click(a, "Close recap");
  await a.waitForFunction(() => document.querySelector("#recap-score").paused);
  await click(a, "Host settings");
  await click(a, "Delete group");
  await click(a, "Delete permanently");
  await show(a, "Group deleted.");
  cleanup = undefined;
  // Reopen the shape of a pre-title recap without writing archived data to the database.
  const archived = await make(390,844);
  const archiveId = "archive".padEnd(22,"0");
  const recipient = {id:"a",name:"Mira"};
  await archived.route("**/api/group", route=>route.fulfill({json:{
    id:archiveId,name:"Archive",closed:true,locked:true,sharing:true,
    member:recipient,members:[recipient,{id:"b",name:"Dev"}],
    awardDeck:[["The Hype Machine","Who makes every little win feel huge?"]],
    results:[{index:0,winners:["Mira","Dev"]}],memories:[]
  }}));
  await archived.goto(base+"/#g/"+archiveId);
  await click(archived,"Play recap");
  await click(archived,"Next");
  await archived.locator('.story img[alt="For Mira · The Hype Machine · From your crew"]').waitFor();
  const archiveDownload = archived.waitForEvent("download");
  await click(archived,"Save PNG");
  const archiveFile = await archiveDownload;
  const archivePng = await readFile(await archiveFile.path());
  if (process.env.SHOTS) await archiveFile.saveAs(process.env.SHOTS + "/hype-title.png");
  const actual = await sharp(archivePng).extract({left:335,top:233,width:410,height:410}).removeAlpha().raw().toBuffer();
  const expectedBadge = await archived.evaluate(async () => {
    const image = new Image();
    image.src = "/card-marks.png";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 410;
    canvas.getContext("2d").drawImage(image,0,0,264,264,0,0,410,410);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const reference = await sharp(Buffer.from(expectedBadge,"base64")).ensureAlpha().raw().toBuffer();
  let matched=0,total=0;
  for(let i=0;i<410*410;i++) {
    if(reference[i*4+3]<250) continue;
    total++;
    if([0,1,2].every(k=>Math.abs(actual[i*3+k]-reference[i*4+k])<18)) matched++;
  }
  assert.ok(total>50000 && matched/total>0.93,"Downloaded Hype Machine card contains the megaphone illustration");
  await click(archived,"Next");
  await archived.locator('.story img[alt="For Dev · The Hype Machine · From your crew"]').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(policyReports, []);
  console.log(
    engine +
      " " +
      base +
      " PASS · separate-site invitation, desktop + mobile, real invite, separate browser sessions, voting, memory, reveal, PNG, deletion",
  );
} catch (e) {
  for (const p of [a, b])
    if (p) console.error((await p.locator("body").innerText()).slice(-650));
  throw e;
} finally {
  if (cleanup) {
    const response = await cleanup.context.request
      .post(base + "/api/group", {
        headers: { origin: base },
        data: { action: "delete", id: cleanup.id },
      })
      .catch(() => null);
    console.log(
      "Temporary group cleanup:",
      response?.status() ?? "unavailable",
    );
  }
  invitePage?.close();
  await Promise.all(browser.contexts().map((ctx) => ctx.close()));
  await browser.close();
}
