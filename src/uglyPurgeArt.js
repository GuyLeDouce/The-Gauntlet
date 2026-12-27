"use strict";

const { join } = require("node:path");
const { AttachmentBuilder, PermissionFlagsBits } = require("discord.js");

const panels = {
  lobby: {
    name: "purge-lobby-open.png",
    description: "Lobby open. Three Squigs wait behind a barricade with a shopping cart, a bat and a pink plunger.",
  },
  start: {
    name: "purge-game-start.png",
    description: "Game start. A skull-masked Squig pushes the green-capped Squig in a cart while a helmeted Squig gives chase.",
  },
  winner: {
    name: "purge-last-squig-standing.png",
    description: "Last Squig standing. The green-capped Squig raises a crowned plunger above the wrecked cart at sunrise.",
  },
};

// These are built-in images, separate from credited player art.
async function sendPurgePanel(channel, stage, embed, { message, components, scene } = {}) {
  const { name, description } = stage === "round" ? scene : panels[stage];
  const post = (payload) => message ? message.edit(payload) : channel.send(payload);
  const payload = { embeds: [embed], ...(components?.length ? { components } : {}) };
  const attached = message?.attachments?.some(file => file.name === name);
  if (!attached) {
    const bot = channel?.client?.user;
    if (bot && channel.permissionsFor?.(bot)?.has(PermissionFlagsBits.AttachFiles) === false) {
      return post(payload);
    }
    payload.files = [new AttachmentBuilder(join(__dirname, "..", "assets", "ugly-purge", name), {
      name, description,
    })];
  }

  embed.setImage(`attachment://${name}`);
  try {
    return await post(payload);
  } catch (error) {
    // Retry only explicit rejections, never an ambiguous network timeout.
    if (!["ENOENT", "EACCES", 40005, 50013, 50035].includes(error.code) && error.status !== 413) throw error;
    console.warn("[PURGE] Sending panel without art", stage, error.code ?? error.status);
    embed.setImage(null);
    return post({ embeds: [embed], ...(components?.length ? { components } : {}) });
  }
}

module.exports = { sendPurgePanel };
