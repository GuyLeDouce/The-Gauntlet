"use strict";

const sabotage = require("./purgeKills");
const { hidingSpots, clumsiness } = require("./purgeMishaps");
const { resurrections, failedRevives } = require("./purgeRevivals");

const TARGET_PANELS = 25;
const FINALISTS = 5;
const MAX_BATCH = 24; // Leave space for mentions, lore and a revival in one Discord embed.

function purgeEliminations(entrants, alive, panel) {
  if (alive <= 1) return 0;
  if (alive <= FINALISTS) return 1;
  // Smaller lobbies run roughly two eliminations per panel before the final five.
  // Recalculate from the living roster so revivals can fit into the remaining panels.
  const groupPanels = Math.min(TARGET_PANELS - (FINALISTS - 1), Math.ceil((entrants - FINALISTS) / 2));
  const remaining = Math.max(1, groupPanels - panel + 1);
  return Math.min(MAX_BATCH, Math.ceil((alive - FINALISTS) / remaining));
}

// A separate shuffle per pool and game. Manual and automatic revivals draw
// from the same deck. Never change the order of the shared source arrays.
function createStoryPicker(shuffle) {
  const decks = new Map();
  return pool => {
    let deck = decks.get(pool);
    if (!deck?.cards.length) {
      const cards = shuffle(pool);
      if (cards.length > 1 && cards.at(-1) === deck?.last) cards.unshift(cards.pop());
      deck = { cards };
      decks.set(pool, deck);
    }
    deck.last = deck.cards.pop();
    return deck.last;
  };
}

const milestoneStages = [
  ["The Siren", "Ugly City has suspended all laws. Somebody just stole the siren."],
  ["Old Grudges", "The first wave of violence appears to be over a borrowed hoodie."],
  ["Neighbourhood Watch", "Half the street is out looting. The other half is watching on doorbell cams."],
  ["Cleanup in Aisle Four", "The hardware store is out of axes. Plenty of left-handed shit, though."],
  ["Bunker Buddies", "The safe house has a strict capacity of twelve. Forty idiots clicked Going."],
  ["The Getaway", "Every vehicle in the city has been stolen except one manual transmission."],
  ["Rush Hour", "Three getaway drivers are waving each other through a four-way stop."],
  ["Friendly Fire", "The matching team shirts seemed like such a good idea an hour ago."],
  ["Last Call", "The pub is serving doubles. The coroner is seeing them."],
  ["The Lost and Found", "If you’re missing a left shoe, come down to the station. We’ve got 46 of them."],
  ["Noise Complaint", "Someone called the cops on the Purge. Apparently the bass is keeping the baby up."],
  ["The Blackout", "Power is out across Ugly City. The guy in light-up shoes is shitting bricks."],
  ["Emergency Broadcast", "Please remain indoors. If you’re already indoors with Vince, use your judgment."],
  ["Open Season", "The bounty board has been replaced with a copy of the Discord member list."],
  ["Cart Return", "A shopping cart just clocked 90 in a school zone. The driver got the quarter back."],
  ["Damage Report", "Insurance would like everyone to stop describing tonight as a little fender bender."],
  ["The Maw Is Full", "For the first time in recorded history, The Maw has asked for a doggy bag."],
  ["No Vacancy", "The morgue is double parked all the way back to Ugly Labs."],
  ["A Public Service Announcement", "Whoever stole the manhole covers, could you at least put the cones back?"],
  ["The Truce", "A citywide ceasefire lasted just long enough to take the group photo."],
  ["The Evidence Locker", "A pink plunger has been linked to eleven separate incidents."],
  ["The Early Edition", "The paper went to print too soon. Three obituaries just called in corrections."],
  ["The Morning Shift", "Sanitation workers have seen the street and voted unanimously to quit."],
  ["One Last Errand", "Somewhere out there, a very determined Squig is still looking for that hoodie."],
  ["False Alarm", "That was a kettle. The all-clear sounds a lot like a kettle."],
  ["The Search Party", "Somebody found the siren. It’s listed in the marketplace as barely used."],
  ["Daybreak", "Daylight reveals just how many of those expensive masks came from the dollar store."],
  ["Overtime", "The Squig responsible for ending the Purge is currently outlined in chalk."],
  ["Technical Difficulties", "The siren’s back on the roof. The extension cord is six inches short."],
  ["Still Purging", "The entire city is now waiting on a Squig who said they’d be right back."],
].map(([title, flavor]) => ({ title, flavor }));

