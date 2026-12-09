"use strict";

const ERA = {
  key: "naughty_list",
  label: "The Naughty List Goes Live",
  useEraLockedImagesOnly: true,
  lobby: {
    title: "Squig Survival — The Naughty List Goes Live",
    color: 0xb8283f,
    description: "Mrs. Squig Clause is throwing a Christmas party. Santa’s hat is back on the UGLY sign, and the Squig Elves are about to roll last year’s kidnapping footage.",
  },
  start: {
    title: "🎄 The Naughty List Goes Live",
    description: "Imposter Santa tries to delete last year’s footage and hits **PUBLISH**. The printer spits out a Naughty List with everyone’s name on it.",
    color: 0xb8283f,
  },
  stories: {
    resurrections: [
      "{victim} crawls out of the gift sack just as the Squig Elves mark it **Return to sender**.",
      "Mrs. Squig Clause untangles {victim} from the Christmas lights. Back on the list.",
      "{victim} comes sliding back into the workshop on last year’s toboggan.",
    ],
  },
};

const FIRST = "{killer} yanks the Naughty List from the printer and snaps it around {victim}’s boots. The rest of the roll shoots out the workshop door.";
const LAST = "{killer} stamps **NAUGHTY** across {victim}’s mittens and tips them into the gift sack. Squig Santa closes the ledger.";
const CHASE = "{killer} takes last year’s toboggan after the runaway list. {victim} tries to grab the rope and gets dragged straight into a snowbank.";
const RETURN = "{killer} fires the old sleigh beacon. The Ugly Reindeer haul the list back to the workshop and sweep {victim} off the loading ramp.";
const STAGES = [
  {
    title: "The Workshop",
    attacks: [
      "{killer} hits the wrapping machine’s foot pedal. {victim} comes out with a bow and two boots sticking out.",
      "{killer} slams the drawer on the printer cable. The recoil sends {victim} headfirst into the ornament bin.",
      "{killer} tips the cocoa cart. {victim} goes down while trying to save the marshmallows.",
      "{killer} hands {victim} a parcel marked **FRAGILE**. The Imposter Reindeer reads it as **THROW**.",
      "{killer} flashes last year’s surveillance clip onto the wall. {victim} recoils into the open gift sack.",
      "{killer} hooks a ribbon around {victim}’s boots. The conveyor takes the ribbon, the boots, and the rest of the Squig.",
    ],
    props: [
      ["packing tape", "across the wrapping table"],
      ["a roll of ribbon", "into the candy cane rack"],
      ["the Christmas tree skirt", "under the tree"],
      ["a string of bells", "into the pile of empty gift boxes"],
      ["the printer cable", "across the workshop floor"],
      ["a strand of last year’s Christmas lights", "straight into the coat rack"],
      ["a roll of wrapping paper", "through the wrapping station"],
      ["an armful of tinsel", "into the toy bin"],
      ["a sack of spare bows", "off the end of the conveyor"],
      ["a bundle of gift tags", "into the cocoa cart"],
    ],
    finishes: [
      "The Squig Elves slap on a **Return to sender** label.",
      "Imposter Santa quietly turns the projector toward them.",
      "The printer spits out a second copy with their name circled.",
      "Mrs. Squig Clause saves that clip for next Christmas.",
      "The Imposter Reindeer takes it for an invitation to help.",
      "The paper keeps unspooling out the workshop door.",
    ],
  },
  {
    title: "The Toboggan Chase",
    attacks: [
      "{killer} lifts Santa’s hat off the UGLY sign and pulls the board out from under {victim}. The hat goes right back where it was.",
      "{killer} chucks a sack of coal onto the trail. The toboggan jumps it. {victim} catches it square in the chest.",
      "{killer} drops the tow rope beside an icy turn. {victim} grabs it a second too late and takes the long way into the trees.",
      "{killer} flips a loose page onto {victim}’s goggles. They follow the sound of bells straight into the reindeer trough.",
      "{killer} drops a loop of Christmas lights in the snow. {victim} steps through it just as the Imposter Reindeer takes the other end.",
    ],
    props: [
      ["the toboggan rope", "into a snowbank"],
      ["a sack of coal", "off the old sleigh trail"],
      ["the UGLY sign", "down the snowy ledge"],
      ["a string of sleigh bells", "into the reindeer stable"],
      ["Santa’s old scarf", "under the fence at the workshop gate"],
      ["an armful of candy canes", "through the snow piled against the shed"],
      ["the old sleigh beacon", "off the loading ramp"],
      ["a bundle of icy reins", "into the toboggan’s path"],
      ["a bundle of Christmas lights", "into the Ugly Reindeer’s feed trough"],
      ["a loose page of the Naughty List", "past the trail and into the drift"],
    ],
    finishes: [
      "The Imposter Reindeer grabs the rope out of habit.",
      "Santa’s hat lands neatly back on the UGLY sign.",
      "A loose page flies toward the old sleigh.",
      "The Ugly Reindeer follow the trail of scattered notices.",
      "One of the Squig Elves gets the whole thing on camera.",
      "Mrs. Squig Clause spots the beacon through the snow.",
    ],
  },
  {
    title: "Back at the Workshop",
    attacks: [
      "{killer} hits the sleigh’s cargo release. {victim} catches the original list and misses the landing.",
      "{killer} tosses the projector remote to {victim}. The projector screen rolls up first and takes them with it.",
      "{killer} hands {victim} the paper backup. The first page is just the table of contents. It takes them down two flights of stairs.",
      "{killer} yanks the rug away from the fireplace. {victim} slides into the log basket still clutching the list.",
      "{killer} hits **PRINT** as {victim} reaches into the output tray. The Naughty List buries them under the next stack of copies.",
    ],
    props: [
      ["the original Naughty List", "down the workshop stairs"],
      ["the last sheet of wrapping paper", "into the empty gift sack"],
      ["the projector cable", "behind Santa’s desk"],
      ["a pile of printed notices", "under the cocoa table"],
      ["the sleigh’s cargo strap", "into the laundry bin"],
      ["the paper ledger’s giant bookmark", "off the balcony and into the tree"],
      ["a strip of peppermint tape", "across the fireplace rug"],
      ["a spool of gift ribbon", "into the delivery chute"],
      ["the Christmas lights from the tree", "into the workshop curtain"],
      ["the empty roll from the printer", "through the door into the snow"],
    ],
    finishes: [
      "The Squig Elves keep the camera rolling.",
      "The Ugly Reindeer pull the old sleigh back into the shed.",
      "Imposter Santa pretends to read the instruction manual.",
      "The projector cuts to the live feed.",
      "Mrs. Squig Clause reaches for the handwritten backup.",
      "Squig Santa sets the ledger on the desk.",
    ],
  },
];

