// survival.js
// Core RNG story engine for Squig Survival.

const { randomInt: cryptoRandomInt } = require("crypto");
const {
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const { buildSurvivalShareText } = require("./survivalShare");
const { storyPlayer, renderedStoryPlayer } = require("./survivalPlayer");
const { sendSurvivalMilestone } = require("./milestoneRetention");
const { addSurvivalArtCredit } = require("./survivalArtCredit");
const { createNaughtyListStory, naughtyListRoundDelay, splitEmbedLines } = require("./naughtyList");
const { ROUND_ART, WINNER_ART, naughtyListArtPayload } = require("./naughtyListArt");
const { sendPurgePanel } = require("./uglyPurgeArt");
const { createPurgeSceneDeck } = require("./purgeSceneDeck");
const { createPurgeBounties, bountyBreakdown, bountySummary } = require("./purgeBounties");
const { normalizeEraKey } = require("./deathRace");
const { MILESTONES: SQUIGWRECK_MILESTONES, VICTORY: SQUIGWRECK_VICTORY } = require("./deathRaceNarrative");
const { createRaceNarrativeState, buildRaceRoundNarrative } = require("./deathRaceScenarios");
const {
  createSquigwreckPresentationState,
  chooseSquigwreckBroadcast,
  squigwreckChampionDescription,
} = require("./squigwreckPresentation");
const { rewardCharmAmount, logCharmReward, DRIP_LOG_CHANNEL_ID } = require("./drip");
const { imageStore } = require("./imageStore");
const { survivalStore } = require("./survivalStore");
const {
  SURVIVAL_ERAS,
  getSurvivalEraDefinition,
  getSurvivalReviveFailLore,
  getSurvivalAliveTauntLore,
  getUglyCityChapter,
  getUglyCityImagePromptForChapter,
} = require("./survivalEras");
const {
  UGLY_FORTUNE_PRIZES,
  UGLY_FORTUNE_SPIN_TITLE,
  isUglyFortuneBonusPrize,
  normalizeBonusPrizeValue,
  pickUglyFortunePrize,
} = require("./uglyFortune");

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const REVEAL_DELAY_MS = 2000;
const MILESTONE_PAUSE_MS = 20000;
const SHARED_LOCKED_FIRST_IMAGE = "https://i.imgur.com/jfVffAW.jpeg";
const SURVIVAL_IMAGE_SUBMISSION_URL =
  "https://imagesubmit-production.up.railway.app/";
const REVIVE_SUCCESS_IMAGE_TAG = "revive_success";
const REVIVE_FAILED_IMAGE_TAG = "revive_failed";
const SPECIAL_SURVIVAL_IMAGE_TAGS = new Set([
  REVIVE_SUCCESS_IMAGE_TAG,
  REVIVE_FAILED_IMAGE_TAG,
]);
const SHARED_FALLBACK_STAGE_IMAGES = [
  "https://i.imgur.com/jYNKD3d.jpeg",
  "https://i.imgur.com/8hJ6XEE.jpeg",
  "https://i.imgur.com/yBmAjMh.jpeg",
  "https://i.imgur.com/fiNkaTa.jpeg",
  "https://i.imgur.com/r5Nysp5.jpeg",
  "https://i.imgur.com/oDDwiXk.jpeg",
  "https://i.imgur.com/1NTPdp2.jpeg",
  "https://i.imgur.com/R4wlJ1q.jpeg",
  "https://i.imgur.com/RJwmxm4.jpeg",
  "https://i.imgur.com/atw2YPn.jpeg",
  "https://i.imgur.com/9RY06vL.jpeg",
  "https://i.imgur.com/dnTGhgl.jpeg",
  "https://i.imgur.com/whAJaka.jpeg",
  "https://i.imgur.com/njckQiQ.jpeg",
  "https://i.imgur.com/szOnMxN.jpeg",
  "https://i.imgur.com/K4x6Dgk.jpeg",
  "https://i.imgur.com/Nmc9UPb.jpeg",
  "https://i.imgur.com/bZwvi5J.jpeg",
  "https://i.imgur.com/Tlf4elV.jpeg",
  "https://i.imgur.com/K1BMD1e.jpeg",
  "https://i.imgur.com/eDAkAOV.png",
];

const pick = (arr) => arr[cryptoRandomInt(arr.length)];
const randInt = (min, max) => cryptoRandomInt(min, max + 1);
const chance = (probability) =>
  cryptoRandomInt(1_000_000) < Math.floor(probability * 1_000_000);
const survivalRunStatuses = new Map();
const activeSurvivalRuns = new Map();
const survivalShareSessions = new Map();
const MAX_SURVIVAL_SHARE_SESSIONS = 20;
const SURVIVAL_SHARE_DISCORD_CHANNEL_ID = "1334345680461762671";
const SURVIVAL_IMAGE_PROMPT_CUSTOM_ID_PREFIX = "survive:image-prompt:";
const SURVIVAL_IMAGE_PROMPT_MESSAGE_LIMIT = 1900;
const UGLY_CITY_FOUNDER_IMAGE_URL = "https://i.imgur.com/CiETPBi.png";
const UGLY_FORTUNE_SPIN_DELAY_MS = 500;
const UGLY_FORTUNE_SPIN_TICKS = 12;

function buildSurvivalImageSubmissionRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel("Submit Image")
      .setURL(SURVIVAL_IMAGE_SUBMISSION_URL)
  );
}

function buildUglyFortuneRotationLabel(spinIndex) {
  const prizes = UGLY_FORTUNE_PRIZES;
  if (!prizes.length) return "Mystery Prize";

  return prizes[spinIndex % prizes.length]?.label || "Mystery Prize";
}

function buildUglyFortuneSpinEmbed(winnerMention, prize = null, options = {}) {
  const lines = [`${winnerMention} is about to find out what their bonus is...`];

  if (options.spinning) {
    lines.push(
      "",
      `Spinning: **${buildUglyFortuneRotationLabel(options.spinIndex || 0)}**`
    );
  } else if (prize?.label) {
    lines.push("", `Prize locked: **${prize.label}**`);
  }

  const embed = new EmbedBuilder()
    .setTitle(UGLY_FORTUNE_SPIN_TITLE)
    .setDescription(lines.join("\n"))
    .setColor(0xf1c40f);

  if (prize?.imageUrl && options.showImage !== false) {
    embed.setImage(prize.imageUrl);
  }

  return embed;
}

async function sendUglyFortuneCharmPrize(channel, winnerId, winnerName, prize) {
  const reward = await rewardCharmAmount({
    userId: winnerId,
    username: winnerName || `Player-${winnerId}`,
    amount: prize.charmAmount,
    source: "ugly-fortune",
    guildId: channel.guildId,
    channelId: channel.id,
    metadata: {
      mode: "ugly-fortune",
      prizeKey: prize.key,
      prizeLabel: prize.label,
    },
    logClient: channel.client,
    logReason: `${UGLY_FORTUNE_SPIN_TITLE} bonus`,
  });

  if (reward?.ok) {
    await logCharmReward(channel.client, {
      userId: winnerId,
      amount: prize.charmAmount,
      score: 0,
      source: "ugly-fortune",
      channelId: channel.id,
      reason: `${UGLY_FORTUNE_SPIN_TITLE} bonus (${prize.label})`,
    });
  }

  return reward;
}

async function sendUglyFortuneSpin(channel, winnerId, winnerName, options = {}) {
  if (!channel?.send || !winnerId) return null;

  const winnerMention = `<@${winnerId}>`;
  const selectedPrize = pickUglyFortunePrize();
  const spinMessage = await channel.send({
    embeds: [
      buildUglyFortuneSpinEmbed(winnerMention, null, {
        spinning: true,
        spinIndex: 0,
      }),
    ],
  });

  for (let i = 1; i <= UGLY_FORTUNE_SPIN_TICKS; i += 1) {
    await sleep(UGLY_FORTUNE_SPIN_DELAY_MS);
    try {
      await spinMessage.edit({
        embeds: [
          buildUglyFortuneSpinEmbed(winnerMention, null, {
            spinning: true,
            spinIndex: i,
          }),
        ],
      });
    } catch {}
  }

  try {
    await spinMessage.edit({
      embeds: [buildUglyFortuneSpinEmbed(winnerMention, selectedPrize)],
    });
  } catch {}

  const isCharmPrize = Number(selectedPrize.charmAmount) > 0;
  let fulfillmentLine = "The team will fulfill this prize.";

  if (options.testMode) {
    fulfillmentLine =
      "Test spin only - no payout or team fulfillment was triggered.";
  } else if (isCharmPrize) {
    const reward = await sendUglyFortuneCharmPrize(
      channel,
      winnerId,
      winnerName,
      selectedPrize
    );
    fulfillmentLine = reward?.ok
      ? `Receipt: **${selectedPrize.label}** sent through DRIP.`
      : "Automatic $CHARM payout failed; the team should review this bonus.";
  }

  await channel.send({
    content: `${winnerMention} gets **${selectedPrize.label}**!! Congratulations.\n${fulfillmentLine}`,
  });

  return selectedPrize;
}

async function sendUglyFortuneSpinIfEnabled(
  channel,
  winnerId,
  winnerName,
  settings
) {
  if (!isUglyFortuneBonusPrize(settings)) return null;
  return sendUglyFortuneSpin(channel, winnerId, winnerName, {
    testMode: Boolean(settings?.test_mode),
  });
}

function upsertSurvivalRunStatus(runKey, joinedIds, aliveIds, ended = false, metadata = {}) {
  if (!runKey) return;
  const existing = survivalRunStatuses.get(runKey) || {};
  survivalRunStatuses.set(runKey, {
    joined: new Set(joinedIds || []),
    alive: new Set(aliveIds || []),
    ended,
    eraKey: metadata.eraKey || existing.eraKey || null,
    updatedAt: Date.now(),
  });

  if (survivalRunStatuses.size > 10) {
    const oldest = [...survivalRunStatuses.entries()]
      .sort((a, b) => a[1].updatedAt - b[1].updatedAt)
      .slice(0, survivalRunStatuses.size - 10);
    for (const [key] of oldest) {
      survivalRunStatuses.delete(key);
    }
  }
}

function getSurvivalRunLifeStatus(runKey, userId) {
  const status = survivalRunStatuses.get(runKey);
  if (!status) {
    return { ok: false };
  }

  return {
    ok: true,
    joined: status.joined.has(userId),
    alive: status.alive.has(userId),
    ended: Boolean(status.ended),
  };
}

