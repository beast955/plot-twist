import sharp from "sharp";
import test from "node:test";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://127.0.0.1:3181";
const call = async (data, cookie = "", status = 200, origin = base) => {
  const res = await fetch(base + "/api/group" + (data.photo ? "?upload=photo" : ""), {
    method: "POST",
    body: JSON.stringify(data),
    headers: { origin, "Content-Type": "application/json", cookie },
  });
  const body = await res.json();
  assert.equal(res.status, status, JSON.stringify(body));
  return {
    body,
    cookie: res.headers.get("set-cookie")?.split(";")[0],
    headers: res.headers,
  };
};
test("document uses a fresh script nonce and private caching", async () => {
  async function readPolicy() {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    const policy = response.headers.get("content-security-policy") || "";
    const script =
      policy.split(";").find((d) => d.trim().startsWith("script-src ")) || "";
    const nonce = script.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce);
    assert.ok(script.includes("'strict-dynamic'"));
    assert.ok(
      !script.includes("'unsafe-inline'") && !script.includes("'unsafe-eval'"),
    );
    assert.match(response.headers.get("cache-control") || "", /no-store/);
    const html = await response.text();
    assert.ok(html.includes('nonce="' + nonce + '"'));
    return nonce;
  }
  const [first, second] = await Promise.all([readPolicy(), readPolicy()]);
  assert.notEqual(first, second);
});
test("private group lifecycle, concurrent updates, host permissions and erasure", async () => {
  const create = {
    action: "create",
    name: "Plot Twist test",
    awardMode: "crew",
    nickname: "Host",
    sharing: true,
  };
  await call({ ...create, name: "   " }, "", 400);
  await call(create, "", 403, "https://untrusted.invalid");
  const a = await call(create),
    id = a.body.id;
  assert.equal(a.body.host, true);
  assert.match(a.headers.get("set-cookie"), /httponly/i);
  assert.ok(!JSON.stringify(a.body).includes('"key"'));
  const act = (action, cookie, props = {}, status = 200) =>
    call({ id, action, ...props }, cookie, status);
  try {
    assert.equal((await act("read", "")).body.members, undefined);
    const [b, c] = await Promise.all(
      ["Beta", "Gamma"].map((nickname) => act("join", "", { nickname })),
    );
    const fixture = await sharp({create:{width:72,height:48,channels:3,background:"#fa3362"}}).jpeg().toBuffer();
    const photo = fixture.toString("base64");
    const image = (cookie = "") => fetch(base + "/api/group?id=" + id, {headers:{cookie}});
    await act("photo", b.cookie, {photo}, 403);
    await act("photo", a.cookie, {photo:"bm90LWEtcGhvdG8="}, 400);
    const first = await act("photo", a.cookie, {photo});
    assert.ok(first.body.photoVersion);
    assert.equal((await image()).status,404);
    assert.equal((await act("read","")).body.photoVersion,undefined);
    const memberPhoto = await image(b.cookie);
    assert.equal(memberPhoto.status,200);
    const meta = await sharp(Buffer.from(await memberPhoto.arrayBuffer())).metadata();
    assert.deepEqual([meta.format,meta.width,meta.height],["jpeg",72,48]);
    assert.notEqual((await act("photo", a.cookie, {photo})).body.photoVersion,first.body.photoVersion);
    await act("photo", a.cookie, {photo:null});
    assert.equal((await image(b.cookie)).status,404);
    await act("photo", a.cookie, {photo});
    await act("join", "", { nickname: "beTA" }, 409);
    await act("settings", b.cookie, { locked: true, sharing: false }, 403);
    await act("delete", c.cookie, {}, 403);
    await act("reveal", b.cookie, {}, 403);
    await act("reveal", a.cookie, {}, 409);
    await act("settings", a.cookie, { locked: true, sharing: false });
    await act("join", "", { nickname: "Nobody" }, 403);
    await act("vote", b.cookie, { index: 0, target: b.body.member.id }, 400);
    await act("vote", b.cookie, { index: 12, target: a.body.member.id }, 400);
    const category = {
      title: "The Pancake MVP",
      prompt: "Who makes breakfast legendary?",
    };
    assert.equal(a.body.awardDeck.length, 1);
    await act("addAward", "", category, 403);
    await act("addAward", c.cookie, { ...category, title: " " }, 400);
    const added = (await act("addAward", b.cookie, category)).body;
    assert.equal(added.customCount, 1);
    assert.equal(added.awardDeck.length, 3);
    assert.deepEqual(added.awardDeck[2], [category.title, category.prompt]);
    assert.equal((await act("read", "")).body.awardDeck, undefined);
    await act(
      "addAward",
      c.cookie,
      { ...category, title: category.title.toUpperCase() },
      409,
    );
    await act("vote", b.cookie, { index: 2, title: "Old category", target: c.body.member.id }, 409);
    await act("vote", b.cookie, { index: 2, target: c.body.member.id });
    await act("memory", c.cookie, { text: "A".repeat(181) }, 400);
    await act("vote", a.cookie, { index: 0, target: c.body.member.id });
    await Promise.all([
      act("vote", a.cookie, { index: 0, target: b.body.member.id }),
      act("vote", b.cookie, { index: 0, target: a.body.member.id }),
      act("memory", c.cookie, { text: "The train ride!" }),
      act("vote", c.cookie, { index: 1, target: b.body.member.id }),
    ]);
    const spotify = {
      service: "spotify",
      url: "https://open.spotify.com/user/test-fixture?si=test",
    };
    await act("musicProfile", "", spotify, 403);
    await act(
      "musicProfile",
      b.cookie,
      { ...spotify, url: "https://example.org/user/test" },
      400,
    );
    await act("musicProfile", b.cookie, spotify);
    await act("musicProfile", b.cookie, {
      service: "youtube",
      url: "https://www.youtube.com/@fixture",
    });
    const before = (await act("read", a.cookie)).body;
    assert.deepEqual(
      before.members.find((m) => m.id === b.body.member.id).profiles,
      {
        spotify: "https://open.spotify.com/user/test-fixture",
        youtube: "https://music.youtube.com/@fixture",
      },
    );
    assert.equal(
      before.members.find((m) => m.id === a.body.member.id).profiles,
      undefined,
    );
    assert.equal((await act("read", "")).body.members, undefined);
    assert.deepEqual(before.votes, { 0: b.body.member.id });
    assert.equal(before.entries, 3);
    assert.equal(before.memory, "");
    assert.equal(before.memories, undefined);
    assert.equal(before.results, undefined);
    const result = (await act("reveal", a.cookie)).body;
    assert.equal(result.closed, true);
    const cleaned = await act("musicProfile", b.cookie, {
      service: "spotify",
      url: "",
    });
    assert.equal(
      cleaned.body.members.find((m) => m.id === b.body.member.id).profiles
        .spotify,
      undefined,
    );
    await act("addAward", c.cookie, category, 409);
    assert.equal(
      result.awardDeck[result.results.at(-1).index][0],
      category.title,
    );
    assert.equal(result.sharing, false);
    assert.deepEqual(
      result.results.map((r) => [...r.winners].sort()),
      [["Beta", "Host"], ["Beta"], ["Gamma"]],
    );
    assert.deepEqual(result.memories, ["The train ride!"]);
    assert.deepEqual(
      (await act("read", b.cookie)).body.results,
      result.results,
    );
    assert.equal((await act("read", "")).body.results, undefined);
    await act("vote", c.cookie, { index: 2, target: a.body.member.id }, 409);
    await act("memory", b.cookie, { text: "late" }, 409);
  } finally {
    await act("delete", a.cookie);
  }
  await act("read", a.cookie, {}, 404);
});
if (process.env.CHECK_LIMIT === "1" && base.startsWith("http://127.0.0.1:"))
  test("creation rate limit", async () => {
    let limited = false;
    for (let i = 0; i < 10; i++) {
      const r = await fetch(base + "/api/group", {
        method: "POST",
        headers: { origin: base, "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: "test",
          nickname: "test",
          sharing: false,
        }),
      });
      if (r.status === 429) {
        limited = true;
        break;
      }
      const { id } = await r.json();
      await call(
        { id, action: "delete" },
        r.headers.get("set-cookie").split(";")[0],
      );
    }
    assert.ok(limited);
  });

