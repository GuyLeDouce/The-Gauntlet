"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { getSurvivalEraDefinition } = require("../src/survivalEras");
const { chooseLobbyEra } = require("../src/survivalEraSelection");
const { createNaughtyListStory } = require("../src/naughtyList");
const { ROUND_ART, WINNER_ART, naughtyListArtPayload } = require("../src/naughtyListArt");
const { EmbedBuilder } = require("discord.js");

const sourcePath = require.resolve("../src/survival");
const source = fs.readFileSync(sourcePath, "utf8");
const localRequire = createRequire(sourcePath);

function loadGame({ delays, survivalStore, rewardCharmAmount }) {
  const context = {
    module: { exports: {} },
    console: { ...console, warn() {} },
    setTimeout(callback, delay) {
      delays.push(delay);
      callback();
    },
    require(name) {
      if (name === "crypto") return {
        randomInt(min, max) { return (max ?? min) - 1; },
      };
      if (name === "./imageStore") return { imageStore: { getSurvivalImages: async () => [] } };
      if (name === "./survivalStore") return {
        survivalStore: survivalStore ?? new Proxy({}, {
          get() { assert.fail("a test run must not write to the stats store"); },
        }),
      };
      if (name === "./drip") return {
        rewardCharmAmount: rewardCharmAmount ?? (() => assert.fail("a test run must not make payouts")),
        logCharmReward: async () => true,
      };
      return localRequire(name);
    },
  };
  vm.runInNewContext(source, context, { filename: sourcePath });
  return context.module.exports;
}

async function play(entered, { live = false, tryRevive = false, settings, reward } = {}) {
  const ids = Array.from({ length: entered }, (_, index) => String(100000000000000000n + BigInt(index + 1)));
  const names = Object.fromEntries(ids.map((id, index) => [id, `Squig ${index + 1} ${"x".repeat(55)}`]));
  const embeds = [];
  const posts = [];
  const delays = [];
  const deaths = [];
  const payouts = [];
  const api = loadGame({
    delays,
    survivalStore: live ? {
      createGame: async () => "50",
      recordJoin: async () => {},
      addDeath: async (_, id) => { deaths.push(id); },
      setPlacement: async () => {},
    } : undefined,
    rewardCharmAmount: live ? async request => {
      payouts.push(request);
      return reward ? reward(request) : { ok: true };
    } : undefined,
  });
  const channel = {
    id: "test-channel",
    guildId: "test-guild",
    client: { guilds: { fetch: async () => ({
      members: {
        fetch: async ({ user }) => user.map(id => [id, { nickname: names[id] }]),
      },
    }) } },
    async send(payload) {
      const rendered = payload.embeds?.map(embed => embed.toJSON()) || [];
      embeds.push(...rendered);
      posts.push(payload.content ?? payload);
      if (tryRevive && /First Check/.test(rendered[0]?.title)) {
        assert.equal(await api.handlePublicReviveCommand({
          channel, channelId: channel.id, author: { id: ids.at(-1) },
        }), true);
      }
    },
  };
  await api.runSurvival(channel, ids, {
    era_key: "naughty_list",
    test_mode: !live,
    test_player_names: names,
    ...settings,
  });
  return { embeds, posts, delays, deaths, payouts, ids, getShareData: api.getSurvivalShareData };
}

test("Christmas era uses the normal era pool and tells entrants what the game pays", () => {
  const settings = chooseLobbyEra({ era_keys: ["naughty_list"] });
  assert.equal(settings.era, "The Naughty List Goes Live");
  assert.match(getSurvivalEraDefinition(settings.era_key).lobby.description, /takes the full pot/);
});

test("all five verdicts pay their own amount and cycle through their own reasons", () => {
  const expected = [
    ["Extremely Naughty", 10], ["Very Naughty", 25], ["Naughty", 50],
    ["Fairly Naughty", 100], ["Slightly Naughty", 200],
  ];
  for (const [index, [label, amount]] of expected.entries()) {
    const nextVerdict = createNaughtyListStory(lines => [...lines], () => index);
    const reasons = Array.from({ length: 16 }, () => {
      const verdict = nextVerdict();
      assert.equal(verdict.label, label);
      assert.equal(verdict.amount, amount);
      return verdict.reason;
    });
    assert.equal(new Set(reasons).size, 16);
    assert.notEqual(nextVerdict().reason, reasons.at(-1));
  }
});