function getSurvivalRunPromptStatus(runKey) {
  const status = survivalRunStatuses.get(runKey);
  if (!status) {
    return { ok: false };
  }
  return {
    ok: true,
    eraKey: status.eraKey || null,
    ended: Boolean(status.ended),
  };
}

async function handleSurvivalImagePromptButton(interaction) {
  if (
    !interaction?.isButton?.() ||
    !interaction.customId.startsWith(SURVIVAL_IMAGE_PROMPT_CUSTOM_ID_PREFIX)
  ) {
    return false;
  }

  const payload = interaction.customId.slice(SURVIVAL_IMAGE_PROMPT_CUSTOM_ID_PREFIX.length);
  const lastColonIndex = payload.lastIndexOf(":");
  const runKey = lastColonIndex === -1 ? "" : payload.slice(0, lastColonIndex);
  const chapterNumber = Number(lastColonIndex === -1 ? "" : payload.slice(lastColonIndex + 1));
  const status = getSurvivalRunPromptStatus(runKey);

  if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
    await interaction.reply({
      content: "This image prompt is no longer available for that chapter.",
      flags: 64,
    });
    return true;
  }

  if (!status.ok || status.eraKey !== "ugly_city") {
    await interaction.reply({
      content: "This image prompt is no longer available for that chapter.",
      flags: 64,
    });
    return true;
  }

  const { district, prompt } = getUglyCityImagePromptForChapter(
    SURVIVAL_ERAS.ugly_city,
    chapterNumber
  );
  const intro = `Here is the example AI prompt for Chapter ${chapterNumber} — ${district}. Attach your Squig image/images with this prompt, then submit the finished art:`;
  const content = `${intro}\n\n\`\`\`text\n${prompt}\n\`\`\``;
  const components = [buildSurvivalImageSubmissionRow()];

  if (content.length <= SURVIVAL_IMAGE_PROMPT_MESSAGE_LIMIT) {
    await interaction.reply({ content, components, flags: 64 });
    return true;
  }

  const attachment = new AttachmentBuilder(Buffer.from(prompt, "utf8"), {
    name: `ugly-city-chapter-${chapterNumber}-image-prompt.txt`,
  });
  await interaction.reply({
    content: `${intro}\n\nThe prompt is attached as a text file because it is too long for a clean Discord message.`,
    files: [attachment],
    components,
    flags: 64,
  });
  return true;
}

function registerActiveSurvivalRun(run) {
  if (!run?.runKey || !run?.channelId) return;
  activeSurvivalRuns.set(run.channelId, run);
}

function clearActiveSurvivalRun(channelId) {
  if (!channelId) return;
  activeSurvivalRuns.delete(channelId);
}

function hasActiveSurvivalRun(channelId) {
  return Boolean(channelId && activeSurvivalRuns.has(channelId));
}

function trimSurvivalShareSessions() {
  if (survivalShareSessions.size <= MAX_SURVIVAL_SHARE_SESSIONS) return;
  const oldest = [...survivalShareSessions.entries()]
    .sort((a, b) => a[1].createdAt - b[1].createdAt)
    .slice(0, survivalShareSessions.size - MAX_SURVIVAL_SHARE_SESSIONS);
  for (const [key] of oldest) {
    survivalShareSessions.delete(key);
  }
}

function createSurvivalShareSession({
  gameId,
  placements = [],
  awardedPayouts = {},
  creatorRewardTotals = {},
  imageUrls = [],
  eraKey = "day_one",
} = {}) {
  const orderedPlayers = Array.from(new Set(placements || [])).filter(Boolean);
  if (!orderedPlayers.length) return null;

  const creatorEntries =
    creatorRewardTotals instanceof Map
      ? Array.from(creatorRewardTotals.entries())
      : Object.entries(creatorRewardTotals || {});

  const creatorRewardMap = new Map(
    creatorEntries.map(([userId, amount]) => [String(userId), Math.max(0, Number(amount) || 0)])
  );

  const results = new Map(
    orderedPlayers.map((userId, index) => {
      const result = {
        userId: String(userId),
        eraKey: normalizeEraKey(eraKey),
        placement: index + 1,
        payout: Math.max(0, Number(awardedPayouts?.[userId] || 0)),
        creatorReward: creatorRewardMap.get(String(userId)) || 0,
      };
      return [String(userId), result];
    })
  );

  const sessionId = gameId
    ? `game-${gameId}`
    : `share-${Date.now()}-${cryptoRandomInt(1_000_000)}`;

  survivalShareSessions.set(sessionId, {
    sessionId,
    gameId: gameId || null,
    createdAt: Date.now(),
    eraKey: normalizeEraKey(eraKey),
    imageUrls: Array.from(new Set((imageUrls || []).filter(Boolean))).slice(0, 8),
    results,
  });
  trimSurvivalShareSessions();
  return sessionId;
}

function getSurvivalShareData(sessionId, userId) {
  const session = survivalShareSessions.get(sessionId);
  if (!session || !userId) return null;
  const result = session.results.get(String(userId));
  if (!result) return null;

  return {
    sessionId: session.sessionId,
    gameId: session.gameId,
    eraKey: session.eraKey,
    imageUrls: session.imageUrls,
    result: {
      ...result,
      shareText: buildSurvivalShareText(result),
    },
  };
}

function formatReviveLore(template, mention) {
  return String(template || "").replace(/{victim}/g, mention);
}

function formatPlayerLore(template, mention) {
  return String(template || "").replace(/{player}/g, mention);
}

function getReviveAttemptCount(run, userId) {
  if (!run?.reviveAttemptsByMilestone || !userId) return 0;
  return run.reviveAttemptsByMilestone.get(userId) || 0;
}

function recordReviveAttempt(run, userId) {
  if (!run?.reviveAttemptsByMilestone || !userId) return 0;
  const nextCount = getReviveAttemptCount(run, userId) + 1;
  run.reviveAttemptsByMilestone.set(userId, nextCount);
  return nextCount;
}

