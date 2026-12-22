const outcomes = [
  { runs: 0, weight: 30 },
  { runs: 1, weight: 25 },
  { runs: 2, weight: 10 },
  { runs: 3, weight: 2 },
  { runs: 4, weight: 18 },
  { runs: 6, weight: 10 },
  { wicket: true, weight: 5 },
];

const getRandomOutcome = () => {
  const totalWeight = outcomes.reduce(
    (sum, outcome) => sum + outcome.weight,
    0
  );

  let random = Math.random() * totalWeight;

  for (const outcome of outcomes) {
    random -= outcome.weight;

    if (random < 0) return outcome;
  }

  return outcomes[0];
};


export const generateDelivery = () => {
  const outcome = getRandomOutcome();

  if (outcome.wicket) {
    return {
      runs: 0,
      extras: 0,
      extraType: "NONE",
      isWicket: true,
      wicketType: ["BOWLED", "CAUGHT", "LBW", "STUMPED"][
        Math.floor(Math.random() * 4)
      ],
    };
  }

  // Small chance of a wide
  if (Math.random() < 0.04) {
    return {
      runs: 0,
      extras: 1,
      extraType: "WIDE",
      isWicket: false,
      wicketType: null,
    };
  }

  // Small chance of a no-ball
  if (Math.random() < 0.02) {
    return {
      runs: 0,
      extras: 1,
      extraType: "NO_BALL",
      isWicket: false,
      wicketType: null,
    };
  }

  return {
    runs: outcome.runs,
    extras: 0,
    extraType: "NONE",
    isWicket: false,
    wicketType: null,
  };
};

