"use strict";

const ERA = {
  key: "naughty_list",
  label: "The Naughty List Goes Live",
  useEraLockedImagesOnly: true,
  lobby: {
    title: "Squig Survival — The Naughty List Goes Live",
    color: 0xb8283f,
    description: "Squig Santa has the list open and a whole year of receipts. Join to have your name checked. Every Naughty Squig gets a consolation reward. The only Squig on the Nice List takes the full pot.",
  },
  start: {
    title: "🎄 The Naughty List Goes Live",
    description: "Squig Santa opens the ledger. The Squig Elves have the receipts, Mrs. Squig Clause has the cocoa, and the Ugly Reindeer have been asked to testify.",
    color: 0xb8283f,
  },
};

const VERDICTS = [
  {
    label: "Extremely Naughty", amount: 10, rewardText: "A whopping",
    reasons: [
      "You sold the Ugly Reindeer parking passes. To their own stable.",
      "You submitted last year’s kidnapping footage to the North Pole Film Festival as a documentary you directed.",
      "You listed the North Pole for sale and used Mrs. Squig Clause’s number for viewings.",
      "You reported the rescue sleigh stolen while operating it as a paid shuttle.",
      "You sent Imposter Santa a staff badge marked **BACK BY POPULAR DEMAND**.",
      "You charged Santa storage fees for the hat on the UGLY sign. Then you charged the sign rent.",
      "You gave the Naughty List a subscription plan and billed everyone to find out what they did.",
      "You sent every Christmas parcel to yourself, then left the Ugly Reindeer a one-star delivery review.",
      "You edited last year’s footage so I kidnapped myself. You left the editing watermark on it.",
      "You sold the UglyBoard top spot. The receipt says **actual Santa included**.",
      "You repackaged coal as a limited-edition chocolate drop. The warning label was inside.",
      "You told the Squig Elves the UFO was the staff shuttle and clocked them out when they boarded.",
      "You forged Mrs. Squig Clause’s signature on a certificate saying you could eat anything in the house.",
      "You set the sleigh GPS to your driveway and sent yourself an invoice for saving Christmas.",
      "You gave the Imposter Reindeer a copy of the stable keys in a folder marked **Definitely not the stable keys**.",
      "You hired yourself as Santa and sent me a rejection letter for my own job.",
    ],
  },
  {
    label: "Very Naughty", amount: 25, rewardText: "Santa reluctantly hands over",
    reasons: [
      "You gifted Mrs. Squig Clause her own toaster. You left the toast in it.",
      "You replaced the sleigh bell with a doorbell and told the Ugly Reindeer to wait for an answer.",
      "You started a rumor that the gingerbread village was zoned for demolition. Then you ate the house with the best view.",
      "You put the Imposter Reindeer down as your character reference. They listed you as an accomplice.",
      "You replaced the Christmas playlist with your own voicemail greeting.",
      "You made a security training video out of the footage of you stealing the security camera.",
      "You told the Squig Elves the emergency beacon was a karaoke button. The whole North Pole heard the chorus.",
      "You put a fake **Out of order** sign on the cocoa machine and opened a cash bar beside it.",
      "You gave me a tracker for last year’s missing hat. It led straight to your coat pocket.",
      "You put **some assembly required** on the sleigh after taking off both runners.",
      "You sent an apology card to the Ugly Reindeer and addressed it **Dear interchangeable livestock**.",
      "You wrapped the workshop doorknobs and signed them **Do not open till January**.",
      "You started a petition to cancel bedtime and cited yourself as an independent sleep expert.",
      "You marked the reindeer feed **Secret Santa** and brought it to the potluck.",
      "You sent Mrs. Squig Clause a receipt for returning her cocoa mug. It was still in her hand.",
      "You replaced every ribbon with silent alarm wire. We found out during the gift exchange.",
    ],
  },
  {
    label: "Naughty", amount: 50, rewardText: "Your consolation prize is",
    reasons: [
      "You ate the advent calendar on December 1 and tried to count the boxes as recycling.",
      "You unplugged the security camera to charge your phone and plugged it back in facing the wall.",
      "You signed the Imposter Reindeer in as **probably fine**.",
      "You gave the Ugly Reindeer directions with a map from the back of a cereal box.",
      "You ate all the marshmallows and left the cocoa untouched. Mrs. Squig Clause calls that looting.",
      "You wrapped an empty box and told the Squig Elves it was a gift of space.",
      "You read the guest list into the microphone and added **allegedly** after every name.",
      "You claimed the tree in the raffle while it was still plugged in.",
      "You brought last year’s toboggan to the gift exchange and put **lightly used** on the tag.",
      "You used candy canes to pick a lock and put the leftovers back in the bowl.",
      "You changed the workshop thermostat until the snowman display became a puddle with two buttons.",
      "You submitted a photograph of your ugly sweater for the contest. You were wearing it in the room.",
      "You asked the Ugly Reindeer for a lift and spent the whole trip saying you could’ve walked faster.",
      "You took the fancy ribbon off every gift before anyone could see how badly you’d wrapped yours.",
      "You told a Squig Elf the curly end of a candy cane was single-use. Then you ate all the curly ends.",
      "You hung a mistletoe sign over the stable and charged the Ugly Reindeer to take it down.",
    ],
  },
  {
    label: "Fairly Naughty", amount: 100, rewardText: "Santa gives you",
    reasons: [
      "You took the corner piece of gingerbread house and called it a structural repair.",
      "You shook the presents and offered unsolicited guesses. You were right twice.",
      "You started the slow clap while Mrs. Squig Clause was explaining the rules.",
      "You said **one more carol** and picked the one with twelve days in it.",
      "You put your name on the cocoa mug after somebody else poured it.",
      "You moved the UGLY sign two inches to the left to see if the Squig Elves would notice. They filed a report.",
      "You told Santa all you wanted for Christmas was a gift receipt.",
      "You put the biggest bow on the smallest present and let the room get its hopes up.",
      "You borrowed the Ugly Reindeer’s grooming brush to comb the tree.",
      "You left an empty cookie tin on the dessert table because you liked the way it looked.",
      "You wore bells to a silent auction. Every time you bid, we heard you coming.",
      "You made Mrs. Squig Clause unwrap three boxes to get to a single peppermint.",
      "You called the Imposter Reindeer **the spare one** in front of company.",
      "You left the wish list in the printer and used **urgent** as the file name.",
      "You brought a tape measure to the gift exchange and ruled that your present was the smallest.",
      "You took a single bite out of every gingerbread so nobody else had to pick a favorite.",
    ],
  },
  {
    label: "Slightly Naughty", amount: 200, rewardText: "Santa somehow hands you",
    reasons: [
      "You opened your card from the bottom because the sticker was too nice to rip.",
      "You put the empty cookie tin back on the shelf with the lid on. I was briefly delighted.",
      "You said **that’s a lovely bow** before asking what was in the box.",
      "You counted the Ugly Reindeer out loud. One of them asked you to start again.",
      "You hung the star slightly crooked and told the Squig Elves it was waving.",
      "You dipped a candy cane in cocoa and held up the line to explain why.",
      "You unwrapped one corner of a present, put it back, and added a second piece of tape.",
      "You reused last year’s gift tag. It still said **please do not reuse this**.",
      "You called the UGLY sign charming. It heard you.",
      "You told Mrs. Squig Clause there was too much cinnamon and finished the whole mug.",
      "You took a cookie for later. Later turned out to be three steps away.",
      "You turned the sleigh bell around so the shiny side faced you.",
      "You took the star off the top of the pile and put it back half a point to the left.",
      "You asked if the wrapping paper was recyclable before saying thank you.",
      "You started making the second snow angel before the first one was finished.",
      "You waved at the surveillance camera. It waved back, and the Squig Elves had to log it.",
    ],
  },
];

function createNaughtyListStory(shuffle, chooseIndex) {
  const bags = VERDICTS.map(({ reasons }) => shuffle(reasons));
  return () => {
    const index = chooseIndex(VERDICTS.length);
    const { label, amount, rewardText, reasons } = VERDICTS[index];
    const reason = bags[index].shift();
    if (!bags[index].length) {
      const nextBag = shuffle(reasons);
      if (nextBag[0] === reason) nextBag.push(nextBag.shift());
      bags[index] = nextBag;
    }
    return { label, amount, rewardText, reason };
  };
}

function naughtyListRoundDelay(entrants) {
  if (entrants <= 20) return 4_000;
  if (entrants <= 60) return 2_000;
  return 1_000;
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

module.exports = { NAUGHTY_LIST_ERA: ERA, createNaughtyListStory, naughtyListRoundDelay, splitEmbedLines };
