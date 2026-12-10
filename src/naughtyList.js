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
    description: "Squig Santa opens the ledger. Tonight’s charges are made up, but somebody out there definitely does this stuff.",
    color: 0xb8283f,
  },
};

const VERDICTS = [
  {
    label: "Extremely Naughty", amount: 10, rewardText: "A whopping",
    reasons: [
      "You asked your friends to help you move and described it as a quick favour. You lived on the fourth floor and hadn’t packed.",
      "You put everyone’s dinner on your card, kept the points, and sent a payment request that included your share.",
      "You hired a DJ for your house party, showed up four hours late, and asked the neighbours why they looked tired.",
      "You listed your roommate’s parking spot for rent. Your first customer showed up while your roommate was still parked in it.",
      "You asked a friend to watch your dog for a weekend and booked a return flight for the following Thursday.",
      "You caught the bouquet at someone else’s wedding and used the microphone to announce your own engagement.",
      "You booked a surprise birthday dinner for a friend, chose the restaurant they hate, and made them split the bill.",
      "You asked for a lift to the airport at 4 a.m. Your flight was at noon and you wanted time to browse.",
      "You threw out your roommate’s leftovers to make space for your leftovers, then asked what was for dinner.",
      "You put a fake out-of-order sign on the office microwave so nobody could use it before you.",
      "You brought ten people to a dinner reservation for four and said the restaurant could just grab a chair.",
      "You cut into the line at a crowded coffee shop by pretending to know the person at the front. Then you made them hold your spot.",
      "You took the only fast charger on a road trip and used it to keep your phone at exactly 100 percent while everyone else navigated on two.",
      "You got your entire group to help clean up after your party by telling them breakfast was ready. There was no breakfast.",
      "You booked a group cabin, took the only bedroom with a door, and said the couch was worth the same when it came time to split the bill.",
      "You returned a borrowed car with the fuel light on and left the owner a handwritten list of cheap gas stations.",
    ],
  },
  {
    label: "Very Naughty", amount: 25, rewardText: "Santa reluctantly hands over",
    reasons: [
      "You scheduled a Friday meeting for 4:45 and opened with ‘This should only take an hour.’",
      "You ordered an appetizer, two drinks, and the steak, then asked the person who got soup if they wanted to split it evenly.",
      "You reclined your airplane seat before the meal tray came out and asked the person behind you to stop bumping your chair.",
      "You held a parking spot by standing in it while the driver you were saving it for was still at home.",
      "You volunteered someone to take meeting notes and interrupted them every time they tried to ask what happened.",
      "You told a friend you were already on your way so they’d order for you. You were still in the shower.",
      "You started a load of laundry in the only shared machine and went out for the day.",
      "You borrowed a friend’s drill and returned it with one bit. You said you’d left them the most versatile one.",
      "You took a full lunch break in the only meeting room and left the door marked ‘In use’ for the rest of the afternoon.",
      "You asked someone to take one picture of you and handed them a list of reference poses.",
      "You clipped your nails on the train and changed seats when you were done.",
      "You ordered food for the table without asking, then passed around the bill like a sign-up sheet.",
      "You read your friend’s half-finished book, bent the spine, and told them the ending as you handed it back.",
      "You hit ‘Reply all’ to ask everyone to stop replying all. Then you sent a follow-up.",
      "You took the last empty seat in a packed waiting room for a tote bag and made sure the tote was comfortable.",
      "You ate the last slice of someone else’s birthday cake and left them the piece with all the candle holes.",
    ],
  },
  {
    label: "Naughty", amount: 50, rewardText: "Your consolation prize is",
    reasons: [
      "You said ‘Let’s circle back’ because you were the one who was supposed to have the answer.",
      "You left a shopping cart against the curb three feet from the cart return and called it close enough.",
      "You watched a video on speaker in a waiting room. When the ad came on, you turned it up.",
      "You finished the office coffee and put the empty pot back on the hot plate.",
      "You asked for a bite of someone’s sandwich and took the corner with all the good stuff in it.",
      "You cut a brownie from the middle of the pan and left four perfectly good edges orphaned.",
      "You corrected a typo in the group chat four days later with no other message.",
      "You took a perfectly good office pen home and blamed the guy who always borrows pens.",
      "You ordered takeout instead of doing the dishes and still used a plate.",
      "You sent a two-minute voice note consisting entirely of directions to a link you could’ve pasted.",
      "You turned off the alarm in a shared kitchen and left the person cooking to guess how long it had been going.",
      "You offered to bring ice to a barbecue and showed up with four cubes in a travel mug.",
      "You set six alarms and slept through all of them. The person in the next room did not.",
      "You picked the toppings off leftover pizza and put the crust back in the box.",
      "You ate someone’s labelled leftovers, then washed the container so thoroughly they started doubting themselves.",
      "You promised to send the pictures right after dinner. It’s been eight months.",
    ],
  },
  {
    label: "Fairly Naughty", amount: 100, rewardText: "Santa gives you",
    reasons: [
      "You microwaved yesterday’s fish at work and opened the lunchroom door so it could breathe.",
      "You replaced the toilet paper roll but left the empty one on top of the new one for management to deal with.",
      "You used the good scissors to cut packing tape and put them back sticky-side up.",
      "You put an empty milk carton back in the fridge to buy yourself one more day before going to the store.",
      "You took the last clean mug and agreed the office really should do something about the dishes.",
      "You made someone pause a show while you checked your phone. You were checking the cast of the show.",
      "You returned a library book with a receipt for a competing bookstore as the bookmark.",
      "You squeezed the toothpaste from the middle and called it a family-size tube.",
      "You put the leftovers away in the biggest container available. There were three olives.",
      "You took your call off speaker for exactly as long as it took to ask ‘Can everyone hear me?’",
      "You said ‘I don’t care where we eat’ and vetoed the first five suggestions.",
      "You hid the good snacks in a bag labelled kale. The bag has been untouched since March.",
      "You left two drops in the juice bottle so technically you didn’t finish it.",
      "You cleaned the kitchen counter by sweeping the crumbs straight onto the floor.",
      "You asked for a water refill and slid your empty glass over without looking up from your phone.",
      "You left the dryer lint in a pile on top of the dryer. The bin was underneath it.",
    ],
  },
  {
    label: "Slightly Naughty", amount: 200, rewardText: "Santa somehow hands you",
    reasons: [
      "You opened the fridge three times in ten minutes to see if any better options had loaded.",
      "You muted the group chat to get some peace, then opened it every thirty seconds.",
      "You said ‘You too’ when the server told you to enjoy your meal and spent the drive home thinking about it.",
      "You let the microwave reach one second and opened the door like you’d defused something.",
      "You folded a fitted sheet into a ball and put it away with the good side facing out.",
      "You put your jeans back on the Chair. The Chair hasn’t been used for sitting since February.",
      "You opened a private window to look up how long to boil an egg.",
      "You turned the music down to find a street address.",
      "You peeled the barcode off the new mug and left the tiny corner of sticker that survives the dishwasher.",
      "You put the frozen pizza timer on for one minute less than the box said, purely to feel in charge.",
      "You watched the last minute of the washing machine take seven minutes and still trusted the next estimate.",
      "You said ‘I’ll remember’ when your phone offered to save the password. You did not.",
      "You sent ‘LOL’ with the straightest face in the room.",
      "You kept the empty electronics box in case you needed to return the thing you bought in 2017.",
      "You opened the camera by accident, saw your own face, and closed it like you’d caught somebody snooping.",
      "You took a screenshot so you’d remember something. You now have 486 screenshots.",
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
