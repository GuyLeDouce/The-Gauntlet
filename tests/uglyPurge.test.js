"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { chooseLobbyEra } = require("../src/survivalEraSelection");
const { getSurvivalEraDefinition, getSurvivalReviveFailLore } = require("../src/survivalEras");

const key = "ugly_purge";
const era = getSurvivalEraDefinition(key);
const pools = [
  [era.stories.sabotage, 120, ["{killer}", "{victim}"]],
  [era.stories.clumsiness, 80, ["{victim}"]],
  [era.stories.hidingSpots, 80, ["{victim}"]],
  [era.stories.resurrections, 100, ["{victim}"]],
  [getSurvivalReviveFailLore(key), 35, ["{player}"]],
  [era.loreLines, 64, ["{player}"]],
];

test("Purge is a selectable normal era with unique lines and the right roles", () => {
  assert.equal(chooseLobbyEra({ era_keys: [key] }).era, "The Ugly Purge");
  assert.equal(chooseLobbyEra({ era_keys: ["day_one", key] }, () => 1).era_key, key);
  assert.equal(era.mode, undefined);
  assert.equal(era.milestoneStages.length, 20);
  const seen = new Set();
  for (const [pool, minimum, roles] of pools) {
    assert.ok(pool.length >= minimum);
    for (const line of pool) {
      assert.deepEqual(line.match(/\{[^}]+\}/g)?.sort(), roles, line);
      assert.doesNotMatch(line, /@|[\r\n~*]/);
      assert.ok(line.length <= 110, line);
      const normalized = line.toLowerCase().replace(/[^a-z0-9]/g, "");
      assert.ok(!seen.has(normalized), line);
      seen.add(normalized);
    }
  }
});

test("each game exhausts its own pools, including across the reshuffle boundary", () => {
  const draw = era.createStoryPicker(pool => [...pool]);
  const other = era.createStoryPicker(pool => [...pool]);
  for (const [pool] of pools) {
    const copy = [...pool];
    const cycle = pool.map(() => draw(pool));
    assert.equal(new Set(cycle).size, pool.length);
    assert.notEqual(draw(pool), cycle.at(-1));
    assert.equal(other(pool), cycle[0]);
    assert.deepEqual(pool, copy);
  }
  let flip = false;
  const drawPair = era.createStoryPicker(pool => (flip = !flip) ? [...pool] : [...pool].reverse());
  const pair = ["a", "b"];
  assert.deepEqual(pair.concat(pair).map(() => drawPair(pair)), ["b", "a", "b", "a"]);
});

// Exercise the production loop and Discord builders. Do not connect to Discord,
// the database, canvas or DRIP. Control the probability rolls, not the results.
function loadGame(probabilities = [], overrides = {}) {
  const filename = require.resolve("../src/survival");
  const localRequire = createRequire(filename);
  const context = {
    module: { exports: {} }, console,
    setTimeout: fn => fn(),
    require(name) {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name === "crypto") return {
        randomInt(min, max) {
          if (min === 1_000_000 && probabilities.length) return probabilities.shift();
          return (max ?? min) - 1;
        },
      };
      if (name === "./imageStore") return { imageStore: { getSurvivalImages: async () => [] } };
      if (["./survivalStore", "./drip", "@napi-rs/canvas"].includes(name)) return {};
      return localRequire(name);
    },
  };
  vm.runInNewContext(fs.readFileSync(filename, "utf8"), context, { filename });
  return context.module.exports;
}

test("payouts match Day One, including the five-player cutoff and bonuses", () => {
  const game = loadGame();
  for (const n of [1, 2, 5, 6, 51, 500]) {
    const ids = Array.from({ length: n }, (_, i) => String(i));
    for (const bonus_active of [false, true]) {
      const payouts = era_key => game.calculateSurvivalPayouts(ids, ids, {
        era_key, pool_increment: 57, bonus_active, bonus_required_players: 5, bonus_multiplier: 1.5,
      });
      assert.deepEqual(payouts(key), payouts("day_one"));
    }
  }
});

async function play(count, { chaos = false, rolls = [], manual = false } = {}) {
  const game = loadGame(rolls);
  const players = Array.from({ length: count }, (_, i) => String(100000000000000000n + BigInt(i)));
  const pages = [];
  const replies = [];
  const channel = {
    id: "fake-channel",
    async send(payload) {
      if (!payload.embeds) return replies.push(payload.content || payload);
      const page = { ...payload.embeds[0].toJSON() };
      if (page.title.includes("All Clear")) {
        assert.equal(payload.files.length, 1);
        assert.equal(payload.files[0].name, "purge-last-squig-standing.png");
        assert.ok(fs.statSync(payload.files[0].attachment).size > 0);
        assert.equal(page.image.url, "attachment://purge-last-squig-standing.png");
      } else {
        assert.equal(payload.files, undefined);
      }
      pages.push(page);
      if (manual && pages.length === 1) {
        const attempt = () => game.handlePublicReviveCommand({ channel, author: { id: players.at(-1) } });
        await attempt();
        await attempt();
        await attempt();
      }
      return { edit: async update => Object.assign(page, update.embeds[0].toJSON()) };
    },
  };
  await game.runSurvival(channel, players, {
    era_key: key, test_mode: true, creator_chaos: chaos,
    test_player_names: Object.fromEntries(players.map((id, i) => [id, "Test Squig " + (i + 1)])),
  });
  assert.equal(game.hasActiveSurvivalRun(channel.id), false);
  assert.match(pages.at(-1).title, /Admin Test Complete/);
  assert.equal(pages.filter(p => p.title.includes("All Clear")).length, 1);
  for (const page of pages) {
    assert.ok(page.description.length <= 4096);
    assert.doesNotMatch(page.description, /\{(victim|killer|player)\}/);
  }
  const rounds = pages.filter(p => p.title.startsWith("🚨 The Ugly Purge -"));
  const story = rounds.map(p => p.description).join("\n");
  return { rounds, story, replies };
}

