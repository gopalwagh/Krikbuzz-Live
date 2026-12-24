import prisma from "../../config/prisma.js";

import { ApiError } from "../../utils/api.utils.js";

const generateFallbackCommentary = (ball) => {
  if (ball.isWicket) {
    return `OUT! ${ball.dismissedBatter} is dismissed. ${ball.bowler} takes the wicket!`;
  }

  if (ball.extraType === "WIDE") {
    return `Wide ball! ${ball.totalRuns} extra runs added to the total.`;
  }

  if (ball.extraType === "NO_BALL") {
    return `No ball! ${ball.totalRuns} runs added to the total.`;
  }

  if (ball.batterRuns === 6) {
    return `SIX! ${ball.batter} smashes it over the boundary!`;
  }

  if (ball.batterRuns === 4) {
    return `FOUR! ${ball.batter} finds the boundary!`;
  }

  if (ball.totalRuns === 0) {
    return `Dot ball! ${ball.bowler} keeps ${ball.batter} quiet.`;
  }

  return `${ball.batter} scores ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"} off the delivery.`;
};

const generateAICommentary = async (ball) => {
  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model: process.env.GROQ_COMMENTARY_MODEL,
        temperature: 0.7,
        max_tokens: 80,
        messages: [
          {
            role: "system",
            content: `You are a cricket commentator.
              Generate one short, exciting English commentary line for the delivery.
              Use only the provided delivery data.
              Do not invent match situations, player emotions, or statistics.
              Return only the commentary sentence.`,
          },
          {
            role: "user",
            content: JSON.stringify({
              batter: ball.batter,
              bowler: ball.bowler,
              runs: ball.totalRuns,
              batterRuns: ball.batterRuns,
              extras: ball.extras,
              extraType: ball.extraType,
              isWicket: ball.isWicket,
              wicketType: ball.wicketType,
              dismissedBatter: ball.dismissedBatter,
              over: ball.overNumber,
              ball: ball.ballInOver,
            }),
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Groq API failed: ${response.status}`);
  }

  const result = await response.json();
  const commentary = result.choices?.[0]?.message?.content?.trim();

  if (!commentary) {
    throw new Error("Empty commentary response");
  }

  return commentary;
};

export const generateCommentary = async (ballId) => {
  try {
    const ball = await prisma.ball.findUnique({
      where: { id: ballId },
    });

    if (!ball) return null;

    let content;

    try {
      content = await generateAICommentary(ball);
    } catch (error) {
      console.error("Using fallback commentary:", error.message);
      content = generateFallbackCommentary(ball);
    }

    return await prisma.commentary.upsert({
      where: { ballId },
      update: {
        content,
        status: "COMPLETED",
      },
      create: {
        ballId,
        content,
        status: "COMPLETED",
      },
    });
  } catch (error) {
    console.error("Commentary generation failed:", error);
    return null;
  }
};

export const getCommentariesService = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  return prisma.commentary.findMany({
    where: {
      ball: { matchId },
    },
    include: {
      ball: {
        select: {
          seq: true,
          overNumber: true,
          ballInOver: true,
        },
      },
    },
    orderBy: {
      ball: { seq: "asc" },
    },
  });
};