"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { getSurvivalEraDefinition } = require("../src/survivalEras");
const { chooseLobbyEra } = require("../src/survivalEraSelection");

const sourcePath = require.resolve("../src/survival");
const source = fs.readFileSync(sourcePath, "utf8");
const localRequire = createRequire(sourcePath);

function loadGame({ reviveOnce = false } = {}) {
  let millionRolls = 0;
  const context = {
    module: { exports: {} },
    console,
    setTimeout(callback) { callback(); },
    require(name) {
      if (name === "crypto") return {
        randomInt(min, max) {
          if (min === 1_000_000) {
            millionRolls += 1;
            // The first draw supplies the simulated run ID.
            return reviveOnce && millionRolls === 2 ? 0 : min - 1;
          }
          return (max ?? min) - 1;
        },
      };
      if (name === "./imageStore") return { imageStore: { getSurvivalImages: async () => [] } };
      if (name === "./survivalStore") return { survivalStore: new Proxy({}, {
        get() { assert.fail("a test run must not write to the stats store"); },
      }) };
      if (name === "./drip") return {
        rewardCharmAmount() { assert.fail("a test run must not make payouts"); },
      };
      return localRequire(name);
    },
  };
  vm.runInNewContext(source, context, { filename: sourcePath });
  return context.module.exports.runSurvival;
}

async function play(entered, options) {
  const ids = Array.from({ length: entered }, (_, index) => String(index + 1));
  const names = Object.fromEntries(ids.map(id => [id, `Squig ${id} ${"x".repeat(55)}`]));
  const embeds = [];
  await loadGame(options)({
    id: "test-channel",
    async send(payload) {
      for (const embed of payload.embeds) embeds.push(embed.toJSON());
    },
  }, ids, { era_key: "naughty_list", test_mode: true, test_player_names: names });
  return embeds;
}

test("Christmas era can be selected through the normal era pool", () => {
  const settings = chooseLobbyEra({ era_keys: ["naughty_list"] });
  assert.equal(settings.era, "The Naughty List Goes Live");
  assert.match(getSurvivalEraDefinition(settings.era_key).lobby.description, /UGLY sign/);
});

for (const entered of [5, 20, 150, 301]) {
  test(`Christmas Survival plays all rounds with ${entered} entrants`, async () => {
    const embeds = await play(entered);
    const panels = embeds.filter(embed => / · Round \d+/.test(embed.title));
    assert.match(panels[0].title, /^The List Goes Live · Round 1/);
    assert.match(panels[0].description, /steals the Squig Elves’ evidence stamp/);
    assert.equal(panels.filter(panel => /^Final Round ·/.test(panel.title)).length, 1);
    assert.match(panels.at(-1).description, /Tampering with the Naughty List.*closes the book/);
    assert.equal(panels.at(-1).footer.text, "1 Squig Remaining");
    assert.equal(panels.filter(panel => panel.footer?.text === "2 Squigs Remaining").length, 1);

    const deaths = panels.flatMap(panel =>
      [...panel.description.matchAll(/\*\*\*~~Squig (\d+) /g)].map(match => match[1])
    );
    assert.equal(deaths.length, entered - 1);
    assert.equal(new Set(deaths).size, entered - 1);
    for (const panel of panels) {
      assert.ok(panel.description.split("\n").length <= 6);
      assert.doesNotMatch(panel.description, /\{(?:killer|victim)\}/);
      for (const line of panel.description.split("\n").filter(line => line.startsWith("☠️"))) {
        assert.match(line, /^☠️ \| \*\*\*Squig \d+ .*?\*\*\*.*\*\*\*~~Squig \d+ .*?~~\*\*\*/);
        assert.doesNotMatch(line, /ducks and tumbles/);
      }
    }
    const standings = embeds.filter(embed => embed.title.startsWith("Squig Survival - Final Standings"));
    assert.equal(standings.flatMap(page => page.description.split("\n")).length, entered);
    assert.ok(embeds.every(embed => embed.description.length <= 4096));
  });
}

test("a normal resurrection is part of the story and gameplay carries on", async () => {
  const embeds = await play(5, { reviveOnce: true });
  const opening = embeds.find(embed => /Round 1/.test(embed.title));
  assert.equal(opening.footer.text, "5 Squigs Remaining");
  assert.match(opening.description, /RESURRECTION/);
  assert.equal(embeds.filter(embed => /^Final Round ·/.test(embed.title)).length, 1);
});
