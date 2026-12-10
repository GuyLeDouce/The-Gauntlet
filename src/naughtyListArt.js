"use strict";

const { join } = require("node:path");
const { AttachmentBuilder, PermissionFlagsBits } = require("discord.js");

const ART_DIRECTORY = join(__dirname, "..", "assets", "naughty-list");
const LOBBY_ART = "01-lobby-open.webp";
const START_ART = "02-game-start.webp";
const WINNER_ART = "03-nice-list-winner.webp";

const ROUND_ART = Object.freeze([
  "round-01-double-take.webp",
  "round-02-cocoa-side-eye.webp",
  "round-03-the-long-scroll.webp",
  "round-04-the-magnifier.webp",
  "round-05-sharing-the-receipt.webp",
  "round-06-reading-at-the-window.webp",
  "round-07-not-buying-it.webp",
  "round-08-caught-laughing.webp",
  "round-09-red-ribbon.webp",
  "round-10-over-santas-shoulder.webp",
  "round-11-last-gingerbread.webp",
  "round-12-the-stamp.webp",
  "round-13-fireplace-review.webp",
  "round-14-whispered-verdict.webp",
  "round-15-the-paperwork-pile.webp",
  "round-16-on-the-podium.webp",
  "round-17-the-two-copies.webp",
  "round-18-book-by-lantern.webp",
  "round-19-catching-the-page.webp",
  "round-20-hold-that-thought.webp",
]);

const descriptions = {
  [LOBBY_ART]: "Mrs. Squig Clause welcomes guests while Squig Santa waits beside his closed ledger.",
  [START_ART]: "Squig Santa opens the ledger as Mrs. Squig Clause readies her quill.",
  [WINNER_ART]: "Squig Santa and Mrs. Squig Clause hold up a Nice List certificate beside the prize bag.",
};

function naughtyListArtPayload(embed, filename, channel, message) {
  const payload = { embeds: [embed] };
  if (message?.attachments?.some(attachment => attachment.name === filename)) {
    embed.setImage(`attachment://${filename}`);
    return payload;
  }

  const bot = channel?.client?.user;
  if (bot && channel.permissionsFor?.(bot)?.has(PermissionFlagsBits.AttachFiles) === false) return payload;

  embed.setImage(`attachment://${filename}`);
  payload.files = [new AttachmentBuilder(join(ART_DIRECTORY, filename), {
    name: filename,
    description: descriptions[filename] ?? "Squig Santa and Mrs. Squig Clause check the Naughty List.",
  })];
  return payload;
}

module.exports = { LOBBY_ART, START_ART, WINNER_ART, ROUND_ART, naughtyListArtPayload };
