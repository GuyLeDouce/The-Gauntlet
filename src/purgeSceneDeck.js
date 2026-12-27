"use strict";

const scenes = require("./purgeScenes.json");

function createPurgeSceneDeck(shuffle) {
  // Shuffle once per game. Save scenes with a comeback for actual revivals,
  // but let long games use the remaining ones for their death variants too.
  const deck = shuffle(scenes);
  const deaths = deck.filter(scene => !scene.revive);
  const revivals = deck.filter(scene => scene.revive);
  return {
    take(type) {
      if (type === "revive") return revivals.pop() ?? null;
      if (type === "kill" || type === "self") return deaths.pop() ?? revivals.pop() ?? null;
      return null;
    },
  };
}

module.exports = { createPurgeSceneDeck };