async function handlePublicReviveCommand(message) {
  const channelId = message?.channelId || message?.channel?.id;
  if (!channelId) return false;

  const run = activeSurvivalRuns.get(channelId);
  if (!run || run.ended) return false;

  if (run.eraKey === "naughty_list") {
    await message.channel.send("Squig Santa’s verdict is final. !revive is off for this era.");
    return true;
  }

  // These eras only allow storyline revives; keep their automatic revive rules intact.
  if (run.eraKey === "squigwreck" || run.eraKey === "ugly_city") {
    await message.channel.send("Manual !revive is disabled for this era.");
    return true;
  }

  const userId = message.author.id;
  const mention = `<@${userId}>`;
  const isUglyCity = run.eraKey === "ugly_city";

  if (!run.revivesEnabled) {
    await message.channel.send(
      isUglyCity
        ? `${mention} tried to file a return request, but revives are turned **off** for this game. The Permit Office stamped it sideways.`
        : `${mention} tried to file a resurrection request, but revives are turned **off** for this game. The afterlife put your ticket straight into the shredder. You are still dead.`
    );
    return true;
  }

  if ((run.aliveIds?.length || 0) <= 3) {
    await message.channel.send(
      isUglyCity
        ? `${mention} revive is locked once Ugly City is down to the final **3**. The crew list is already being laminated.`
        : `${mention} revive is locked once Squig Survival is down to the final **3**. The grave stays closed. You are still dead.`
    );
    return true;
  }

  const reviveAttempts = getReviveAttemptCount(run, userId);

  if (reviveAttempts >= 2) {
    await message.channel.send(
      isUglyCity
        ? `${mention} you've used both revive attempts for chapter **${run.currentMilestone || 1}**. The Building Inspector says your clipboard privileges are suspended.`
        : `${mention} you've used both revive attempts for milestone **${run.currentMilestone || 1}**. The resurrection department is closed for lunch, emotionally unavailable, and ignoring your paperwork. You are still dead.`
    );
    return true;
  }

  recordReviveAttempt(run, userId);

  if (!run.joined.has(userId)) {
    await message.channel.send(
      `${mention} you were not in this Squig Survival game. Mid-game entry costs **100 BTC** 😂`
    );
    return true;
  }

  if (run.aliveSet.has(userId)) {
    const taunts = getSurvivalAliveTauntLore();
    const line = formatPlayerLore(pick(taunts), mention);
    await message.channel.send(line);
    return true;
  }

  const revived = chance(0.08);
  if (revived) {
    for (let i = run.eliminatedIds.length - 1; i >= 0; i -= 1) {
      if (run.eliminatedIds[i] === userId) {
        run.eliminatedIds.splice(i, 1);
      }
    }
    for (let i = run.aliveIds.length - 1; i >= 0; i -= 1) {
      if (run.aliveIds[i] === userId) {
        run.aliveIds.splice(i, 1);
      }
    }
    run.aliveIds.push(userId);
    run.aliveSet = new Set(run.aliveIds);
    run.purgeBounties?.recordRevival(userId);
    upsertSurvivalRunStatus(run.runKey, run.joinedIds, run.aliveIds, false, {
      eraKey: run.eraKey,
    });

    const eraDefinition = getSurvivalEraDefinition(run.eraKey);
    const defaultEraDefinition = getSurvivalEraDefinition("day_one");
    const resurrections = eraDefinition.stories?.resurrections?.length
      ? eraDefinition.stories.resurrections
      : defaultEraDefinition.stories?.resurrections || [];
    const text = isUglyCity
      ? pick([
          `${mention} returned to the crew through an unlocked service door and immediately pretended they had been helping the whole time.`,
          `${mention} found the right permit desk, got stamped Approved-ish, and wandered back onto the crew list.`,
          `${mention} escaped the Department of Bad Decisions with a fake badge and was Returned To The Crew.`,
        ])
      : formatReviveLore(
          (run.pickStory || pick)(resurrections.length ? resurrections : ["{victim} stumbles back into existence."]),
          mention
        );
    const imageUrl = takeRunImage(
      run,
      "reviveSuccessImagePool",
      "reviveSuccessImageBag"
    );
    const payload = imageUrl
      ? {
          content: isUglyCity
            ? `❤️ **Returned To The Crew!** ${text}`
            : `🌟 **RESURRECTION!** ${text}`,
          embeds: [new EmbedBuilder().setColor(0x2ecc71).setImage(imageUrl)],
        }
      : {
          content: isUglyCity
            ? `❤️ **Returned To The Crew!** ${text}`
            : `🌟 **RESURRECTION!** ${text}`,
        };
    await message.channel.send(payload);
    await awardSurvivalImageUse(message.channel, run, imageUrl);
    return true;
  }

  const failLore = getSurvivalReviveFailLore(run.eraKey);
  const failure = (run.pickStory || pick)(failLore);
  const failText = isUglyCity
    ? `${formatPlayerLore(failure, mention)}\n${mention} is still Missing from the crew list.`
    : `${formatPlayerLore(failure, mention)}\n💀 ${mention} is still dead.`;
  const imageUrl = takeRunImage(
    run,
    "reviveFailedImagePool",
    "reviveFailedImageBag"
  );
  const payload = imageUrl
    ? {
        content: failText,
        embeds: [new EmbedBuilder().setColor(0x95a5a6).setImage(imageUrl)],
      }
    : {
        content: failText,
      };
  await message.channel.send(payload);
  await awardSurvivalImageUse(message.channel, run, imageUrl);
  return true;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function buildDisplayNameMap(client, guildId, userIds) {
  const map = new Map();
  const unique = Array.from(new Set(userIds || [])).filter(Boolean);
  if (!unique.length) return map;

  let guild = null;
  if (guildId) {
    try {
      guild = await client.guilds.fetch(guildId);
    } catch {
      guild = null;
    }
  }

  if (guild) {
    for (let offset = 0; offset < unique.length; offset += 100) {
      const ids = unique.slice(offset, offset + 100);
      try {
        const members = await guild.members.fetch({ user: ids });
        for (const [id, member] of members) {
          const name =
            member.nickname ||
            member.user.displayName ||
            member.user.globalName ||
            member.user.username ||
            `User-${id}`;
          map.set(id, name);
        }
      } catch {
        for (const id of ids) {
          if (map.has(id)) continue;
          try {
            const member = await guild.members.fetch(id);
            const name =
              member.nickname ||
              member.user.displayName ||
              member.user.globalName ||
              member.user.username ||
              `User-${id}`;
            map.set(id, name);
          } catch {}
        }
      }
    }
  }

  for (const id of unique) {
    if (map.has(id)) continue;
    try {
      const user = await client.users.fetch(id);
      const name =
        user.displayName || user.globalName || user.username || `User-${id}`;
      map.set(id, name);
    } catch {
      map.set(id, `User-${id}`);
    }
  }

  return map;
}

function parseEraKeys(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const keys = raw
    .split(",")
    .map((part) => normalizeSurvivalImageTag(part) || part.trim())
    .filter(Boolean);
  return keys.length ? Array.from(new Set(keys)) : null;
}

function normalizeMilestoneKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function getChapterImageRowsForUglyCity(rows, chapterNumber, chapter) {
  const expectedNumber = Number(chapterNumber);
  const expectedKey = normalizeMilestoneKey(chapter?.key || chapter?.district);
  const expectedDistrict = normalizeMilestoneKey(chapter?.district);
  const numberMatches = [];
  const keyMatches = [];
  const districtMatches = [];

  for (const row of rows || []) {
    if (!row?.image_url) continue;

    const rowNumber = Number(row.milestone_number);
    if (Number.isInteger(expectedNumber) && rowNumber === expectedNumber) {
      numberMatches.push(row);
      continue;
    }

    const rowKey = normalizeMilestoneKey(row.milestone_key);
    if (expectedKey && rowKey === expectedKey) {
      keyMatches.push(row);
      continue;
    }

    const rowDistrict = normalizeMilestoneKey(row.milestone_district || row.milestone_label);
    if (expectedDistrict && rowDistrict === expectedDistrict) {
      districtMatches.push(row);
    }
  }

  if (numberMatches.length) return numberMatches;
  if (keyMatches.length) return keyMatches;
  if (districtMatches.length) return districtMatches;
  return [];
}

function normalizeSurvivalImageTag(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const normalized = raw.trim();
  const lowered = normalized.toLowerCase();

  if (
    lowered === REVIVE_SUCCESS_IMAGE_TAG ||
    lowered === "!revive success" ||
    lowered === "revive success"
  ) {
    return REVIVE_SUCCESS_IMAGE_TAG;
  }
  if (
    lowered === REVIVE_FAILED_IMAGE_TAG ||
    lowered === "!revive failed" ||
    lowered === "revive failed"
  ) {
    return REVIVE_FAILED_IMAGE_TAG;
  }

  const directKey = Object.keys(SURVIVAL_ERAS).find(
    (key) => key.toLowerCase() === lowered
  );
  if (directKey) return directKey;

  return (
    Object.entries(SURVIVAL_ERAS).find(
      ([, era]) => era?.label?.toLowerCase() === lowered
    )?.[0] || null
  );
}

function takeRunImage(run, poolKey, bagKey) {
  if (!run) return null;
  const pool = Array.isArray(run[poolKey]) ? run[poolKey] : [];
  if (!pool.length) return null;
  if (!Array.isArray(run[bagKey]) || !run[bagKey].length) {
    run[bagKey] = shuffle(pool);
  }
  return run[bagKey].shift() || null;
}

async function awardSurvivalImageUse(channel, run, imageUrl) {
  if (!channel || !run || !imageUrl) return null;

  if (!Array.isArray(run.usedImageUrls)) {
    run.usedImageUrls = [];
  }
  run.usedImageUrls.push(imageUrl);

  // Test games still select artwork but never issue real creator credits.
  if (run.testMode) return null;

  const artReward =
    run.dbRewardMap?.get(imageUrl) || SURVIVAL_ART_REWARDS[imageUrl] || null;
  if (!artReward?.userId) return null;

  if (!(run.creatorRewardTotals instanceof Map)) {
    run.creatorRewardTotals = new Map();
  }

  // Keep the existing per-image-use database recording and end-of-game tally.
  if (run.gameId) {
    await survivalStore.addImageUse(run.gameId, artReward.userId, imageUrl);
  }

  try {
    run.creatorRewardTotals.set(
      artReward.userId,
      (run.creatorRewardTotals.get(artReward.userId) || 0) + artReward.amount
    );
    // The caller adds this credit to the SAME milestone embed as the artwork.
    // No standalone Art drop post or button is left behind in the channel.
    return { userId: artReward.userId, amount: artReward.amount };
  } catch (err) {
    console.error(
      "[GAUNTLET:DRIP] Survival art tally failed:",
      err?.message || err
    );
    return null;
  }
}

const SURVIVAL_ART_PAYOUT = 100;
const SURVIVAL_ART_REWARDS = {
  "https://i.imgur.com/Tlf4elV.jpeg": {
    userId: "836389642885398530",
    amount: SURVIVAL_ART_PAYOUT,
    reason: "Squig Survival art bonus (image used) — thanks for your creativity!",
  },
  "https://i.imgur.com/K1BMD1e.jpeg": {
    userId: "836389642885398530",
    amount: SURVIVAL_ART_PAYOUT,
    reason: "Squig Survival art bonus (image used) — thanks for your creativity!",
  },
  "https://i.imgur.com/eDAkAOV.png": {
    userId: "833502268137144330",
    amount: SURVIVAL_ART_PAYOUT,
    reason: "Squig Survival art bonus (image used) — thanks for your creativity!",
  },
};

const PODIUM_RINGS = [
  { color: "#d4af37", label: "1st" }, // gold
  { color: "#c0c0c0", label: "2nd" }, // silver
  { color: "#cd7f32", label: "3rd" }, // bronze
];

async function buildPodiumImage(client, placements, guildId) {
  try {
    const topThree = [];
    for (const id of placements || []) {
      if (!topThree.includes(id)) topThree.push(id);
      if (topThree.length >= 3) break;
    }
    if (!topThree.length) return null;

    const width = 900;
    const height = 520;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // Background image
    try {
      const bgImg = await loadImage("https://i.imgur.com/xjpLTnF.jpeg");
      ctx.drawImage(bgImg, 0, 0, width, height);
    } catch {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, "#1b1f2a");
      bg.addColorStop(1, "#0f1117");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle darken for contrast
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, 0, width, height);

    // Draw avatars
    const avatarSize = 144;
    const podiumY = height - 120;
    const blockW = 200;
    const blockGap = 30;
    const centerX = width / 2;
    const raiseBy = avatarSize / 2;
    const avatarCenters = [
      { x: centerX, y: podiumY - 180 - 20 - raiseBy },
      { x: centerX - blockW - blockGap, y: podiumY - 130 - 10 - raiseBy },
      { x: centerX + blockW + blockGap, y: podiumY - 110 - 10 - raiseBy },
    ];

    let guild = null;
    if (guildId) {
      try {
        guild = await client.guilds.fetch(guildId);
      } catch {
        guild = null;
      }
    }

    for (let i = 0; i < 3; i++) {
      const userId = topThree[i];
      if (!userId) continue;
      let avatarUrl;
      try {
        if (guild) {
          const member = await guild.members.fetch(userId);
          avatarUrl = member.displayAvatarURL({ extension: "png", size: 256 });
        } else {
          const user = await client.users.fetch(userId);
          avatarUrl = user.displayAvatarURL({ extension: "png", size: 256 });
        }
      } catch {
        try {
          const user = await client.users.fetch(userId);
          avatarUrl = user.displayAvatarURL({ extension: "png", size: 256 });
        } catch {
          avatarUrl = null;
        }
      }

      const center = avatarCenters[i];
      const radius = avatarSize / 2;
      const ring = PODIUM_RINGS[i];

      if (avatarUrl) {
        const img = await loadImage(avatarUrl);
        ctx.save();
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, center.x - radius, center.y - radius, avatarSize, avatarSize);
        ctx.restore();
      } else {
        ctx.fillStyle = "#2b3242";
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ring
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Rank label
      ctx.fillStyle = ring.color;
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ring.label, center.x, center.y + radius + 28);
    }

    return canvas.toBuffer("image/png");
  } catch (err) {
    console.error("[GAUNTLET] Podium image failed:", err?.message || err);
    return null;
  }
}

function format(template, victimId, killerId, nameOf) {
  // Victim is always eliminated -> crossed out.
  const victimName = `~~${nameOf(victimId)}~~`;
  const killerName = killerId ? nameOf(killerId) : "another Squig";

  return template
    .replace(/{victim}/g, victimName)
    .replace(/{killer}/g, killerName);
}

async function setStandardSurvivalRoundImage(channel, run, embed, imageUrl) {
  if (!imageUrl) return;
  embed.setImage(imageUrl);
  addSurvivalArtCredit(embed, await awardSurvivalImageUse(channel, run, imageUrl));
}

