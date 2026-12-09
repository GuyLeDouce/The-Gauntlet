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
    description: "Imposter Santa tries to delete last year’s footage and hits **PUBLISH**. The printer spits out a Naughty List with everyone’s name on it. The names are there. The reasons are blank. Squigs start filling them in.",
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

const FIRST = "{killer} steals the Squig Elves’ evidence stamp and marks {victim} **Naughty** for taking the last gingerbread. The cookie is still in the accuser’s pocket.";
const LAST = "{killer} slips the stolen evidence stamp into {victim}’s gift sack. Squig Santa finds it, writes **Tampering with the Naughty List** in the paper ledger, and closes the book.";
const CHASE = "{killer} ties the runaway list to last year’s toboggan and sends it downhill with {victim} on board. The Squig Elves write **Attempted theft of official records**.";
const RETURN = "{killer} uses the old sleigh beacon to radio in a theft. The Ugly Reindeer bring the list back to the workshop with {victim} in the cargo net. The only thing they stole was a granola bar.";

const STAGES = [
  {
    title: "The Workshop",
    lines: [
      "{killer} wraps {victim} in paper and leaves them under the tree with a tag that says **From me, to me**. The Squig Elves book them for opening presents early.",
      "{killer} puts their empty mug in front of {victim} just as Mrs. Squig Clause counts the missing cocoa. **Two servings. Zero remorse.**",
      "{killer} swaps gift tags with {victim}. Mrs. Squig Clause opens her present and finds her own toaster. Her thank-you note goes straight into the evidence folder.",
      "{killer} invites {victim} to test a toy drum. The Squig Elves open the workshop door right on the solo. It’s past bedtime.",
      "{killer} puts a bow on {victim} and tells a Squig Elf it’s a Secret Santa return. Reason for return: **Knew what they did**.",
      "{killer} turns the thermostat up and puts the dial in {victim}’s pocket. By the time the Squig Elves find it, the snowman display is a puddle with buttons.",
      "{killer} fills a cracker with all the spare sleigh bells and hands it to {victim}. Mrs. Squig Clause hears the bang from upstairs. **Unauthorized festive noise.**",
      "{killer} gives {victim} a card to sign. The top sheet says **Happy Christmas**. The carbon copy underneath says **I ate the advent calendar**.",
      "{killer} sneaks an empty plate onto {victim}’s lap. Squig Santa recognizes the crumbs from the cookie he’d been saving for after the show.",
      "{killer} sells {victim} a raffle ticket for the big tree. The Squig Elves catch them trying to claim it while it’s still plugged in.",
      "{killer} switches the projector input to {victim}’s practice karaoke video. Imposter Santa starts a petition to have the original footage put back.",
      "{killer} puts their stack of unopened thank-you cards in {victim}’s coat. Mrs. Squig Clause counts twelve and reads every addressee out loud.",
      "{killer} adds {victim} as co-host of the party and leaves. The first complaint is about the playlist. So are the next eleven.",
      "{killer} hands {victim} a mug labeled **Squig Santa**, with the name facing away. Mrs. Squig Clause turns it around. **Drinking Santa’s cocoa.**",
      "{killer} hands {victim} the loose end of a tinsel garland. One tug later, the tree is bare. The Squig Elves mark it **Undecorating without notice**.",
      "{killer} asks {victim} to hold Squig Santa’s hat for a photo. The old UGLY sign is empty again. The Squig Elves have flashbacks and a new suspect.",
      "{killer} fills {victim}’s stocking with the workshop’s missing door keys. It jingles every time they try to walk away from the Squig Elves.",
      "{killer} changes the wrapping machine settings to **Gift** and enters {victim} as the recipient and the contents. The Squig Elves file it under **Addressed to yourself**.",
      "{killer} puts their initials on the last mince pie in icing. {victim} eats the evidence. That’s the second charge.",
      "{killer} sends {victim} to ask Squig Santa for a refund on a gift. The gift is from Squig Santa. It’s still in his other hand.",
      "{killer} convinces {victim} to test the emergency confetti button. The Squig Elves spend the rest of the panel picking glitter out of the projector.",
      "{killer} labels {victim}’s coat **Lost and Found**. When they claim it, three other Squigs ask where their coats went.",
      "{killer} sells {victim} a backstage pass to the North Pole concert. The pass says **Parking**. The Ugly Reindeer escort them to their assigned spot.",
      "{killer} gives {victim} a list of guests nobody invited and says it’s the seating plan. The Squig Elves read the whole thing over the PA.",
      "{killer} volunteers {victim} to judge the ugly sweater contest. They point to Mrs. Squig Clause before anyone explains she knitted all the sweaters.",
      "{killer} swaps two pages of the party program. {victim} announces the gift exchange during Squig Santa’s moment of silence for the last cookie.",
      "{killer} adds {victim}’s name to the gingerbread house deed. The Squig Elves show up for a building inspection and find the roof missing.",
      "{killer} borrows {victim}’s stocking to carry the mince pies. A trail of pastry leads the Squig Elves directly to their name tag.",
      "{killer} writes **Free samples** over Mrs. Squig Clause’s dessert tray. {victim} takes the first bite just as she asks who approved the sign.",
      "{killer} asks {victim} to test a singing gift tag. It only sings their name, and it does so every time somebody presses the printer’s undo button.",
      "{killer} texts {victim} that the guest book is a wish list. Squig Santa flips it open and finds **One new sleigh, preferably yours**.",
    ],
  },
  {
    title: "The Toboggan Chase",
    lines: [
      "{killer} makes footprints in the snow with {victim}’s spare boots. They lead right to the missing cookie tin. Last year’s trail was harder to fake.",
      "{killer} draws a parking bay around {victim}’s toboggan after they park. The sign says **Ugly Reindeer only**. The Ugly Reindeer are already queuing.",
      "{killer} lends {victim} a map marked **Santa’s shortcut**. It ends at a gate marked **Do not open**. The Imposter Reindeer is waiting with a clipboard.",
      "{killer} takes a photo of {victim} returning Santa’s hat to the UGLY sign. The Squig Elves only get the frame where it’s in their hand.",
      "{killer} tucks a coal delivery slip into {victim}’s mitten. The Ugly Reindeer knock over the sack while unloading it. Now there’s a coal trail right to their seat.",
      "{killer} pays {victim} in chocolate coins to tow the list back uphill. The coins are from Squig Santa’s stocking, wrappers and all.",
      "{killer} offers {victim} a turn steering last year’s toboggan. Then they replay the old security footage and point out who’s holding the rope this time.",
      "{killer} puts {victim} in charge of the sleigh beacon. It’s on the same channel as Santa’s microphone. The whole village hears their thoughts on the party.",
      "{killer} changes the trail sign while {victim} is directing traffic. The Ugly Reindeer follow it straight through the snow sculpture contest.",
      "{killer} signs {victim} up for valet service. The keys they’re given belong to the old rescue sleigh. Mrs. Squig Clause wants to know where it’s parked.",
      "{killer} paints a red nose on {victim}’s snowman. The Imposter Reindeer files a complaint for unauthorized use of their likeness.",
      "{killer} trades snowballs with {victim}, then tells Squig Santa which one had his house key inside it. Squig Santa starts digging.",
      "{killer} gives {victim} a blanket to cover the toboggan. It says **PROPERTY OF THE NORTH POLE** in letters readable from the workshop.",
      "{killer} borrows {victim}’s scarf to mark the trail. It leads the Squig Elves right past three signs that say **Trail closed**.",
      "{killer} sticks a present label on the Ugly Reindeer’s feed bag. {victim} carries it away. The Ugly Reindeer submit their own witness statements.",
      "{killer} gives {victim} a pair of cardboard antlers and waves over the Squig Elves. The imposters already used that disguise. There’s a file for it.",
      "{killer} tells {victim} the snowbank is a shortcut. When they come out, they’re standing in Squig Santa’s garden holding his missing cabbages.",
      "{killer} mails the list back to the workshop with {victim} as the return address. They’ve written **REJECTED** across every entry in red.",
      "{killer} radios for snacks using {victim}’s call sign. The Ugly Reindeer deliver the biscuits and a bill for an unauthorized rescue mission.",
      "{killer} puts {victim}’s name on a snowman dressed in Squig Santa’s spare coat. Squig Santa wants to know why the snowman has his wallet.",
      "{killer} posts a race photo of {victim} crossing the line first. The line turns out to be the rope protecting the gingerbread village.",
      "{killer} asks {victim} to hold a piece of coal for scale. The Squig Elves publish the blurry shot as **Suspect with entire coal reserve**.",
      "{killer} tells {victim} the sleigh bell means clear to go. It actually means Mrs. Squig Clause is asking who took the sleigh.",
      "{killer} sells {victim} a lift ticket on the old sleigh. The Ugly Reindeer point out it’s a one-way ticket, with **Banned from boarding** on the back.",
      "{killer} signs a note **Almost at the top** with {victim}’s initials. The Squig Elves check the UglyBoard and discover someone tried to claim Squig Santa’s spot.",
    ],
  },
  {
    title: "Back at the Workshop",
    lines: [
      "{killer} puts {victim}’s name on a gift receipt. The receipt is for every cookie eaten since the party started. Mrs. Squig Clause asks how they’d like to pay.",
      "{killer} labels last year’s footage **Tuesday** and leaves the projector remote with {victim}. The Squig Elves call it a second kidnapping until someone checks the date.",
      "{killer} asks {victim} to sign for a parcel. It’s the original Naughty List, and they’ve just signed for all the missing pages.",
      "{killer} writes **one free removal** on a gift tag and gives it to {victim}. The Squig Elves redeem it before anyone reads the small print.",
      "{killer} gives {victim} a red pen to fix a spelling mistake. The ink is peppermint-scented. So is the line someone just added to Santa’s ledger.",
      "{killer} projects {victim}’s gift wish list in front of the whole party. The first item is **A shorter guest list**. The second item names the guests.",
      "{killer} signs {victim} up to clean the sleigh. Mrs. Squig Clause finds missing chocolates under the seat and adds **Concealed snacks**.",
      "{killer} offers {victim} an apology card for the Ugly Reindeer. It’s addressed **To whom it may concern**, which concerns every single reindeer.",
      "{killer} swaps the archive box with {victim}’s Secret Santa parcel. The Squig Elves catch them taking thirty years of evidence home with a gift bow.",
      "{killer} tells {victim} to put the printer back in order. They sort the evidence into **Funny** and **Really Funny**. Squig Santa was hoping for dates.",
      "{killer} lends {victim} what looks like a **NICE** stamp. The imprint says **NICE TRY**. The Squig Elves add **Forged clearance** while the ink is still wet.",
      "{killer} puts {victim} in charge of shredding the duplicate pages. They run the still-attached Christmas lights through first.",
      "{killer} asks {victim} to replay the last clip. It’s the one where Mrs. Squig Clause says to stop replaying the last clip.",
      "{killer} edits the closing credits to list {victim} as **Executive Producer, Unauthorized Sleigh Chase**. The Squig Elves spell-check the name for the ledger.",
      "{killer} presents footage of {victim} returning the coat they borrowed. The coat is Squig Santa’s. So is the handwritten IOU in the pocket.",
      "{killer} invites {victim} to choose the last present under the tree. It’s marked **Evidence** on the bottom. The wrapping is surprisingly festive.",
      "{killer} files a lost-property report in {victim}’s name for the entire North Pole. Mrs. Squig Clause wants the workshop back first.",
      "{killer} hands {victim} a clean copy of the list. They fold it into a paper plane and send it right into Squig Santa’s open mug.",
      "{killer} supplies the camera, and {victim} poses with the confiscated sack. The Squig Elves file it as a confession. It’s the best-lit evidence all night.",
      "{killer} hands {victim} a form for witness expenses. They claim one sleigh, six cocoa refills, and three seats on the rescue mission they watched from a window.",
    ],
  },
];

