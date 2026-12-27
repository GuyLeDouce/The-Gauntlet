"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createHash } = require("node:crypto");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const { chooseLobbyEra } = require("../src/survivalEraSelection");
const { getSurvivalEraDefinition, getSurvivalReviveFailLore } = require("../src/survivalEras");
const { createPurgeSceneDeck } = require("../src/purgeSceneDeck");
const { createPurgeBounties, describePurgeBounties, bountyBreakdown, bountySummary } = require("../src/purgeBounties");
const scenes = require("../src/purgeScenes.json");

const key = "ugly_purge";
const era = getSurvivalEraDefinition(key);
const sceneByName = new Map(scenes.map(scene => [scene.name, scene]));
const scenePath = name => join(__dirname, "..", "assets", "ugly-purge", name);
const pools = [
  [era.stories.sabotage, 120, ["{killer}", "{victim}"]],
  [era.stories.clumsiness, 80, ["{victim}"]],
  [era.stories.hidingSpots, 80, ["{victim}"]],
  [era.stories.resurrections, 100, ["{victim}"]],
  [getSurvivalReviveFailLore(key), 35, ["{player}"]],
  [era.loreLines, 90, ["{player}"]],
];

test("each Purge scene has its own non-Legend Squig, artwork and matching event roles", () => {
  // UglyDex data/squigs.json, records flagged legendary.
  const legends = new Set([
    69, 147, 221, 550, 558, 1374, 1497, 1619, 1742, 1865, 1988, 2111, 2233, 2356, 2479, 2602,
    2725, 2848, 2970, 3093, 3216, 3339, 3462, 3584, 3707, 3830, 3953, 4076, 4198, 4321, 4444,
  ]);
  assert.equal(sceneByName.size, scenes.length);
  assert.equal(new Set(scenes.map(s => s.tokenId)).size, scenes.length);
  const images = new Set();
  const templates = new Set();
  for (const { name, tokenId, description, kill, self, revive } of scenes) {
    assert.ok(Number.isInteger(tokenId) && tokenId >= 1 && tokenId <= 4444 && !legends.has(tokenId), name);
    assert.match(name, /^round-[a-z0-9-]+\.webp$/);
    assert.ok(description.trim().length > 0 && description.length <= 1024, name);
    assert.deepEqual(kill.match(/\{[^}]+\}/g)?.sort(), ["{killer}", "{victim}"], name);
    assert.deepEqual(self.match(/\{[^}]+\}/g), ["{victim}"], name);
    if (revive) assert.deepEqual(revive.match(/\{[^}]+\}/g), ["{victim}"], name);
    for (const line of [kill, self, revive].filter(Boolean)) {
      assert.ok(line.length <= 110 && !/[@\r\n~*]/.test(line), line);
      assert.ok(!templates.has(line), line);
      templates.add(line);
    }
    const file = fs.readFileSync(scenePath(name));
    assert.ok(file.length > 20 && file.length < 8 * 1024 * 1024, name);
    assert.equal(file.toString("ascii", 0, 4), "RIFF", name);
    assert.equal(file.readUInt32LE(4) + 8, file.length, name);
    assert.equal(file.toString("ascii", 8, 15), "WEBPVP8", name);
    images.add(createHash("sha256").update(file).digest("hex"));
  }
  assert.equal(images.size, scenes.length);
});

test("scene decks reserve revival art, share no state and never recycle a used image", () => {
  const fresh = () => createPurgeSceneDeck(pool => [...pool]);
  const deck = fresh();
  const other = fresh();
  const seen = new Set();
  const ordinary = scenes.filter(s => !s.revive).length;
  for (let i = 0; i < scenes.length; i++) {
    const type = i < ordinary ? (i % 2 ? "self" : "kill") : "revive";
    const scene = deck.take(type);
    assert.ok(scene[type]);
    assert.equal(Boolean(scene.revive), type === "revive");
    seen.add(scene.name);
  }
  assert.equal(seen.size, scenes.length);
  for (const type of ["kill", "self", "revive"]) assert.equal(deck.take(type), null);
  assert.ok(other.take("revive").revive);
});

