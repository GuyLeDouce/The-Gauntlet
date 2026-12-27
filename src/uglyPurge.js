"use strict";

const sabotage = require("./purgeKills");
const { hidingSpots, clumsiness } = require("./purgeMishaps");
const { resurrections, failedRevives } = require("./purgeRevivals");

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
  ["Friendly Fire", "The matching team shirts seemed like such a good idea an hour ago."],
  ["Last Call", "The pub is serving doubles. The coroner is seeing them."],
  ["The Blackout", "Power is out across Ugly City. The guy in light-up shoes is shitting bricks."],
  ["Emergency Broadcast", "Please remain indoors. If you’re already indoors with Vince, use your judgment."],
  ["Open Season", "The bounty board has been replaced with a copy of the Discord member list."],
  ["The Maw Is Full", "For the first time in recorded history, The Maw has asked for a doggy bag."],
  ["No Vacancy", "The morgue is double parked all the way back to Ugly Labs."],
  ["The Truce", "A citywide ceasefire lasted just long enough to take the group photo."],
  ["The Morning Shift", "Sanitation workers have seen the street and voted unanimously to quit."],
  ["One Last Errand", "Somewhere out there, a very determined Squig is still looking for that hoodie."],
  ["False Alarm", "That was a kettle. The all-clear sounds a lot like a kettle."],
  ["Daybreak", "Daylight reveals just how many of those expensive masks came from the dollar store."],
  ["Overtime", "The Squig responsible for ending the Purge is currently outlined in chalk."],
  ["Still Purging", "Until somebody finds the bloody siren, we’re doing this the hard way."],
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
};

module.exports = { UGLY_PURGE_ERA, failedRevives };