test("personal award links deliver privately and support owner controls", async () => {
  async function inbox(data, cookie = "", status = 200) {
    const r = await fetch(base + "/api/awards", {
      method: "POST",
      headers: { origin: base, "content-type": "application/json", cookie },
      body: JSON.stringify(data),
    });
    const body = await r.json();
    assert.equal(r.status, status, JSON.stringify(body));
    return { body, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  }
  const owner = (await inbox({ action: "open" })).cookie;
  const {
    body: {
      inbox: { id },
    },
  } = await inbox({ action: "create", name: "Recipient" }, owner);
  const card = crypto.randomUUID(),
    send = { action: "send", id, text: "The night bus navigator", card };
  try {
    await inbox(send, owner, 403);
    await Promise.all([inbox(send), inbox(send)]);
    const stranger = (await inbox({ action: "open", id })).body;
    assert.deepEqual(stranger, {
      mode: "send",
      inbox: { id, name: "Recipient", accepting: true },
    });
    await inbox({ action: "discard", card, id }, "", 403);
    await inbox({ action: "delete", id }, "", 403);
    await inbox({ action: "accepting", value: false, id }, "", 403);
    const privateView = (await inbox({ action: "open" }, owner)).body;
    assert.deepEqual(privateView.cards, [{ id: card, text: send.text }]);
    await inbox({ action: "accepting", value: false, id }, owner);
    await inbox({ ...send, card: crypto.randomUUID() }, "", 409);
    await inbox({ action: "accepting", value: true, id }, owner);
    await inbox(
      { ...send, card: crypto.randomUUID(), text: "".padEnd(161, "A") },
      "",
      400,
    );
    assert.deepEqual(
      (await inbox({ action: "discard", card, id }, owner)).body.cards,
      [],
    );
  } finally {
    await inbox({ action: "delete", id }, owner);
  }
  await inbox({ action: "open", id }, "", 404);
});

test("one-award round keeps the selected award as people join", async () => {
  const host = await call({ action: "create", awardMode: "one", firstAward: 3, nickname: "Director", name: "One trophy", sharing: false });
  const id = host.body.id;
  try {
    const guest = await call({action: "join", id, nickname: "Guest"});
    assert.deepEqual(guest.body.awardDeck.map(([title]) => title), ["The Human Jukebox"]);
    await call({action: "vote", id, index: 0, target: host.body.member.id}, guest.cookie);
    await call({action:"giveTitle", id, target:host.body.member.id, title:"The Navigator"},guest.cookie);
    await call({action:"reveal",id},host.cookie,409);
    await call({action: "addAward", id, slot: 0, title: "New name", prompt: "Who sang?"}, host.cookie, 409);
    await call({action: "vote", id, index: 1, target: guest.body.member.id}, host.cookie, 400);
    await call({action: "vote", id, index: 0, target: guest.body.member.id}, host.cookie);
    const recap = await call({action: "reveal", id}, host.cookie);
    assert.equal(recap.body.results.length, 1);
    assert.deepEqual(recap.body.titleCards,[{recipient:"Director",title:"The Navigator",tracks:[]}]);
  } finally { await call({action: "delete", id}, host.cookie); }
});


test("two friends can give a single private title from the full list and reveal immediately", async () => {
  const host = await call({action:"create", name:"Credits", nickname:"Jo", sharing:true});
  const id = host.body.id;
  try {
    const guest = await call({action:"join", id, nickname:"Rio"});
    assert.equal(guest.body.awardDeck.length, 30);
    const target = host.body.member.id;
    const give = {action:"giveTitle", id, target, title:guest.body.awardDeck.at(-1)[0]};
    await call(give, "", 403);
    await call(give, host.cookie, 400);
    await call({...give, track:"https://example.org"},guest.cookie,400);
    await call(give,guest.cookie);
    const track = "4cOdK2wGLETKBW3PvgPWqT";
    await call({...give, title:"Pancake Captain", track},guest.cookie);
    const before = (await call({action:"read",id},host.cookie)).body;
    assert.deepEqual(before.myTitles,{});
    assert.equal(before.titleCards,undefined);
    assert.equal(before.canReveal,true);
    await call({action:"reveal",id},guest.cookie,403);
    const result=(await call({action:"reveal",id},host.cookie)).body;
    assert.deepEqual(result.titleCards,[{recipient:"Jo",title:"Pancake Captain",tracks:[track]}]);
    assert.equal(result.myTitles,undefined);
    assert.equal((await call({action:"read",id})).body.titleCards,undefined);
    await call(give,guest.cookie,409);
  } finally { await call({action:"delete",id},host.cookie); }
});