function purgeWinnerEmbed(era, winner, solo) {
  return new EmbedBuilder()
    .setTitle("🚨 The Ugly Purge • All Clear")
    .setDescription(solo
      ? `Only **${winner}** showed up. Spent the entire Purge stealing lawn furniture in peace.`
      : `**${winner}** is the last ugly fkr standing.\n\nThe laws are back in effect. Whatever you’re about to do with that shopping cart, don’t.`)
    .setColor(era.color);
}

function isChapterStoryEra(eraDefinition) {
  return eraDefinition?.mode === "chapter_story";
}

function getChapterStoryRemovalCount(aliveCount, eraDefinition) {
  const requested = Number(eraDefinition?.eliminationsPerMilestone || 2);
  if (aliveCount <= 1) return 0;
  if (aliveCount === 2) return 1;
  return Math.min(Math.max(1, requested), aliveCount - 1);
}

function shouldAutoReviveChapterStory({
  chapterNumber,
  aliveCount,
  removedCount,
  revivesEnabled,
  eraDefinition,
}) {
  if (!revivesEnabled) return false;
  if (removedCount <= 0) return false;
  if (aliveCount <= 6) return false;
  if (chapterNumber < 7) return false;

  const min = Number(eraDefinition?.revivalEveryMin || 5);
  const max = Number(eraDefinition?.revivalEveryMax || 10);
  const interval = Math.max(min, Math.min(max, 7));

  return chapterNumber % interval === 0;
}

function replaceUglyCityPlaceholders(template, values) {
  return String(template || "")
    .replace(/{removed1}/g, values.removed1 || "a confused permit")
    .replace(/{removed2}/g, values.removed2 || "the remaining paperwork")
    .replace(/{revived}/g, values.revived || "the returned crew member");
}

function updateActiveSurvivalRunState(channelId, runKey, joinedIds, alive, eliminated, ended = false) {
  const activeRun = activeSurvivalRuns.get(channelId);
  upsertSurvivalRunStatus(runKey, joinedIds, alive, ended, {
    eraKey: activeRun?.eraKey,
  });
  if (activeRun) {
    activeRun.aliveIds = alive;
    activeRun.aliveSet = new Set(alive);
    activeRun.eliminatedIds = eliminated;
    activeRun.ended = ended;
  }
}

/**
 * Run the Squig Survival story.
 * @param {import('discord.js').TextChannel} channel
 * @param {string[]} playerIds - Array of user IDs
 * @param {object} settings
 */