const loreLines = [
  "📢 {player} is doing the siren noise by hand. Pretty fkn good, actually.",
  "🛒 {player} looted the grocery store and still returned the cart for the quarter.",
  "🎭 {player} took the mask off. Everyone agreed it was scarier this way.",
  "📋 {player} brought a kill list in alphabetical order. Nobody tell the Zs.",
  "🪟 {player} boarded up the windows from outside and now needs a place to stay.",
  "📍 {player} posted a hiding spot on X with location services on.",
  "🧻 {player} has enough toilet paper to survive another three pandemics.",
  "🪿 {player} has the entire block surrounded with one goose.",
  "🚗 {player} stole a getaway car and spent ten minutes pairing Bluetooth.",
  "🪙 {player} is trying to pay a ransom with Practice tokens.",
  "🔦 {player} keeps checking if the flashlight works by pointing it directly into all three eyes.",
  "🧹 {player} came to sweep the floor. Wrong kind of Purge, bud.",
  "📦 {player} ordered a disguise. The delivery photo shows someone else wearing it.",
  "🏒 {player} is serving two minutes in the penalty box by choice.",
  "📝 {player} left a note on a stolen car apologizing for the dent.",
  "🔔 {player} rang the doorbell before breaking in. Raised right.",
  "🍕 {player} requested contactless delivery. The driver is insisting on it.",
  "🎯 {player} is taking names. Spelling most of them wrong.",
  "🦺 {player} put on a safety vest and is now in charge of the entire intersection.",
  "🚽 {player} found a panic room with a toilet and a surprisingly strict flush limit.",
  "🛟 {player} brought a pool noodle to a street fight and wants to know who’s laughing.",
  "📵 {player} muted the group chat. Can still hear the screaming through the walls.",
  "🚑 {player} is tailing an ambulance to get through traffic.",
  "🥸 {player} drew a moustache on the wanted poster. Foolproof.",
  "🛎️ {player} stole the hotel bell. The front desk has been quiet ever since.",
  "🧯 {player} just pepper-sprayed a fire with a can of whipped cream. It’s a birthday now.",
  "🏦 {player} is holding up the bank. Everybody else is using the ATM outside.",
  "🫡 {player} joined both sides of a turf war for the free T-shirts.",
  "🚪 {player} has been politely holding a door for a conga line of looters.",
  "🥷 {player} wore camouflage to the Purge and a name tag to the afterparty.",
  "🔋 {player} just traded the last working flashlight for a pack of batteries.",
  "🚧 {player} moved a traffic cone six inches and called home to confess.",
  "🧃 {player} is handing out juice boxes at the barricade like it’s halftime.",
  "🖍️ {player} is tracing chalk outlines early to beat the rush.",
  "🏠 {player} listed the bunker on Airbnb. Cleaning fee is a bit steep.",
  "📸 {player} keeps retaking the mugshot because the first one looked too much like the PFP.",
  "🎰 {player} ducked into the Arcade for one spin. That was an hour ago.",
  "🏴 {player} raised a white flag. Somebody stole the flag.",
  "📣 {player} is reading old Discord receipts over the shopping centre PA.",
  "🔐 {player} changed the bunker PIN to 1234. It used to be 4321.",
  "🥄 {player} took every spoon in Ugly City. Enjoy your soup, assholes.",
  "🗳️ {player} started a poll to decide who’s driving. Every vote says Vince.",
  "🛏️ {player} ripped the tag off a mattress and is lying low until sunrise.",
  "🧤 {player} wore gloves to avoid leaving prints. Custom gloves with a name stitched in.",
  "🍁 {player} has apologized to every single door kicked in so far.",
  "🎈 {player} put balloons on the safe house so the others could find it.",
  "👀 {player} is pretending to be a Watcher. The binoculars are backwards.",
  "🎵 {player} is choosing walkout music for a fight that ended five minutes ago.",
  "🅿️ {player} parallel parked a stolen tank on the first try. The crowd went nuts.",
  "🪤 {player} stopped mid-chase to rescue a raccoon. They’re a team now.",
  "☕ {player} just got cut off in the drive-thru. The kill list has been revised.",
  "🛶 {player} has a getaway canoe and absolutely no idea where the lake is.",
  "🧑‍⚖️ {player} is trying to get a refund on a lawyer booked for tonight.",
  "🛍️ {player} brought reusable bags to the robbery. Every little bit helps.",
  "🥇 {player} took the podium home early. It barely fits in the elevator.",
  "🛞 {player} stole all four wheels off the patrol car and then remembered it was the getaway car.",
  "🗺️ {player} drew up an escape route on the back of a pizza box. Somebody recycled it.",
  "🪪 {player} is checking IDs at the riot. This is a very well-run riot.",
  "📻 {player} hijacked the police radio to ask what everyone wants for dinner.",
  "🧼 {player} just looted a year’s supply of soap. Three bars.",
  "🪜 {player} climbed onto the roof for a better view and is quietly pricing ladders.",
  "🎟️ {player} is scalping tickets to a free evacuation.",
  "🚕 {player} rated the getaway driver one star for taking the scenic route.",
  "🧰 {player} has spent the entire Purge helping strangers start stolen cars.",
  "📦 {player} looted a furniture store and is now looking for the little bag of screws.",
  "🧲 {player} brought a fridge magnet to a knife fight. The cutlery drawer just moved.",
  "🎳 {player} put the bumpers up on the getaway lane.",
  "🕯️ {player} went to a candlelight vigil for the free lighter.",
  "⛳ {player} called a mulligan on the first swing of the Purge.",
  "🔑 {player} stole the keys to the city. They open one public washroom.",
  "🎺 {player} is playing entrance music for anybody who comes out of the sewer.",
  "📱 {player} has one percent battery left and is using it to argue in general chat.",
  "🎂 {player} is still at the restaurant waiting for the free birthday dessert.",
  "🛗 {player} pressed every floor on the way out. Pure evil.",
  "🧢 {player} is selling hats that say I SURVIVED. No returns.",
  "🦝 {player} lost a staring contest with a raccoon over the last hot dog.",
  "🍟 {player} ordered a small fry. The cashier handed over the whole fryer.",
  "🪑 {player} brought a folding chair to a fight and sat down for a bit.",
  "🧽 {player} is wiping fingerprints off a snowball.",
  "🎤 {player} got the entire street to stop fighting for the chorus.",
  "🚲 {player} stole a tandem bike. Applications for the back seat are open.",
  "🧳 {player} packed an emergency bag. It’s entirely charger cables.",
  "🎣 {player} is fishing for loose change in the fountain with a hockey stick.",
  "📬 {player} is putting everyone’s junk mail back in the same mailbox.",
  "📹 {player} just asked the security camera if it got that in slow motion.",
  "🚿 {player} is waiting for the police water cannon to warm up.",
  "🍳 {player} looted a dozen eggs and is walking home very, very carefully.",
  "🥁 {player} is trying to sneak a drum kit down a fire escape.",
  "🚦 {player} actually stopped at a red light. The crowd is booing.",
  "🪣 {player} is collecting rainwater in a stolen colander. Could be here a while.",
];

const UGLY_PURGE_ERA = {
  key: "ugly_purge",
  label: "The Ugly Purge",
  color: 0xd63242,
  lobby: {
    title: "🚨 Squig Survival • The Ugly Purge",
    description: "For one night, all crime is legal in Ugly City. If you’ve ever listed below floor, now’s a good time to move.",
  },
  start: {
    title: "🚨 The Ugly Purge • Sirens On",
    description: "The doors are locked. The cameras are off. Someone just posted the bunker code in general chat.\n\nGood luck, you ugly fkrs.",
    color: 0xd63242,
  },
  milestoneStages,
  loreLines,
  stories: { hidingSpots, clumsiness, sabotage, resurrections },
  createStoryPicker,
  purgeEliminations,
};

module.exports = { UGLY_PURGE_ERA, failedRevives };