function createNaughtyListStory() {
  // Cycle through the props before repeating one, then rotate the punchlines.
  const decks = STAGES.map(({ props, finishes }) => finishes.flatMap((_, pass) =>
    props.map(([prop, destination], index) => ({
      prop, destination, finish: finishes[(index + pass) % finishes.length],
    }))
  ));
  const attacks = STAGES.map(scene => [...scene.attacks]);
  let stage = 0;
  return {
    round({ milestone, startingCount, entered, remaining, defeats, labelOf }) {
      const previousStage = stage;
      if (milestone > 1) {
        const nextStage = startingCount <= Math.max(3, entered / 3) ? 2 : 1;
        stage = Math.max(stage, nextStage);
      }
      const finalRound = remaining === 1;
      const lines = defeats.map(({ victimId, actorId, sabotage }, index) => {
        const victim = `***~~${labelOf(victimId)}~~***`;
        const killer = `***${labelOf(actorId)}***`;
        let line;
        if (finalRound && index === defeats.length - 1) {
          line = LAST;
        } else if (milestone === 1 && index === 0) {
          line = FIRST;
        } else if (stage !== previousStage && index === 0) {
          line = stage === 1 ? CHASE : RETURN;
        } else if (sabotage && attacks[stage].length) {
          line = attacks[stage].shift();
        } else {
          const deck = decks[stage];
          const scene = deck.shift();
          deck.push(scene);
          const { prop, destination, finish } = scene;
          line = sabotage
            ? `{killer} swings ${prop} and knocks {victim} ${destination}. ${finish}`
            : `{killer} grabs ${prop}. {victim} ducks and tumbles ${destination}. ${finish}`;
        }
        return `☠️ | ${line.replace("{killer}", () => killer).replace("{victim}", () => victim)}`;
      });
      return { title: finalRound ? "Final Round" : milestone === 1 ? "The List Goes Live" : STAGES[stage].title, lines };
    },
  };
}

function splitEmbedLines(lines, maxLines = Infinity) {
  const pages = [];
  let page = [];
  let length = 0;
  for (const line of lines) {
    if (page.length && (page.length === maxLines || length + 1 + line.length > 4096)) {
      pages.push(page.join("\n"));
      page = [];
      length = 0;
    }
    length += (page.length ? 1 : 0) + line.length;
    page.push(line);
  }
  if (page.length) pages.push(page.join("\n"));
  return pages;
}

module.exports = { NAUGHTY_LIST_ERA: ERA, createNaughtyListStory, splitEmbedLines };