async function runSurvival(channel, playerIds, settings = {}) {
  if (!playerIds || playerIds.length === 0) return;

  const normalizedSettings = {
    era_key: normalizeEraKey(settings?.era_key || "day_one"),
    era: settings?.era || null,
    pool_increment: Math.max(1, Number(settings?.pool_increment || 50) || 50),
    creator_chaos: Boolean(settings?.creator_chaos),
    bonus_active: Boolean(settings?.bonus_active),
    revives_enabled:
      settings?.revives_enabled === null || settings?.revives_enabled === undefined
        ? true
        : Boolean(settings?.revives_enabled),
    bonus_required_players: Math.max(
      1,
      Number(settings?.bonus_required_players || 0) || 1
    ),
    bonus_multiplier: Math.max(
      1,
      Number(settings?.bonus_multiplier || 1) || 1
    ),
    bonus_prize: normalizeBonusPrizeValue(settings?.bonus_prize),
    test_mode: Boolean(settings?.test_mode),
    test_player_names:
      settings?.test_player_names && typeof settings.test_player_names === "object"
        ? settings.test_player_names
        : null,
    squig_trait_snapshot:
      settings?.squig_trait_snapshot && typeof settings.squig_trait_snapshot === "object"
        ? settings.squig_trait_snapshot
        : null,
  };
  const defaultEraDefinition = getSurvivalEraDefinition("day_one");
  const eraDefinition = getSurvivalEraDefinition(normalizedSettings.era_key);
  const eraLabel = normalizedSettings.era || eraDefinition.label;
  const isNaughtyList = eraDefinition.key === "naughty_list";
  const isPurge = eraDefinition.key === "ugly_purge";
  const purgeBounties = isPurge ? createPurgeBounties(normalizedSettings.pool_increment) : null;
  const pickStory = eraDefinition.createStoryPicker?.(shuffle) || pick;
  let naughtyListQueue = Promise.resolve();
  const naughtyListRewards = { paid: new Map(), total: 0, unconfirmed: 0 };
  const creatorChaosActive = Boolean(normalizedSettings.creator_chaos);
  const useEraLockedImagesOnly = Boolean(eraDefinition.useEraLockedImagesOnly);

  let dbImageRows = [];
  try {
    dbImageRows = await imageStore.getSurvivalImages();
  } catch (err) {
    console.error(
      "[GAUNTLET:IMGDB] Failed to load survival images:",
      err?.message || err
    );
  }

  const eligibleDbImageRows = dbImageRows.filter((row) => {
    if (!row?.image_url) return false;
    const eraKeys = parseEraKeys(row.era_keys);
    if (!eraKeys?.length) return !useEraLockedImagesOnly;
    if (eraKeys.some((key) => SPECIAL_SURVIVAL_IMAGE_TAGS.has(key))) return false;
    return eraKeys.includes(normalizedSettings.era_key) ||
      (normalizedSettings.era_key === "squigwreck" && eraKeys.includes("death_race"));
  });
  const reviveSuccessImageRows = dbImageRows.filter((row) =>
    parseEraKeys(row?.era_keys)?.includes(REVIVE_SUCCESS_IMAGE_TAG)
  );
  const reviveFailedImageRows = dbImageRows.filter((row) =>
    parseEraKeys(row?.era_keys)?.includes(REVIVE_FAILED_IMAGE_TAG)
  );

  const dbImageUrls = eligibleDbImageRows.map((r) => r.image_url).filter(Boolean);
  const fallbackStageImages = useEraLockedImagesOnly
    ? []
    : Array.from(new Set(SHARED_FALLBACK_STAGE_IMAGES));
  const mergedStageImages = [...new Set([
    ...fallbackStageImages,
    ...(isNaughtyList ? ROUND_ART : []),
    ...dbImageUrls,
  ])];
  const reviveSuccessImages = reviveSuccessImageRows
    .map((r) => r.image_url)
    .filter(Boolean);
  const reviveFailedImages = reviveFailedImageRows
    .map((r) => r.image_url)
    .filter(Boolean);
  const dbRewardMap = new Map(
    dbImageRows
      .filter((r) => r.image_url && r.user_id)
      .map((r) => [
        r.image_url,
        {
          userId: r.user_id,
          amount:
            Number.isFinite(Number(r.reward_points)) && Number(r.reward_points) > 0
              ? Number(r.reward_points)
              : SURVIVAL_ART_PAYOUT,
          reason: "Squig Survival art bonus (image used) — thanks for your creativity!",
        },
      ])
  );
  const creatorRewardTotals = new Map();
  const usedImageUrls = [];

  const uniquePlayers = Array.from(new Set(playerIds));
  const gameId = normalizedSettings.test_mode
    ? null
    : await survivalStore.createGame(new Date());
  const runKey = gameId
    ? `game-${gameId}`
    : `run-${Date.now()}-${cryptoRandomInt(1_000_000)}`;
  if (gameId) {
    await Promise.all(
      uniquePlayers.map((id) => survivalStore.recordJoin(gameId, id, new Date()))
    );
  }
  const nameMap = normalizedSettings.test_mode
    ? new Map(Object.entries(normalizedSettings.test_player_names || {}))
    : await buildDisplayNameMap(channel.client, channel.guildId, uniquePlayers);
  const nameOf = (id) => nameMap.get(id) || `User-${id}`;
  const storyNameOf = (id) => storyPlayer(id, nameOf(id), normalizedSettings.test_mode);

  let alive = [...uniquePlayers];
  const eliminated = [];
  // These are in-memory presentation choices only, not a gameplay setting.
  const squigwreckPresentation = normalizedSettings.era_key === "squigwreck"
    ? createSquigwreckPresentationState()
    : null;
  upsertSurvivalRunStatus(runKey, uniquePlayers, alive, false, {
    eraKey: normalizedSettings.era_key,
  });
  const activeRunState = {
    pickStory,
    purgeBounties,
    runKey,
    channelId: channel.id,
    gameId,
    eraKey: normalizedSettings.era_key,
    revivesEnabled: !isNaughtyList && normalizedSettings.revives_enabled,
    joinedIds: uniquePlayers,
    joined: new Set(uniquePlayers),
    aliveIds: alive,
    aliveSet: new Set(alive),
    eliminatedIds: eliminated,
    currentMilestone: 1,
    reviveAttemptsByMilestone: new Map(),
    ended: false,
    creatorRewardTotals,
    usedImageUrls,
    dbRewardMap,
    squigTraitSnapshot: normalizedSettings.squig_trait_snapshot,
    testMode: normalizedSettings.test_mode,
    stageImagePool: mergedStageImages,
    stageImageBag: shuffle(mergedStageImages),
    reviveSuccessImagePool: reviveSuccessImages,
    reviveSuccessImageBag: shuffle(reviveSuccessImages),
    reviveFailedImagePool: reviveFailedImages,
    reviveFailedImageBag: shuffle(reviveFailedImages),
  };
  registerActiveSurvivalRun(activeRunState);

  const eraStories = eraDefinition.stories || {};
  const defaultStories = defaultEraDefinition.stories || {};
  const hidingSpots = eraStories.hidingSpots?.length
    ? eraStories.hidingSpots
    : defaultStories.hidingSpots || [];
  const clumsiness = eraStories.clumsiness?.length
    ? eraStories.clumsiness
    : defaultStories.clumsiness || [];
  const sabotage = eraStories.sabotage?.length
    ? eraStories.sabotage
    : defaultStories.sabotage || [];
  const resurrections = eraStories.resurrections?.length
    ? eraStories.resurrections
    : defaultStories.resurrections || [];
  const loreLines = eraDefinition.loreLines?.length
    ? eraDefinition.loreLines
    : defaultEraDefinition.loreLines || [];
  const milestoneStages = eraDefinition.milestoneStages?.length
    ? eraDefinition.milestoneStages
    : defaultEraDefinition.milestoneStages || [];

  // One player = instant win embed
  if (alive.length === 1 && !isNaughtyList && !(isPurge && normalizedSettings.test_mode)) {
    const payouts = calculateSurvivalPayouts(
      uniquePlayers,
      [alive[0]],
      normalizedSettings
    );
    const awardedPayouts = await sendSurvivalPayouts(
      channel,
      payouts,
      [alive[0]],
      uniquePlayers.length,
      normalizedSettings
    );
    const shareSessionId = createSurvivalShareSession({
      gameId,
      placements: [alive[0]],
      awardedPayouts,
      creatorRewardTotals,
      imageUrls: usedImageUrls,
      eraKey: normalizedSettings.era_key,
    });
    await sendSurvivalCreatorPayouts(
      channel,
      creatorRewardTotals
    );
    await sendSurvivalRewardsSummary(
      channel,
      [alive[0]],
      awardedPayouts,
      creatorRewardTotals,
      shareSessionId
    );
    await sendUglyFortuneSpinIfEnabled(
      channel,
      alive[0],
      nameOf(alive[0]),
      normalizedSettings
    );
    clearActiveSurvivalRun(channel.id);
    if (isPurge) {
      await sendPurgePanel(channel, "winner", purgeWinnerEmbed(eraDefinition, storyNameOf(alive[0]), true));
      return;
    }
    await channel.send({
      embeds: [
        normalizedSettings.era_key === "squigwreck"
          ? new EmbedBuilder()
              .setTitle("Squigwreck Champion")
              .setDescription(squigwreckChampionDescription({
                story: SQUIGWRECK_VICTORY,
                formatName: renderedStoryPlayer,
                winnerName: storyNameOf(alive[0]),
                racersEntered: uniquePlayers.length,
                roundsCompleted: squigwreckPresentation.roundsCompleted,
              }))
              .setColor(0x9651ef)
              .setImage(eraDefinition.victory.imageUrl)
          : isChapterStoryEra(eraDefinition)
          ? new EmbedBuilder()
              .setTitle("Founder of Ugly City")
              .setDescription(
                `Ugly City may only have three buildings, one road, and a suspicious smell coming from the Storage Yard, but somehow **${storyNameOf(alive[0])}** survived long enough to claim the title of Founder.`
              )
              .setColor(0x9b59b6)
              .setImage(UGLY_CITY_FOUNDER_IMAGE_URL)
              .setFooter({ text: "Ugly City is complete. Unfortunately." })
          : new EmbedBuilder()
              .setTitle("Squig Survival - Default Victory")
              .setDescription(
                `${storyNameOf(alive[0])} is the only Squig who dared the portal.\nThey survive by technicality... the portal is unimpressed.`
              )
              .setColor(0x2ecc71),
      ],
    });
    return;
  }

  if (normalizedSettings.era_key === "squigwreck") {
    // The normal lobby supplies the actual player count. The 60 scripts are a
    // reusable story library, never a required lobby size or fixed race length.
    let lap = 1;
    const narrativeState = createRaceNarrativeState();

    async function announceFinalShowdown(milestoneNumber) {
      const showdown = SQUIGWRECK_MILESTONES[59];
      await channel.send({
        embeds: [new EmbedBuilder()
          .setTitle(`Squigwreck — Milestone ${milestoneNumber}: Final Showdown`)
          .setDescription(`${showdown.story}\n\n**Two racers. One final lap. One survivor.**`)
          .setColor(0x9651ef)
          .setFooter({ text: "2 Squigs Remain" })],
      });
    }

    if (alive.length === 2) {
      await announceFinalShowdown(lap);
      await sleep(MILESTONE_PAUSE_MS);
    }

    while (alive.length > 1) {
      const activeRun = activeSurvivalRuns.get(channel.id);
      if (activeRun) {
        activeRun.currentMilestone = lap;
        activeRun.reviveAttemptsByMilestone = new Map();
      }

      const duelLap = alive.length === 2;
      const reviveThisLap = !duelLap && shouldAutoReviveChapterStory({
        chapterNumber: lap,
        aliveCount: alive.length,
        removedCount: eliminated.length,
        revivesEnabled: normalizedSettings.revives_enabled,
        eraDefinition,
      });
      const revivedId = reviveThisLap && eliminated.length
        ? eliminated.splice(cryptoRandomInt(eliminated.length), 1)[0]
        : null;
      if (revivedId) alive.push(revivedId);

      const removedIds = [];
      const removeCount = Math.min(duelLap ? 1 : 2, alive.length - 1);
      for (let i = 0; i < removeCount; i++) {
        const candidates = revivedId && alive.length > 2
          ? alive.filter((id) => id !== revivedId)
          : alive;
        const victim = candidates[cryptoRandomInt(candidates.length)];
        if (!victim) continue;
        const index = alive.indexOf(victim);
        if (index === -1) continue;
        alive.splice(index, 1);
        removedIds.push(victim);
        eliminated.push(victim);
        if (gameId) await survivalStore.addDeath(gameId, victim, 1);
      }

      // Describe actual victims and survivors after revives and eliminations.
      // Three racers can finish with two deaths; never invent a final opponent.
      const stage = SQUIGWRECK_MILESTONES[(lap - 1) % 59];
      const { story, finalLap } = buildRaceRoundNarrative({
        removedIds, aliveIds: alive, nameOf: storyNameOf, formatName: renderedStoryPlayer, stage, state: narrativeState,
      });
      const body = [story];
      if (revivedId) body.push("", `❤️ Back in the race: **${storyNameOf(revivedId)}**`);

      // Flavor ONLY: selected from Squigs still alive after the eliminations.
      // One interruption at most, and never during the Final Lap.
      if (!finalLap) {
        const broadcast = chooseSquigwreckBroadcast({
          aliveIds: alive,
          nameOf: storyNameOf,
          formatName: renderedStoryPlayer,
          state: squigwreckPresentation,
        });
        if (broadcast) body.push("", broadcast.text);
      }
      body.push("", `**${alive.length} Squig${alive.length === 1 ? "" : "s"} Remain**`);

      const embed = new EmbedBuilder()
        .setTitle(finalLap ? "SQUIGWRECK — FINAL LAP" : `Squigwreck — Milestone ${lap}: ${stage.title}`)
        .setDescription(body.join("\n"))
        .setColor(0x9651ef)
        .setFooter({ text: `Squigwreck - ${alive.length} Remaining` });

      const stageImageUrl = activeRunState.stageImagePool.length
        ? takeRunImage(activeRunState, "stageImagePool", "stageImageBag")
        : null;
      if (stageImageUrl) {
        embed.setImage(stageImageUrl);
        addSurvivalArtCredit(embed, await awardSurvivalImageUse(channel, activeRunState, stageImageUrl));
      }

      const statusRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`survive:alive-check:${runKey}`)
          .setLabel("Am I still alive?")
          .setStyle(ButtonStyle.Secondary)
      );
      if (finalLap) {
        // Keep the Final Lap in Discord alongside the victory and standings.
        await channel.send({ embeds: [embed], components: [statusRow] });
      } else {
        await sendSurvivalMilestone(
          channel, { embeds: [embed], components: [statusRow] },
          activeRunState, eraDefinition
        );
      }

      squigwreckPresentation.roundsCompleted += 1;
      updateActiveSurvivalRunState(channel.id, runKey, uniquePlayers, alive, eliminated);
      if (!finalLap && alive.length === 2) {
        await sleep(MILESTONE_PAUSE_MS);
        await announceFinalShowdown(lap + 1);
      }
      lap += 1;
      if (alive.length > 1) await sleep(MILESTONE_PAUSE_MS);
    }
  } else if (isChapterStoryEra(eraDefinition)) {
    let chapterNumber = 1;

    while (alive.length > 1) {
      const activeRunAtStart = activeSurvivalRuns.get(channel.id);
      if (activeRunAtStart) {
        activeRunAtStart.currentMilestone = chapterNumber;
        activeRunAtStart.reviveAttemptsByMilestone = new Map();
      }

      const removalCount = getChapterStoryRemovalCount(alive.length, eraDefinition);
      const shouldRevive = shouldAutoReviveChapterStory({
        chapterNumber,
        aliveCount: alive.length,
        removedCount: eliminated.length,
        revivesEnabled: normalizedSettings.revives_enabled,
        eraDefinition,
      });
      const revivedId = shouldRevive
        ? eliminated.splice(cryptoRandomInt(eliminated.length), 1)[0]
        : null;
      if (revivedId) {
        alive.push(revivedId);
      }

      const removedThisChapter = [];
      for (let i = 0; i < removalCount && alive.length > 1; i += 1) {
        const removalPool =
          revivedId && alive.length > 2
            ? alive.filter((id) => id !== revivedId)
            : alive;
        const victimId = removalPool[cryptoRandomInt(removalPool.length)];
        const victimIndex = alive.indexOf(victimId);
        if (victimIndex === -1) continue;
        alive.splice(victimIndex, 1);
        if (!victimId) continue;
        removedThisChapter.push(victimId);
        eliminated.push(victimId);
        if (gameId) {
          await survivalStore.addDeath(gameId, victimId, 1);
        }
      }

      const chapter = getUglyCityChapter(eraDefinition, chapterNumber) || {};
      const removedNames = removedThisChapter.map((id) => storyNameOf(id));
      let storyTemplate = chapter.story;
      if (revivedId && chapter.revivalStory) {
        storyTemplate = chapter.revivalStory;
      } else if (removedThisChapter.length === 1 && chapter.singleRemovalStory) {
        storyTemplate = chapter.singleRemovalStory;
      }
      const story = replaceUglyCityPlaceholders(storyTemplate, {
        removed1: removedNames[0],
        removed2: removedNames[1],
        revived: revivedId ? storyNameOf(revivedId) : null,
      });
      const district = chapter.district || `Ugly City Chapter ${chapterNumber}`;
      const next = chapter.next || "The city council has already approved another terrible idea.";
      const descriptionParts = [story];

      if (revivedId) {
        descriptionParts.push("", "❤️ **Revived:**", `* ${storyNameOf(revivedId)}`);
      }

      descriptionParts.push("", "**Removed From The Crew:**");
      for (const removedId of removedThisChapter) {
        descriptionParts.push(`* ${storyNameOf(removedId)}`);
      }
      descriptionParts.push("", "**Next:**", next);

      const embed = new EmbedBuilder()
        .setTitle(`Chapter ${chapterNumber} — ${district}`)
        .setDescription(descriptionParts.join("\n"))
        .setColor(eraDefinition.start?.color || 0x9b59b6)
        .setFooter({
          text: `${eraLabel} - ${alive.length} Squig${alive.length === 1 ? "" : "s"} Remain`,
        });

      let imageUrl = null;
      if (normalizedSettings.era_key === "ugly_city") {
        const isCuratedUglyCityChapter =
          chapterNumber <= (eraDefinition.chapterMilestones?.length || 0);
        const chapterImageRows = isCuratedUglyCityChapter
          ? getChapterImageRowsForUglyCity(eligibleDbImageRows, chapterNumber, chapter)
          : [];
        const pickedRow = chapterImageRows.length
          ? chapterImageRows[cryptoRandomInt(chapterImageRows.length)]
          : null;
        imageUrl = pickedRow?.image_url || null;
        console.log("[SURVIVAL:UGLY_CITY_IMAGE]", {
          chapterNumber,
          chapterKey: chapter?.key || null,
          district: chapter?.district || null,
          matchedImages: chapterImageRows.length,
          selected: imageUrl || null,
        });
      } else {
        imageUrl = activeRunState.stageImagePool.length
          ? takeRunImage(activeRunState, "stageImagePool", "stageImageBag")
          : null;
      }
      if (imageUrl) {
        embed.setImage(imageUrl);
        addSurvivalArtCredit(embed, await awardSurvivalImageUse(channel, activeRunState, imageUrl));
      }

      const statusButtons = [
        new ButtonBuilder()
          .setCustomId(`survive:alive-check:${runKey}`)
          .setLabel("Am I still alive?")
          .setStyle(ButtonStyle.Secondary),
      ];
      if (normalizedSettings.era_key === "ugly_city") {
        statusButtons.push(
          new ButtonBuilder()
            .setCustomId(`${SURVIVAL_IMAGE_PROMPT_CUSTOM_ID_PREFIX}${runKey}:${chapterNumber}`)
            .setLabel("Example AI Prompt")
            .setStyle(ButtonStyle.Secondary)
        );
      }
      const statusRow = new ActionRowBuilder().addComponents(...statusButtons);

      await sendSurvivalMilestone(channel, { embeds: [embed], components: [statusRow] }, activeRunState, eraDefinition);
      updateActiveSurvivalRunState(channel.id, runKey, uniquePlayers, alive, eliminated);
      chapterNumber += 1;
      await sleep(MILESTONE_PAUSE_MS);
    }
  } else if (isNaughtyList) {
    const nextVerdict = createNaughtyListStory(shuffle, cryptoRandomInt);
    const checkOrder = shuffle(alive);
    const roundDelay = naughtyListRoundDelay(uniquePlayers.length);
    while (alive.length > 1) {
      const milestone = eliminated.length + 1;
      activeRunState.currentMilestone = milestone;
      const userId = checkOrder.pop();
      alive.splice(alive.indexOf(userId), 1);
      eliminated.push(userId);
      updateActiveSurvivalRunState(channel.id, runKey, uniquePlayers, alive, eliminated);
      if (gameId) await survivalStore.addDeath(gameId, userId, 1);

      const verdict = nextVerdict();
      const roundTitle = alive.length === 1 ? "Final Check" : milestone === 1 ? "First Check" : "List Check";
      const embed = new EmbedBuilder()
        .setTitle(`📜 ${roundTitle} · Round ${milestone}`)
        .setDescription([
          `**Squig Santa calls ${storyNameOf(userId)}.**`,
          `“${verdict.reason}”`,
          `**${verdict.label}.** You’re out. ${verdict.rewardText} **${verdict.amount} $CHARM**.`,
        ].join("\n"))
        .setColor(eraDefinition.start.color)
        .setFooter({ text: `${alive.length} Squig${alive.length === 1 ? "" : "s"} still to check` });
      const imageUrl = takeRunImage(activeRunState, "stageImagePool", "stageImageBag");
      const bundledArt = ROUND_ART.includes(imageUrl);
      if (!bundledArt) await setStandardSurvivalRoundImage(channel, activeRunState, embed, imageUrl);
      const statusRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`survive:alive-check:${runKey}`)
          .setLabel("Am I still alive?").setStyle(ButtonStyle.Secondary)
      );
      await sendSurvivalMilestone(channel, {
        ...(bundledArt ? naughtyListArtPayload(embed, imageUrl, channel) : { embeds: [embed] }),
        components: alive.length > 1 ? [statusRow] : [],
        allowedMentions: { parse: [] },
      }, activeRunState, eraDefinition);
      if (!normalizedSettings.test_mode) {
        // Pay each published verdict once, in order, without delaying the next panel.
        naughtyListQueue = naughtyListQueue.then(async () => {
          if (await sendNaughtyListReward(channel, { userId, gameId, runKey, milestone, verdict })) {
            naughtyListRewards.paid.set(userId, verdict.amount);
            naughtyListRewards.total += verdict.amount;
          } else {
            naughtyListRewards.unconfirmed += 1;
          }
        });
      }
      if (alive.length > 1) await sleep(roundDelay);
    }
  } else {
  let milestone = 1;
  const sceneDeck = isPurge ? createPurgeSceneDeck(shuffle) : null;

  while (alive.length > 1) {
    const activeRunAtStart = activeSurvivalRuns.get(channel.id);
    if (activeRunAtStart) {
      activeRunAtStart.currentMilestone = milestone;
      activeRunAtStart.reviveAttemptsByMilestone = new Map();
    }
    const lines = [];
    const killsThisRound = creatorChaosActive
      ? 1
      : isPurge
      ? eraDefinition.purgeEliminations(uniquePlayers.length, alive.length, milestone)
      : Math.max(1, Math.floor(alive.length / 3));
    const featuredIndex = isPurge ? cryptoRandomInt(killsThisRound) : -1;
    let featuredDeath;

    // --- ELIMINATIONS ---
    for (let i = 0; i < killsThisRound && alive.length > 1; i++) {
      const shuffledAlive = shuffle([...alive]);
      const safeCount = cryptoRandomInt(alive.length);
      const vulnerablePlayers = shuffledAlive.slice(safeCount);
      const victimPool = vulnerablePlayers.length
        ? vulnerablePlayers
        : [shuffledAlive[shuffledAlive.length - 1]];
      const victimId = victimPool[cryptoRandomInt(victimPool.length)];
      const victimIndex = alive.indexOf(victimId);
      if (victimIndex === -1) continue;
      alive.splice(victimIndex, 1);
      eliminated.push(victimId);
      const activeRun = activeSurvivalRuns.get(channel.id);
      if (activeRun) {
        activeRun.aliveSet = new Set(alive);
      }
      // Pick the killer before yielding to a manual revival of this victim.
      const category = cryptoRandomInt(3);
      const killerId = category === 2 && alive.length ? alive[cryptoRandomInt(alive.length)] : null;
      purgeBounties?.recordDeath(victimId, killerId);
      if (gameId) {
        await survivalStore.addDeath(gameId, victimId, 1);
      }
      const pool = killerId ? sabotage : category === 0 ? hidingSpots : clumsiness;
      if (i === featuredIndex) {
        // Wait for the revival roll before drawing this line's template.
        featuredDeath = { victimId, killerId, pool };
        lines.push(null);
      } else {
        lines.push(`💀 ${format(pickStory(pool), victimId, killerId, storyNameOf)}`);
      }
      if (gameId && killerId) {
        await survivalStore.addElimination(gameId, killerId, 1);
      }
    }

    // --- RESURRECTION CHANCE ---
    let revivedId;
    if (
      eliminated.length > 0 &&
      resurrections.length > 0 &&
      chance(0.18) // ~18% chance per milestone
    ) {
      const revivedIndex = cryptoRandomInt(eliminated.length);
      revivedId = eliminated.splice(revivedIndex, 1)[0];
      alive.push(revivedId);
      purgeBounties?.recordRevival(revivedId);
      const activeRun = activeSurvivalRuns.get(channel.id);
      if (activeRun) {
        activeRun.aliveSet = new Set(alive);
      }
    }

    // Each scene supplies the exact line used for its illustration. It can
    // never change the victim, the killer, or whether a revival happened.
    const revivalScene = revivedId && sceneDeck?.take("revive");
    const role = featuredDeath?.killerId ? "kill" : "self";
    const scene = revivalScene || sceneDeck?.take(role);
    if (featuredDeath) {
      const { victimId, killerId, pool } = featuredDeath;
      const template = scene && !revivalScene ? scene[role] : pickStory(pool);
      lines[featuredIndex] = `💀 ${format(template, victimId, killerId, storyNameOf)}`;
    }
    if (revivedId) {
      const resurrectionTemplate = revivalScene?.revive || pickStory(resurrections);
      // Revived Squig should appear normally (no strikethrough)
      const resurrectionText = resurrectionTemplate.replace(
        /{victim}/g,
        storyNameOf(revivedId)
      );

      // ✨ Revival line (emphasized)
      lines.push("🌟 **RESURRECTION!**");
      lines.push(`✨ **${resurrectionText}**`);
    }
    const sceneLine = revivalScene ? lines.at(-1) : lines[featuredIndex];

    // --- LORE-ONLY LINES ---
    const loreCount = creatorChaosActive ? 2 : randInt(2, 3);
    for (let i = 0; i < loreCount; i++) {
      const who = pick(alive.length ? alive : uniquePlayers);
      const lore = pickStory(loreLines).replace(/{player}/g, storyNameOf(who));
      const insertAt = randInt(0, lines.length);
      lines.splice(insertAt, 0, lore);
    }

    // Pick the stage for this milestone
    const stageIndex = isPurge
      ? (milestone - 1) % milestoneStages.length
      : Math.min(milestone - 1, milestoneStages.length - 1);
    const stage = milestoneStages[stageIndex];

    const embed = new EmbedBuilder()
      .setTitle(`${isPurge ? "🚨 The Ugly Purge" : "Squig Life"} - ${stage.title}`)
      .setColor(eraDefinition.color ?? 0x9b59b6);
    const statusRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`survive:alive-check:${runKey}`)
        .setLabel("Am I still alive?")
        .setStyle(ButtonStyle.Secondary)
    );

    if (!isPurge) {
      let imageUrl = null;
      const milestoneImage = eraDefinition.milestoneImage;
      if (
        milestoneImage?.urlPrefix &&
        Number.isInteger(milestoneImage.minTokenId) &&
        Number.isInteger(milestoneImage.maxTokenId) &&
        milestoneImage.maxTokenId >= milestoneImage.minTokenId
      ) {
        const tokenId = cryptoRandomInt(
          milestoneImage.minTokenId,
          milestoneImage.maxTokenId + 1
        );
        imageUrl = `${milestoneImage.urlPrefix}${tokenId}${milestoneImage.urlSuffix || ""}`;
      } else if (milestone === 1 && !useEraLockedImagesOnly) {
        imageUrl = SHARED_LOCKED_FIRST_IMAGE;
      } else if (activeRunState.stageImagePool.length) {
        imageUrl = takeRunImage(activeRunState, "stageImagePool", "stageImageBag");
      }
      await setStandardSurvivalRoundImage(channel, activeRunState, embed, imageUrl);
    }

    const baseDesc = stage.flavor ? `_${stage.flavor}_\n` : "";
    embed.setDescription(baseDesc.trim());

    // --- FOOTER: HOW MANY SQUIGS REMAIN ---
    const remainingText = `${alive.length} Squig${
      alive.length === 1 ? "" : "s"
    } Remain`;

    if (eraLabel) {
      embed.setFooter({
        text: `${eraLabel} - ${remainingText}`,
      });
    } else {
      embed.setFooter({
        text: remainingText,
      });
    }

    // In an unusually long round, keep the art on the page showing its line.
    const scenePage = scene
      ? splitEmbedLines([baseDesc.trim(), ...lines]).findIndex(body => body.includes(sceneLine))
      : -1;
    let pageNumber = 0;
    const sendPage = page => pageNumber++ === scenePage
      ? sendPurgePanel(channel, "round", page, { scene })
      : sendSurvivalMilestone(channel, { embeds: [page] }, activeRunState, eraDefinition);
    let page = embed;
    let msg = await sendPage(page);
    let description = baseDesc.trim();
    for (const line of lines) {
      await sleep(REVEAL_DELAY_MS);
      const next = description ? `${description}\n${line}` : line;
      // Keep large Purge rounds readable without rerolling an image, a
      // creator credit or a death. Only the final page gets the status button.
      if (isPurge && next.length > 4096) {
        description = line;
        page = new EmbedBuilder()
          .setTitle(`🚨 The Ugly Purge - ${stage.title} (continued)`)
          .setColor(eraDefinition.color)
          .setFooter({ text: `${eraLabel} - ${remainingText}` })
          .setDescription(description);
        msg = await sendPage(page);
        continue;
      }
      description = next;
      try {
        page.setDescription(description);
        await msg.edit({ embeds: [page] });
      } catch {
        // If edit fails (deleted or perms), just stop revealing.
        break;
      }
    }
    upsertSurvivalRunStatus(runKey, uniquePlayers, alive, false, {
      eraKey: normalizedSettings.era_key,
    });
    const activeRun = activeSurvivalRuns.get(channel.id);
    if (activeRun) {
      activeRun.aliveSet = new Set(alive);
    }
    try {
      await msg.edit({ embeds: [page], components: [statusRow] });
    } catch {}
    milestone += 1;

    // Short breather between milestones
    await sleep(MILESTONE_PAUSE_MS);
  }
  }

  // Winner + standings
  const winnerId = alive[0];
  upsertSurvivalRunStatus(runKey, uniquePlayers, alive, true, {
    eraKey: normalizedSettings.era_key,
  });
  const activeRun = activeSurvivalRuns.get(channel.id);
  if (activeRun) {
    activeRun.ended = true;
    activeRun.aliveIds = alive;
    activeRun.aliveSet = new Set(alive);
    activeRun.eliminatedIds = eliminated;
  }
  const placements = [winnerId, ...eliminated.reverse()];
  if (gameId) {
    const uniquePlacements = [];
    for (const id of placements) {
      if (!uniquePlacements.includes(id)) uniquePlacements.push(id);
      if (uniquePlacements.length >= 3) break;
    }
    await Promise.all(
      uniquePlacements.map((id, idx) =>
        survivalStore.setPlacement(gameId, id, idx + 1)
      )
    );
  }

  if (isNaughtyList) {
    const pot = resolveSurvivalPrizePool(uniquePlayers.length, normalizedSettings).finalPrizePool;
    const embed = new EmbedBuilder()
      .setTitle("🎄 The Nice List")
      .setDescription(`**${storyNameOf(winnerId)}** is the only Squig on the Nice List.\n**Winner’s pot: ${pot.toLocaleString("en-US")} $CHARM.**`)
      .setColor(0x2ecc71);
    await channel.send({
      ...naughtyListArtPayload(embed, WINNER_ART, channel),
      allowedMentions: { parse: [] },
    });
  } else if (normalizedSettings.era_key === "squigwreck") {
    await channel.send({
      embeds: [new EmbedBuilder()
        .setTitle("🏁 SQUIGWRECK CHAMPION")
        .setDescription(squigwreckChampionDescription({
          story: SQUIGWRECK_VICTORY,
          formatName: renderedStoryPlayer,
          winnerName: storyNameOf(winnerId),
          racersEntered: uniquePlayers.length,
          roundsCompleted: squigwreckPresentation.roundsCompleted,
        }))
        .setColor(0x9651ef)
        .setImage(eraDefinition.victory.imageUrl)
        .setFooter({ text: "Squig Survival — Squigwreck" })],
    });
  } else if (isChapterStoryEra(eraDefinition)) {
    const smallGame = uniquePlayers.length <= 3;
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setTitle("Founder of Ugly City")
          .setDescription(
            smallGame
              ? `Ugly City may only have three buildings, one road, and a suspicious smell coming from the Storage Yard, but somehow **${storyNameOf(winnerId)}** survived long enough to claim the title of Founder.`
              : `After every crooked road, collapsing district, suspicious permit, and deeply ugly construction decision, only **${storyNameOf(winnerId)}** remained. They climbed the steps of City Hall, slapped a hand-painted sign above the doors, and became the official **Founder of Ugly City**.`
          )
          .setColor(0x9b59b6)
          .setImage(UGLY_CITY_FOUNDER_IMAGE_URL)
          .setFooter({ text: "Ugly City is complete. Unfortunately." }),
      ],
    });
  }

  if (isPurge) {
    const winnerEmbed = purgeWinnerEmbed(eraDefinition, storyNameOf(winnerId), uniquePlayers.length === 1);
    await sendPurgePanel(channel, "winner", winnerEmbed);
  }

  const bountyAwards = purgeBounties?.finish(placements);
  const lbLines = placements.map((id, index) => {
    const rank = index + 1;
    let prefix;
    if (rank === 1) prefix = "🥇 1st";
    else if (isNaughtyList) prefix = `${rank}.`;
    else if (rank === 2) prefix = "🥈 2nd";
    else if (rank === 3) prefix = "🥉 3rd";
    else prefix = `${rank}.`;
    const bounty = bountyBreakdown(bountyAwards?.get(id));
    return `${prefix} - ${nameOf(id)}${bounty ? " · " + bounty : ""}`;
  });

  const standingsPages = splitEmbedLines(lbLines);
  const standingsEmbeds = standingsPages.map((description, index) => new EmbedBuilder()
    .setTitle(standingsPages.length === 1 ? "Squig Survival - Final Standings" :
      `Squig Survival - Final Standings · ${index + 1}/${standingsPages.length}`)
    .setDescription(description)
    .setColor(0xf1c40f)
    .setFooter({ text: bountyAwards?.size
      ? (normalizedSettings.test_mode ? "Purge Bounties preview · No payments" : "Purge Bounties earned in $CHARM · Placement prizes paid separately")
      : "Only one Squig ever really makes it..." }));
  const [standingsEmbed, ...remainingStandings] = standingsEmbeds;

  const podiumBuffer = normalizedSettings.test_mode || isNaughtyList
    ? null
    : await buildPodiumImage(channel.client, placements, channel.guildId);
  if (podiumBuffer) {
    const podiumAttachment = new AttachmentBuilder(podiumBuffer, {
      name: "podium.png",
    });
    standingsEmbed.setImage("attachment://podium.png");
    await channel.send({
      embeds: [standingsEmbed],
      files: [podiumAttachment],
    });
  } else {
    await channel.send({
      embeds: [standingsEmbed],
    });
  }
  for (const embed of remainingStandings) await channel.send({ embeds: [embed] });

  if (normalizedSettings.test_mode) {
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setTitle("Squig Survival - Admin Test Complete")
          .setDescription(
            `**${nameOf(winnerId)}** won the ${uniquePlayers.length}-bot simulation.\nNo stats, payouts, creator rewards, or share results were recorded.`
          )
          .setColor(0x95a5a6),
      ],
    });
    clearActiveSurvivalRun(channel.id);
    return;
  }

  const payouts = calculateSurvivalPayouts(uniquePlayers, placements, normalizedSettings);
  const awardedPayouts = await sendSurvivalPayouts(
    channel,
    payouts,
    placements,
    uniquePlayers.length,
    normalizedSettings
  );
  await sendSurvivalCreatorPayouts(
    channel,
    creatorRewardTotals
  );
  await naughtyListQueue;
  const bountyRewards = await purgeBounties?.settle(placements, award =>
    sendPurgeBounty(channel, { gameId, runKey, award })
  );
  const sharePayouts = { ...awardedPayouts, ...Object.fromEntries(naughtyListRewards.paid) };
  for (const [id, amount] of bountyRewards?.paid || []) {
    sharePayouts[id] = (sharePayouts[id] || 0) + amount;
  }
  const shareSessionId = createSurvivalShareSession({
    gameId,
    placements,
    awardedPayouts: sharePayouts,
    creatorRewardTotals,
    imageUrls: usedImageUrls,
    eraKey: normalizedSettings.era_key,
  });
  await sendSurvivalRewardsSummary(
    channel,
    isNaughtyList ? [winnerId] : placements,
    awardedPayouts,
    creatorRewardTotals,
    shareSessionId,
    isNaughtyList ? naughtyListRewards : null,
    bountyRewards
  );
  await sendUglyFortuneSpinIfEnabled(
    channel,
    winnerId,
    nameOf(winnerId),
    normalizedSettings
  );
  clearActiveSurvivalRun(channel.id);
}

