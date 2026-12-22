
const squads = {
  INDIA: {
    teamName: "India",

    battingOrder: [
      "Aarav Sharma",
      "Rohan Verma",
      "Dev Malhotra",
      "Kabir Singh",
      "Arjun Mehta",
      "Vihaan Patel",
      "Ishaan Rao",
      "Aditya Nair",
      "Reyansh Kumar",
      "Krish Joshi",
      "Yash Thakur",
    ],

    bowlers: [
      "Arjun Mehta",
      "Vihaan Patel",
      "Ishaan Rao",
      "Aditya Nair",
      "Yash Thakur",
    ],
  },

  AUSTRALIA: {
    teamName: "Australia",

    battingOrder: [
      "Oliver Smith",
      "Jack Wilson",
      "Liam Brown",
      "Noah Taylor",
      "Ethan Davis",
      "Lucas Martin",
      "Mason Clark",
      "Leo Walker",
      "Henry Hall",
      "Oscar Allen",
      "James Young",
    ],

    bowlers: [
      "Liam Brown",
      "Ethan Davis",
      "Mason Clark",
      "Leo Walker",
      "Oscar Allen",
    ],
  },
};

// Normalize team names and short codes.
export const getSquad = (teamName) => {
  const normalized = teamName.trim().toUpperCase();

  if (normalized === "IND" || normalized === "INDIA") {
    return squads.INDIA;
  }

  if (
    normalized === "AUS" ||
    normalized === "AUSTRALIA"
  ) {
    return squads.AUSTRALIA;
  }

  return null;
};

export default squads;
