"use strict";

const GUY_ID = "826581856400179210";
const GUY_BONUS = 200;
const SELF = 10;
const REVIVAL = 15;
const MOST_KILLS = 500;

function describePurgeBounties(killValue) {
  return [
    "**Purge Bounties · extra $CHARM on top of the prize pool**",
    `🔪 Kill +${killValue} · 💀 Self-elimination +${SELF} · 🧟 Revival +${REVIVAL}`,
    `🎯 Kill GuyLeDouce for an extra ${GUY_BONUS} · 🩸 Most kills +${MOST_KILLS} (split on ties)`,
  ].join("\n");
}

// One tally per run. A revival removes a death from the standings, but never
// erases bounties earned in a previous life.
function createPurgeBounties(killValue) {
  const stats = new Map();
  let mostKills = 0;
  let awards;
  let settlement;

  function player(id) {
    if (!stats.has(id)) {
      stats.set(id, { userId: id, kills: 0, self: 0, revivals: 0, guyKills: 0 });
    }
    return stats.get(id);
  }

  function recordDeath(victimId, killerId) {
    if (!killerId || killerId === victimId) {
      player(victimId).self++;
      return;
    }
    const killer = player(killerId);
    killer.kills++;
    if (victimId === GUY_ID) killer.guyKills++;
    mostKills = Math.max(mostKills, killer.kills);
  }

  function recordRevival(userId) {
    player(userId).revivals++;
  }

  function finish(placements) {
    if (awards) return awards;
    const leaders = mostKills ? [...stats.values()].filter(p => p.kills === mostKills).length : 0;
    const share = leaders ? Math.floor(MOST_KILLS / leaders) : 0;
    let remainder = leaders ? MOST_KILLS % leaders : 0;
    awards = new Map();
    // Split whole tokens in finishing order, including any leftover units.
    for (const id of new Set(placements)) {
      const p = stats.get(id);
      if (!p) continue;
      let leaderBonus = 0;
      if (leaders && p.kills === mostKills) {
        leaderBonus = share;
        if (remainder > 0) {
          leaderBonus++;
          remainder--;
        }
      }
      const amount = p.kills * killValue + p.self * SELF + p.revivals * REVIVAL
        + p.guyKills * GUY_BONUS + leaderBonus;
      awards.set(id, { ...p, killValue, leaderBonus, amount });
    }
    return awards;
  }

  // A second call, even while payments are in flight, shares the same result.
  function settle(placements, pay) {
    settlement ??= payAwards(finish(placements), pay);
    return settlement;
  }
  return { recordDeath, recordRevival, finish, settle };
}

async function payAwards(awards, pay) {
  const paid = new Map();
  let total = 0;
  for (const award of awards.values()) {
    if (await pay(award)) {
      paid.set(award.userId, award.amount);
      total += award.amount;
    }
  }
  return { awards, paid, total, unconfirmed: awards.size - paid.size };
}

function bountySummary({ awards, paid, total, unconfirmed }) {
  const rows = [...awards.values()];
  const leaders = rows.filter(row => row.leaderBonus);
  const hunters = rows.filter(row => row.guyKills);
  const names = group => group.slice(0, 4).map(row => `<@${row.userId}>`).join(", ")
    + (group.length > 4 ? ` and ${group.length - 4} more` : "");
  const lines = ["", "**Purge Bounties**"];
  if (leaders.length) {
    lines.push(`🩸 Most kills (${leaders[0].kills}) · ${names(leaders)}`);
  }
  if (hunters.length) lines.push(`🎯 Killed GuyLeDouce · ${names(hunters)}`);
  lines.push(`**${total} $CHARM** paid to ${paid.size} player${paid.size === 1 ? "" : "s"} on top of placement prizes.`);
  if (unconfirmed) {
    lines.push(`⚠️ ${unconfirmed} bounty payment${unconfirmed === 1 ? "" : "s"} unconfirmed. Staff can check the DRIP log.`);
  }
  return lines;
}

function bountyBreakdown(award) {
  if (!award) return "";
  const { kills, self, revivals, guyKills, leaderBonus, amount } = award;
  return [
    kills && `🔪×${kills}`,
    self && `💀×${self}`,
    revivals && `🧟×${revivals}`,
    guyKills && `🎯+${guyKills * GUY_BONUS}`,
    leaderBonus && `🩸+${leaderBonus}`,
    `**+${amount}**`,
  ].filter(Boolean).join(" ");
}

module.exports = { createPurgeBounties, describePurgeBounties, bountyBreakdown, bountySummary };