function resolveSurvivalPrizePool(totalPlayers, settings = {}) {
  const poolIncrement = Math.max(1, Number(settings?.pool_increment || 50) || 50);
  const basePrizePool = poolIncrement * Math.max(0, totalPlayers);
  const bonusActive = Boolean(settings?.bonus_active);
  const bonusRequiredPlayers = Math.max(
    1,
    Number(settings?.bonus_required_players || 0) || 1
  );
  const bonusMultiplier = Math.max(
    1,
    Number(settings?.bonus_multiplier || 1) || 1
  );
  const bonusTriggered = bonusActive && totalPlayers >= bonusRequiredPlayers;
  const finalPrizePool = bonusTriggered
    ? Math.floor(basePrizePool * bonusMultiplier)
    : basePrizePool;

  return {
    poolIncrement,
    basePrizePool,
    bonusActive,
    bonusRequiredPlayers,
    bonusMultiplier,
    bonusTriggered,
    finalPrizePool,
  };
}

function calculateSurvivalPayouts(playerIds, placements, settings = {}) {
  const uniquePlayers = Array.from(new Set(playerIds || []));
  const poolInfo = resolveSurvivalPrizePool(uniquePlayers.length, settings);
  const prizePool = poolInfo.finalPrizePool;

  const uniquePlacements = [];
  for (const id of placements || []) {
    if (!uniquePlacements.includes(id)) uniquePlacements.push(id);
    if (uniquePlacements.length >= 3) break;
  }

  const payouts = {};
  let allocated = 0;

  if (settings.era_key !== "naughty_list" && uniquePlayers.length > 5) {
    const shares = [0.5, 0.3, 0.2];
    uniquePlacements.forEach((id, index) => {
      const raw = prizePool * shares[index];
      const amt = Math.floor(raw);
      payouts[id] = amt;
      allocated += amt;
    });

    if (uniquePlacements[0]) {
      const remainder = Math.max(0, prizePool - allocated);
      payouts[uniquePlacements[0]] =
        (payouts[uniquePlacements[0]] || 0) + remainder;
    }
  } else {
    if (uniquePlacements[0]) {
      payouts[uniquePlacements[0]] = prizePool;
    }
  }

  return payouts;
}

