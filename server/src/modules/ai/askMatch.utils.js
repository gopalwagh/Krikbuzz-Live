const questionIntents = [
  {
    intent: "CURRENT_SCORE",
    keywords: ["score", "runs", "current total"],
  },
  {
    intent: "RUN_RATE",
    keywords: ["run rate", "rr"],
  },
  {
    intent: "TOP_SCORER",
    keywords: ["top scorer", "most runs", "highest scorer"],
  },
  {
    intent: "TOP_BOWLER",
    keywords: ["top bowler", "most wickets", "best bowler"],
  },
  {
    intent: "CURRENT_BATTERS",
    keywords: ["batting", "batsmen", "batter", "at crease"],
  },
  {
    intent: "WICKET_COUNT",
    keywords: ["wickets", "how many wickets"],
  },
  {
    intent: "LAST_OVER",
    keywords: ["last over", "previous over"],
  },
];

export const generateAskMatchAnswer = (result) => {
  const { intent, data } = result;

  if (!data) {
    return "There is not enough match data available to answer this question.";
  }

  switch (intent) {
    case "CURRENT_SCORE":
      return `${data.team} are currently at ${data.runs}/${data.wickets} in ${data.overs} overs, with a run rate of ${data.runRate}.`;

    case "RUN_RATE":
      return `The current run rate is ${data.runRate} runs per over.`;

    case "WICKET_COUNT":
      return `${data.wickets} wickets have fallen so far.`;

    case "CURRENT_BATTERS":
      return `Currently batting: ${data.striker || "Unknown"} and ${data.nonStriker || "Unknown"}.`;

    case "TOP_SCORER":
      return `${data.player} is the top scorer with ${data.runs} runs.`;

    case "TOP_BOWLER":
      return `${data.player} is the leading bowler with ${data.wickets} wickets, conceding ${data.runsConceded} runs.`;

    case "LAST_OVER":
      return `Over ${data.over} produced ${data.runs} runs and ${data.wickets} wickets.`;

    default:
      return "I can only answer questions about the available match data.";
  }
};

export const detectQuestionIntent = (question) => {
  const normalizedQuestion = question.toLowerCase().trim();

  return (
    questionIntents.find(({ keywords }) =>
      keywords.some((keyword) => {
        if (keyword.length <= 2) {
          return new RegExp(`\\b${keyword}\\b`, "i").test(normalizedQuestion);
        }

        return normalizedQuestion.includes(keyword);
      })
    )?.intent || null
  );
};