test("Purge is a selectable normal era with unique lines and the right roles", () => {
  assert.equal(chooseLobbyEra({ era_keys: [key] }).era, "The Ugly Purge");
  assert.equal(chooseLobbyEra({ era_keys: ["day_one", key] }, () => 1).era_key, key);
  assert.equal(era.mode, undefined);
  assert.ok(new Set(era.milestoneStages.map(stage => stage.title)).size >= 30);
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
function loadGame(probabilities = [], overrides = {}, category = 2) {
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
          if (min === 3 && max === undefined) return category;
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

const guyId = "826581856400179210";
const bountySource = "survival_purge_bounty";

test("bounties survive multiple lives and concurrent settlement calls pay just once", async () => {
  const game = createPurgeBounties(37);
  game.recordDeath(guyId, "A");
  game.recordRevival(guyId);
  game.recordDeath("A", null);
  game.recordRevival("A");
  game.recordDeath(guyId, "A");
  game.recordDeath("A", "B");
  const placements = ["B", "A", guyId, "A"];
  const calls = [];
  const pay = async row => {
    calls.push(row.userId);
    return row.userId !== "B";
  };
  const first = game.settle(placements, pay);
  const second = game.settle(placements, pay);
  assert.equal(first, second);
  const result = await first;
  assert.equal(await game.settle(placements, pay), result);
  assert.deepEqual(calls, ["B", "A", guyId]);
  assert.deepEqual([...result.paid], [["A", 2 * 37 + 400 + 500 + 10 + 15], [guyId, 15]]);
  assert.equal(result.unconfirmed, 1);
  assert.equal(result.total, 1014);
  const row = bountyBreakdown(result.awards.get("A"));
  assert.match(row, /🔪×2.*💀×1.*🧟×1.*🎯\+400.*🩸\+500.*\+999/);
  const summary = bountySummary(result).join("\n");
  assert.match(summary, /Most kills \(2\).*<@A>/);
  assert.match(summary, /Killed GuyLeDouce.*<@A>/);
  assert.match(summary, /1014 \$CHARM/);
  assert.match(summary, /1 bounty payment unconfirmed/);
  assert.match(describePurgeBounties(37), /Kill \+37/);
  assert.equal(createPurgeBounties(37).finish(placements).size, 0);
});

// Exercise the live settlement path with local doubles only. With the default
// maximum rolls, the last player dies and the preceding player gets the kill.
async function playForRewards(players, {
  rolls = [], category = 2, manual = false, failId, settings = {},
} = {}) {
  const transfers = [];
  const kills = [];
  const noop = () => {};
  const game = loadGame(rolls, {
    "./survivalStore": { survivalStore: {
      createGame: async () => 42, recordJoin: noop, addDeath: noop, setPlacement: noop, addImageUse: noop,
      addElimination: (_, id) => kills.push(id),
    } },
    "./drip": {
      async rewardCharmAmount({ source, userId, amount }) {
        transfers.push({ source, userId, amount });
        return { ok: !(source === bountySource && userId === failId) };
      },
      logCharmReward: noop,
    },
    "@napi-rs/canvas": {
      loadImage: noop,
      createCanvas: () => ({
        getContext: () => ({ drawImage: noop, fillRect: noop, beginPath: noop, arc: noop,
          fill: noop, stroke: noop, fillText: noop }),
        toBuffer: () => null,
      }),
    },
  }, category);
  const channel = {
    id: "rewards",
    client: { users: { fetch: async id => ({ username: id }) } },
    async send(payload) {
      if (manual && payload.embeds?.[0]?.data.title?.startsWith("🚨 The Ugly Purge -")) {
        manual = false;
        const message = { channel, author: { id: players.at(-1) } };
        await game.handlePublicReviveCommand(message);
        await game.handlePublicReviveCommand(message);
      }
      return { edit: noop };
    },
  };
  await game.runSurvival(channel, players, {
    era_key: key, pool_increment: 70, bonus_active: true, bonus_multiplier: 2,
    bonus_required_players: 6, ...settings,
  });
  const bounties = transfers.filter(t => t.source === bountySource);
  assert.equal(new Set(bounties.map(t => t.userId)).size, bounties.length);
  return {
    transfers, kills, bounties: Object.fromEntries(bounties.map(t => [t.userId, t.amount])),
    share: id => game.getSurvivalShareData("game-42", id)?.result,
  };
}

test("Purge bounties stack on the boosted podium and follow each kill and successful revival", async () => {
  const players = ["101", "102", "103", "104", "105", guyId];
  // Guy returns automatically or via a failed !revive followed by a successful one.
  for (const options of [{ rolls: [0] }, { rolls: [999999, 80000, 79999], manual: true }]) {
    const { transfers, kills, bounties, share } = await playForRewards(players, options);
    assert.deepEqual(kills, ["105", "105", "104", "103", "102", "101"]);
    assert.deepEqual(transfers.slice(0, 3), [
      { source: "survival", userId: "101", amount: 420 },
      { source: "survival", userId: "102", amount: 252 },
      { source: "survival", userId: "103", amount: 168 },
    ]);
    assert.equal(transfers.length, 9);
    assert.deepEqual(bounties, {
      101: 70, 102: 70, 103: 70, 104: 70, 105: 2 * (70 + 200) + 500, [guyId]: 15,
    });
    assert.equal(share("101").payout, 490);
    assert.equal(share("105").payout, 1040);
    assert.equal(share(guyId).payout, 15);
  }
});

test("all 59 kills pay across 25 panels, including the kills without their own illustration", async () => {
  const players = Array.from({ length: 60 }, (_, i) => String(100000000000000000n + BigInt(i)));
  // A neighbouring snowflake must not receive Guy's special treatment.
  players[59] = "826581856400179211";
  const { bounties, kills } = await playForRewards(players);
  assert.equal(kills.length, 59);
  assert.equal(Object.keys(bounties).length, 59);
  assert.equal(Object.values(bounties).reduce((sum, amount) => sum + amount, 0), 59 * 70 + 500);
});

test("both self-elimination categories pay Guy only the self bounty and produce no kill leader", async () => {
  for (const category of [0, 1]) {
    const { bounties, kills } = await playForRewards(["101", guyId], { category });
    assert.deepEqual(kills, []);
    assert.deepEqual(bounties, { [guyId]: 10 });
  }
});

test("a failed bounty never inflates a share, triggers a retry or blocks the other tied killers", async () => {
  const { bounties, share } = await playForRewards(["101", "102", "103", "104"], { failId: "102" });
  assert.deepEqual(bounties, { 101: 237, 102: 237, 103: 236 });
  assert.equal(share("101").payout, 280 + 237);
  assert.equal(share("102").payout, 0);
  assert.equal(share("103").payout, 236);
});

test("simulation sends no transfers and normal Day One kills never get Purge bounties", async () => {
  const players = ["101", guyId];
  const simulation = await playForRewards(players, { settings: { test_mode: true } });
  assert.deepEqual(simulation.transfers, []);
  const other = await playForRewards(players, { settings: { era_key: "day_one" } });
  assert.deepEqual(other.kills, ["101"]);
  assert.deepEqual(other.bounties, {});
});

async function play(count, { chaos = false, rolls = [], manual = false, category = 2 } = {}) {
  const game = loadGame(rolls, {}, category);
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
      } else if (page.title.startsWith("🚨 The Ugly Purge -")) {
        assert.equal(payload.files.length, 1);
        const [file] = payload.files;
        const scene = sceneByName.get(file.name);
        assert.ok(scene, file.name);
        assert.equal(file.attachment, scenePath(scene.name));
        assert.equal(file.description, scene.description);
        assert.equal(page.image.url, "attachment://" + scene.name);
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
  assert.equal(new Set(rounds.map(p => p.image.url)).size, rounds.length);
  for (const page of rounds) {
    const scene = sceneByName.get(page.image.url.slice("attachment://".length));
    // Match the actual, fully revealed Discord lines, including the roles and strikethrough.
    const lines = page.description.split("\n");
    const matches = lines.some(line => {
      if (line.startsWith("✨ **") && line.endsWith("**")) {
        return line.slice("✨ **".length, -2).replace(/Test Squig \d+/g, "{victim}") === scene.revive;
      }
      if (!line.startsWith("💀 ")) return false;
      return line.slice("💀 ".length).replace(/~~Test Squig \d+~~/g, "{victim}")
        .replace(/Test Squig \d+/g, "{killer}") === scene[category === 2 ? "kill" : "self"];
    });
    assert.ok(matches, scene.name + " should illustrate one of the events in " + page.description);
  }
  const story = rounds.map(p => p.description).join("\n");
  return { rounds, story, replies };
}

const killsByPanel = rounds => rounds.map(round => (round.description.match(/💀 /g) || []).length);

test("Purge scales smaller games and gives 60–500 entrants 25 panels before revivals", async () => {
  for (const [count, panels] of [[1, 0], [2, 1], [5, 4], [6, 5], [20, 12], [36, 20],
    [59, 25], [60, 25], [61, 25], [80, 25], [100, 25], [150, 25], [500, 25]]) {
    const { rounds, story } = await play(count);
    assert.equal((story.match(/💀 /g) || []).length, count - 1);
    assert.equal(new Set(story.match(/~~Test Squig \d+~~/g)).size, count - 1);
    assert.equal(rounds.length, panels, String(count));
    assert.equal(new Set(rounds.map(r => r.title)).size, panels);
    assert.ok(rounds.every(r => !r.title.includes("continued")));
    const kills = killsByPanel(rounds);
    if (count >= 5) assert.deepEqual(kills.slice(-4), [1, 1, 1, 1]);
    if (count === 60) assert.deepEqual(kills, [...Array(13).fill(3), ...Array(8).fill(2), 1, 1, 1, 1]);
    if (count === 36) assert.equal(kills[0], 2);
  }
});

test("Purge accounts for early revivals and gives late revivals their own panels", async () => {
  const rolls = [1, ...Array.from({ length: 25 }, (_, i) => [0, 5, 11, 16, 23].includes(i) ? 0 : 999999)];
  const { rounds, story } = await play(60, { rolls });
  const kills = killsByPanel(rounds);
  assert.equal(kills.length, 26);
  assert.equal(kills.reduce((a, b) => a + b, 0), 64);
  assert.deepEqual(kills.slice(-5), [1, 1, 1, 1, 1]);
  assert.equal(story.match(/RESURRECTION!/g).length, 5);
});

test("Creator Chaos stays at one elimination per panel", async () => {
  const chaos = await play(30, { chaos: true });
  assert.equal(chaos.rounds.length, 29);
  for (const round of chaos.rounds) assert.equal(round.description.match(/💀 /g).length, 1);
});

test("60 players get distinct event illustrations even with repeated revivals and Creator Chaos", async () => {
  for (const category of [0, 1]) await play(60, { category });
  const { rounds } = await play(60, { chaos: true, rolls: [1, ...Array(16).fill(0)] });
  assert.equal(rounds.length, 75);
  assert.equal(rounds.filter(p => p.description.includes("RESURRECTION!")).length, 16);
  // Force revivals beyond the supply of comeback art. Those panels still
  // illustrate a real death, all the way to the last unused scene.
  const longGame = await play(60, { chaos: true, rolls: [1, ...Array(41).fill(0)] });
  assert.equal(longGame.rounds.length, 100);
  assert.equal(longGame.rounds.filter(p => p.description.includes("RESURRECTION!")).length, 41);
});

test("standard automatic and !revive paths use Purge lines and respect the attempt cap", async () => {
  // The first roll is the test run ID. One automatic success, then no more.
  const auto = await play(9, { rolls: [1, 179999, 180000] });
  const scene = sceneByName.get(auto.rounds[0].image.url.slice("attachment://".length));
  assert.ok(auto.rounds[0].description.includes(scene.revive.replace("{victim}", "Test Squig 8")));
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