async function sendPurgeBounty(channel, { gameId, runKey, award }) {
  const { userId, amount, kills, self, revivals, guyKills, leaderBonus } = award;
  const source = "survival_purge_bounty";
  const logReason = `Purge Bounties (${runKey}, ${kills} kills, ${self} self-eliminations, ${revivals} revivals, ${guyKills} Guy kills, ${leaderBonus} most-kills bonus)`;
  try {
    const reward = await rewardCharmAmount({
      userId, amount, source, guildId: channel.guildId, channelId: channel.id,
      metadata: { mode: source, gameId, runKey, ...award },
      logClient: DRIP_LOG_CHANNEL_ID ? channel.client : null,
      logReason,
    });
    if (!reward?.ok) {
      console.warn("[PURGE] Bounty unconfirmed", { runKey, userId, amount });
      return false;
    }
  } catch (error) {
    console.error("[PURGE] Bounty unconfirmed", { runKey, userId, amount, error: error?.message });
    return false;
  }
  // A logging failure must never turn a confirmed payment into a retry.
  if (DRIP_LOG_CHANNEL_ID) {
    try {
      await logCharmReward(channel.client, {
        userId, amount, score: 0, source, channelId: channel.id, reason: logReason,
      });
    } catch (error) {
      console.warn("[PURGE] Bounty log failed", { runKey, userId, error: error?.message });
    }
  }
  return true;
}