const EXTRA_OFFENSES = [
  "{killer} switches mitten labels with {victim}. The Squig Elves find the missing cookie in the one now marked with their name.",
  "{killer} tells {victim} the candy cane on the desk is a free sample. Squig Santa was using it as a bookmark. The page is now evidence.",
  "{killer} puts a **Reserved for Squig Santa** sign on {victim}’s chair after they sit down. Mrs. Squig Clause counts the seconds it takes them to get up.",
  "{killer} stuffs a coal receipt down {victim}’s sleeve. The return policy says **Proof of good behavior required**.",
  "{killer} sells {victim} a counterfeit Nice List sticker. Their mug now says **NICE, TERMS APPLY**. The Squig Elves peel it right off.",
  "{killer} asks {victim} to look after the last cookie. There’s a bite missing when it changes hands. The Squig Elves log it as a bite in custody.",
  "{killer} gives {victim} half a candy cane and tells Squig Santa they broke it. They’d have gotten away with it if the other half wasn’t still behind their ear.",
  "{killer} writes {victim}’s name on a thank-you card for Santa. It reads **Thanks in advance for the sleigh**. Santa checks for his keys.",
  "{killer} asks {victim} to translate the Imposter Reindeer’s apology. Their version is three pages longer and includes a request for overtime.",
  "{killer} swaps cocoa orders with {victim}. One mug reads **No marshmallows**. The other reads **Seven marshmallows, no witnesses**.",
  "{killer} slips a strip of film into {victim}’s gift bag. The Squig Elves count one missing reel and one suspiciously specific stocking stuffer.",
  "{killer} hands {victim} a bell to ring for service. It’s the one that summons the Ugly Reindeer. Four sets of hooves turn up and nobody has a permit.",
  "{killer} returns a borrowed pencil in {victim}’s name. It’s a candy cane with the end chewed off. Squig Santa remembers lending them an actual pencil.",
  "{killer} swaps scarves with {victim} just before the Squig Elves ask who has the stolen gift tags. The scarf has them tucked into every fold.",
  "{killer} starts a petition to cancel bedtime and gets {victim} to collect signatures. Mrs. Squig Clause is the first one to sign as a witness.",
  "{killer} tells {victim} to write their name on the frozen window. Squig Santa reads the signature directly under **Give Christmas back**.",
  "{killer} hands {victim} a spare ornament marked **Family heirloom**. Then they ask Squig Santa why it’s missing from his hat rack.",
  "{killer} asks {victim} to guard the candy canes. The Squig Elves turn up and discover the evidence bag is sticky on the inside.",
  "{killer} exchanges coats with {victim}. The Squig Elves find the invitation addressed **plus one, no imposters** and ask how many guests they brought.",
  "{killer} gets {victim} to carry a stack of blank notices. The bottom one says **Last warning** with Santa’s autograph traced in crayon.",
  "{killer} puts a fake **North Pole Delivery** stamp on {victim}’s mitten. The Ugly Reindeer want to know where the missing parcel is.",
  "{killer} names {victim} as an eyewitness on a gift return. The returned item is an empty cocoa tin. They’re asked how long it was empty.",
];

function createNaughtyListStory(shuffle) {
  const decks = STAGES.map(({ lines }) => [...shuffle(lines), ...shuffle(EXTRA_OFFENSES)]);
  let stage = 0;
  return {
    round({ milestone, startingCount, entered, remaining, defeats, labelOf }) {
      const previousStage = stage;
      if (milestone > 1) {
        const nextStage = startingCount <= Math.max(3, entered / 3) ? 2 : 1;
        stage = Math.max(stage, nextStage);
      }
      const finalRound = remaining === 1;
      const lines = defeats.map(({ victimId, actorId }, index) => {
        const labels = {
          killer: `***${labelOf(actorId)}***`,
          victim: `***~~${labelOf(victimId)}~~***`,
        };
        let line;
        if (finalRound && index === defeats.length - 1) {
          line = LAST;
        } else if (milestone === 1 && index === 0) {
          line = FIRST;
        } else if (stage !== previousStage && index === 0) {
          line = stage === 1 ? CHASE : RETURN;
        } else {
          const deck = decks[stage];
          line = deck.shift();
          deck.push(line);
        }
        return `☠️ | ${line.replace(/\{(killer|victim)\}/g, (_, key) => labels[key])}`;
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