test("1–500 player games show every elimination, including across Discord pages", async () => {
  for (const count of [1, 2, 6, 36, 500]) {
    const { rounds, story } = await play(count);
    assert.equal((story.match(/💀 /g) || []).length, count - 1);
    assert.equal(new Set(story.match(/~~Test Squig \d+~~/g)).size, count - 1);
    if (count === 500) assert.ok(rounds.some(p => p.title.includes("continued")));
    if (count === 36) assert.equal(rounds[0].description.match(/💀 /g).length, 12);
  }
  const chaos = await play(30, { chaos: true });
  assert.equal(chaos.rounds.length, 29);
  for (const round of chaos.rounds) assert.equal(round.description.match(/💀 /g).length, 1);
});

test("standard automatic and !revive paths use Purge lines and respect the attempt cap", async () => {
  // The first roll is the test run ID. One automatic success, then no more.
  const auto = await play(9, { rolls: [1, 179999, 180000] });
  assert.ok(auto.story.includes(era.stories.resurrections.at(-1).replace("{victim}", "Test Squig 7")));
  assert.equal(auto.story.match(/💀 /g).length, 9);
  const manual = await play(9, { manual: true, rolls: [1, 180000, 80000, 79999] });
  const mention = "<@100000000000000008>";
  assert.ok(manual.replies[0].includes(getSurvivalReviveFailLore(key).at(-1).replace("{player}", mention)));
  assert.ok(manual.replies[1].includes(era.stories.resurrections.at(-1).replace("{victim}", mention)));
  assert.match(manual.replies[2], /both revive attempts/);
  assert.equal(manual.story.match(/💀 /g).length, 9);
});

test("solo instant win uses the winner attachment and keeps the regular payout", async () => {
  const posts = [];
  const payouts = [];
  const game = loadGame([], {
    "./survivalStore": { survivalStore: { createGame: async () => 42, recordJoin: async () => {} } },
    "./drip": {
      rewardCharmAmount: async ({ amount }) => { payouts.push(amount); return { ok: true }; },
      logCharmReward: async () => {},
    },
  });
  await game.runSurvival({ id: "solo", send: async payload => posts.push(payload) },
    ["100000000000000001"], { era_key: key, pool_increment: 75 });
  assert.deepEqual(payouts, [75]);
  assert.equal(posts.at(-1).files[0].name, "purge-last-squig-standing.png");
  assert.match(posts.at(-1).embeds[0].toJSON().description, /lawn furniture/);
  assert.equal(game.hasActiveSurvivalRun("solo"), false);
});

test("Discord can read the three PNG uploads and each matches its embed", async () => {
  const { EmbedBuilder, MessagePayload } = require("discord.js");
  const { sendPurgePanel } = require("../src/uglyPurgeArt");
  for (const stage of ["lobby", "start", "winner"]) {
    const channel = { send: async payload => payload };
    const panel = await sendPurgePanel(channel, stage, new EmbedBuilder().setTitle(stage));
    const message = MessagePayload.create(channel, panel);
    await message.resolveFiles();
    const [file] = message.files;
    assert.equal(panel.embeds[0].toJSON().image.url, "attachment://" + file.name);
    assert.ok(panel.files[0].description.length > 0);
    assert.equal(file.data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.ok(file.data.length < 8 * 1024 * 1024);
  }
});

test("missing permissions and rejected file uploads leave text and buttons intact", async () => {
  const { EmbedBuilder } = require("discord.js");
  const { sendPurgePanel } = require("../src/uglyPurgeArt");
  const components = [{ type: 1 }];
  for (const permitted of [false, true]) {
    let attempts = 0;
    const channel = {
      client: { user: {} }, permissionsFor: () => ({ has: () => permitted }),
      async send(payload) {
        attempts++;
        if (payload.files) throw Object.assign(new Error("file too large"), { status: 413 });
        return payload;
      },
    };
    const panel = await sendPurgePanel(channel, "lobby", new EmbedBuilder().setTitle("Purge"), { components });
    assert.equal(attempts, permitted ? 2 : 1);
    assert.equal(panel.components, components);
    assert.equal(panel.embeds[0].toJSON().title, "Purge");
    assert.equal(panel.embeds[0].toJSON().image, undefined);
    assert.equal(panel.files, undefined);
  }
});