async function sendNaughtyListReward(channel, { userId, gameId, runKey, milestone, verdict }) {
  const source = "survival_naughty_list";
  const logReason = `Squig Survival Naughty List consolation (${verdict.label}, ${runKey}, round ${milestone})`;
  try {
    const reward = await rewardCharmAmount({
      userId,
      username: `Player-${userId}`,
      amount: verdict.amount,
      source,
      guildId: channel.guildId,
      channelId: channel.id,
      metadata: { mode: source, gameId, runKey, milestone, tier: verdict.label },
      logClient: DRIP_LOG_CHANNEL_ID ? channel.client : null,
      logReason,
    });
    if (reward?.ok) {
      if (DRIP_LOG_CHANNEL_ID) {
        await logCharmReward(channel.client, {
          userId, amount: verdict.amount, score: 0, source, channelId: channel.id, reason: logReason,
        });
      }
      return true;
    }
    console.warn("[GAUNTLET:DRIP] Naughty List reward unconfirmed:", { runKey, userId, amount: verdict.amount });
  } catch (error) {
    console.error("[GAUNTLET:DRIP] Naughty List reward error:", { runKey, userId, amount: verdict.amount, error: error?.message });
  }
  return false;
}

async function sendSurvivalPayouts(
  channel,
  payouts,
  placements,
  totalPlayers,
  settings = {}
) {
  try {
    const entries = Object.entries(payouts || {});
    if (!entries.length) return {};
    const poolInfo = resolveSurvivalPrizePool(totalPlayers, settings);
    const awardedPayouts = {};

    for (let index = 0; index < entries.length; index += 1) {
      const [userId, amount] = entries[index];
      if (!amount || amount <= 0) continue;
      const rank = placements ? placements.indexOf(userId) + 1 : 0;
      const rankLabel =
        rank === 1 ? "1st place" : rank === 2 ? "2nd place" : rank === 3 ? "3rd place" : "placement";
      const reward = await rewardCharmAmount({
        userId,
        username: `Player-${userId}`,
        amount,
        source: "survival",
        guildId: channel.guildId,
        channelId: channel.id,
        metadata: {
          mode: "survival",
          placement: rank || undefined,
          totalPlayers,
        },
        logClient: channel.client,
        logReason: `Squig Survival ${rankLabel}`,
      });
      if (reward?.ok) {
        awardedPayouts[userId] = amount;
        await logCharmReward(channel.client, {
          userId,
          amount,
          score: 0,
          source: "survival",
          channelId: channel.id,
          reason: `Squig Survival ${rankLabel} (pool ${poolInfo.finalPrizePool})`,
        });
      }
    }
    return awardedPayouts;
  } catch (err) {
    console.error("[GAUNTLET:DRIP] Survival payouts failed:", err?.message || err);
    return {};
  }
}

async function sendSurvivalRewardsSummary(
  channel,
  placements,
  awardedPayouts = {},
  creatorRewardTotals = {},
  shareSessionId = null,
  naughtyListRewards = null,
  bountyRewards = null
) {
  try {
    const labels = ["1st Place", "2nd Place", "3rd Place"];
    const uniquePlacements = [];
    for (const id of placements || []) {
      if (!id || uniquePlacements.includes(id)) continue;
      uniquePlacements.push(id);
      if (uniquePlacements.length >= 3) break;
    }

    const topLines = uniquePlacements
      .map((userId, index) => {
        const amount = Number(awardedPayouts?.[userId] || 0);
        const payoutSuffix = amount > 0 ? ` - ${amount} $CHARM` :
          naughtyListRewards ? " - Payout unconfirmed" : "";
        return `${naughtyListRewards ? "Nice List winner" : labels[index]} - <@${userId}>${payoutSuffix}`;
      })
      .filter(Boolean);

    const creatorEntries =
      creatorRewardTotals instanceof Map
        ? Array.from(creatorRewardTotals.entries())
        : Object.entries(creatorRewardTotals || {});

    const creatorLines = creatorEntries
      .filter(([, amount]) => Number(amount) > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([userId, amount]) => `<@${userId}> - ${amount} $CHARM earned this game`);

    if (!topLines.length && !creatorLines.length) return;

    const lines = [];
    if (topLines.length) {
      lines.push(naughtyListRewards ? "**The Nice List payout**" : "**Top Survivors:**");
      lines.push(...topLines);
    }
    if (bountyRewards) lines.push(...bountySummary(bountyRewards));
    if (naughtyListRewards && (naughtyListRewards.paid.size || naughtyListRewards.unconfirmed)) {
      lines.push("", `**Naughty List rewards:** ${naughtyListRewards.paid.size} paid · ${naughtyListRewards.total} $CHARM`);
      if (naughtyListRewards.unconfirmed) lines.push(`**Unconfirmed:** ${naughtyListRewards.unconfirmed}`);
    }
    if (creatorLines.length) {
      if (lines.length) lines.push("");
      lines.push("**Content Creators:**");
      lines.push(...creatorLines);
    }

    const shareRows = shareSessionId
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`survive:share:start:${shareSessionId}`)
              .setLabel("Share Your Win (or Loss)")
              .setStyle(ButtonStyle.Secondary)
          ),
        ]
      : [];

    await channel.send({
      content: lines.join("\n"),
      components: shareRows,
    });
  } catch (err) {
    console.error(
      "[GAUNTLET:DRIP] Failed to send survival rewards summary:",
      err?.message || err
    );
  }
}

async function sendSurvivalCreatorPayouts(channel, creatorRewardTotals = new Map()) {
  try {
    const entries = Array.from(creatorRewardTotals.entries()).filter(
      ([, amount]) => Number(amount) > 0
    );
    if (!entries.length) return {};

    const awardedCreatorPayouts = {};
    for (let index = 0; index < entries.length; index += 1) {
      const [userId, amount] = entries[index];
      const reward = await rewardCharmAmount({
        userId,
        username: `Artist-${userId}`,
        amount,
        source: "survival-art",
        guildId: channel.guildId,
        channelId: channel.id,
        metadata: { mode: "survival-art-total" },
        logClient: channel.client,
        logReason: "Squig Survival art creator total",
      });
      if (reward?.ok) {
        awardedCreatorPayouts[userId] = amount;
        await logCharmReward(channel.client, {
          userId,
          amount,
          score: 0,
          source: "survival-art",
          channelId: channel.id,
          reason: "Squig Survival art creator total",
        });
      }
    }
    return awardedCreatorPayouts;
  } catch (err) {
    console.error(
      "[GAUNTLET:DRIP] Survival creator payouts failed:",
      err?.message || err
    );
    return {};
  }
}

async function postUglyFortuneTest(channel, winnerId) {
  if (!channel || !winnerId) return false;
  await sendUglyFortuneSpin(channel, winnerId, `Player-${winnerId}`, {
    testMode: true,
  });
  return true;
}

async function postSurvivalFinalSummaryTest(channel, userId) {
  if (!channel || !userId) return false;

  const awardedPayouts = { [userId]: 500 };
  const creatorRewardTotals = new Map([[userId, 125]]);
  const shareSessionId = createSurvivalShareSession({
    gameId: null,
    placements: [userId],
    awardedPayouts,
    creatorRewardTotals,
    imageUrls: [],
  });

  await sendSurvivalRewardsSummary(
    channel,
    [userId],
    awardedPayouts,
    creatorRewardTotals,
    shareSessionId
  );
  return true;
}

module.exports = {
  runSurvival,
  calculateSurvivalPayouts,
  buildPodiumImage,
  getSurvivalRunLifeStatus,
  hasActiveSurvivalRun,
  clearActiveSurvivalRun,
  getSurvivalShareData,
  postSurvivalFinalSummaryTest,
  postUglyFortuneTest,
  SURVIVAL_SHARE_DISCORD_CHANNEL_ID,
  handlePublicReviveCommand,
  handleSurvivalImagePromptButton,
};