for (const [entered, pace] of [[1, 4000], [5, 4000], [20, 4000], [60, 2000], [150, 1000], [301, 1000]]) {
  test(`Santa checks one Squig per panel with ${entered} entrants`, async () => {
    const { embeds, delays } = await play(entered, { settings: { revives_enabled: true } });
    const panels = embeds.filter(embed => / · Round \d+/.test(embed.title));
    assert.equal(panels.length, entered - 1);
    const eliminated = new Set();
    for (const [index, panel] of panels.entries()) {
      assert.match(panel.title, new RegExp(` · Round ${index + 1}$`));
      const [callout, reason, verdict] = panel.description.split("\n");
      const id = /^\*\*Squig Santa calls Squig (\d+) /.exec(callout)?.[1];
      assert.ok(id);
      eliminated.add(id);
      assert.match(reason, /^“You .+”$/);
      assert.match(verdict, /\*\*Slightly Naughty\.\*\*.*\*\*200 \$CHARM\*\*/);
      const remaining = entered - index - 1;
      assert.equal(panel.footer.text, `${remaining} Squig${remaining === 1 ? "" : "s"} still to check`);
    }
    assert.equal(eliminated.size, entered - 1);
    if (entered >= 3) assert.match(panels[0].title, /First Check/);
    if (entered >= 2) assert.match(panels.at(-1).title, /Final Check/);
    assert.deepEqual(delays, Array(Math.max(0, entered - 2)).fill(pace));
    const niceLists = embeds.filter(embed => /The Nice List$/.test(embed.title));
    assert.equal(niceLists.length, 1);
    assert.equal(niceLists[0].image.url, `attachment://${WINNER_ART}`);
    assert.match(niceLists[0].description, /Squig 1 .*is the only Squig on the Nice List/);
    assert.equal(eliminated.has("1"), false);
    const standings = embeds.filter(embed => embed.title.startsWith("Squig Survival - Final Standings"));
    assert.equal(standings.flatMap(page => page.description.split("\n")).length, entered);
    assert.ok(embeds.every(embed => embed.description.length <= 4096));
  });
}

test("winner takes the full pot and a blocked consolation transfer does not hold up rounds or the winner", async () => {
  const entered = 20;
  let releaseFirst;
  let encounteredBlockedReward = false;
  const first = new Promise(resolve => { releaseFirst = resolve; });
  const { ids, payouts, deaths, posts, getShareData } = await play(entered, {
    live: true,
    tryRevive: true,
    settings: { pool_increment: 50, revives_enabled: true },
    reward(request) {
      if (request.source === "survival") {
        assert.equal(encounteredBlockedReward, true);
        releaseFirst({ ok: false });
      } else if (!encounteredBlockedReward) {
        encounteredBlockedReward = true;
        return first;
      }
      return { ok: true };
    },
  });
  assert.equal(deaths.length, entered - 1);
  const winner = payouts.find(payout => payout.source === "survival");
  assert.equal(winner.userId, ids[0]);
  assert.equal(winner.amount, 1000);
  const consolation = payouts.filter(payout => payout.source === "survival_naughty_list");
  assert.equal(consolation.length, entered - 1);
  assert.deepEqual(consolation.map(item => item.userId), deaths);
  assert.ok(consolation.every((item, index) => item.amount === 200 && item.metadata.milestone === index + 1));
  assert.ok(posts.some(post => typeof post === "string" && /verdict is final/.test(post)));
  assert.ok(posts.some(post => typeof post === "string" && /Nice List winner.*1000 \$CHARM/.test(post)));
  assert.ok(posts.some(post => typeof post === "string" && /18 paid · 3600 \$CHARM\n\*\*Unconfirmed:\*\* 1/.test(post)));
  assert.match(getShareData("game-50", ids[0]).result.shareText, /only Squig on the Nice List/);
  assert.equal(getShareData("game-50", deaths[0]).result.payout, 0);
  assert.match(getShareData("game-50", deaths[1]).result.shareText, /200 \$CHARM won for being naughty/);
});

test("round panels use every artwork in the rotation before reshuffling", async () => {
  const { posts } = await play(43);
  const uploads = posts.filter(post => post.files?.[0]?.name?.startsWith("round-"));
  assert.equal(uploads.length, 42);
  for (const post of uploads) {
    const file = post.files[0];
    assert.equal(post.embeds[0].toJSON().image.url, `attachment://${file.name}`);
    assert.ok(fs.statSync(file.attachment).size > 0);
  }
  for (const start of [0, 20]) {
    assert.deepEqual(new Set(uploads.slice(start, start + 20).map(post => post.files[0].name)), new Set(ROUND_ART));
  }
});

test("channels without Attach Files can still render the round text", () => {
  const embed = new EmbedBuilder().setTitle("List Check");
  const payload = naughtyListArtPayload(embed, ROUND_ART[0], {
    client: { user: { id: "bot" } },
    permissionsFor: () => ({ has: () => false }),
  });
  assert.equal(payload.embeds[0].toJSON().title, "List Check");
  assert.equal(payload.embeds[0].toJSON().image, undefined);
  assert.equal(payload.files, undefined);
});
