
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/api.utils.js";


// Layer 1: Quick fallback / obvious bad words (English + Hinglish common abuse)
const abusiveWords = [
  "fuck", "fucking", "fucker", "shit", "bitch", "bastard", "asshole",
  "dick", "pussy", "cunt", "motherfucker", "slut", "whore", "retard",
  "idiot", "moron", "scam", "kill yourself", "kys",
  // Common Hinglish / Indian cricket chat abuse
  "bc", "mc", "bhenchod", "madarchod", "chutiya", "gandu", "harami",
  "kutta", "kamina", "saala", "randi", "bhosdike", "lodu", "chodu"
];

const containsAbusiveContent = (text) => {
  const normalizedText = text.toLowerCase();

  return abusiveWords.some((word) =>
    normalizedText.includes(word)
  );
};


export const sendChatMessageService = async (matchId, userId, text) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, status: true },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  if (match.status !== "LIVE") {
    throw new ApiError(400, "Chat is available only during live matches");
  }

  if (containsAbusiveContent(text)) {
    throw new ApiError(422, "Inappropriate message content");
  }

  const isAbusive = await moderateWithAI(text);

  if (isAbusive) {
    throw new ApiError(422, "Inappropriate message content");
  }

  const message = await prisma.$transaction(async (tx) => {
    // Lock user row to prevent concurrent requests bypassing the limit
    await tx.$queryRaw`
      SELECT id FROM "User"
      WHERE id = ${userId}::uuid
      FOR UPDATE
    `;

    const recentMessages = await tx.chatMessage.count({
      where: {
        userId,
        matchId,
        createdAt: {
          gte: new Date(Date.now() - 10_000),
        },
      },
    });

    if (recentMessages >= 5) {
      throw new ApiError(429, "Message limit exceeded. Try again later.");
    }

    return tx.chatMessage.create({
      data: {
        matchId,
        userId,
        text,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  });

  return message;
};

// layer -2 for detective abusive chat
const moderateWithAI = async (text) => {
  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `
                You are a chat moderation system.
                Detect abusive, hateful, threatening, sexually explicit
                or harassing messages.
                Return ONLY JSON:
                {"isAbusive": true} or {"isAbusive": false}.
              `,
            },
            {
              role: "user",
              content: text,
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Groq moderation request failed");
    }

    const result = await response.json();
    const content = result.choices[0].message.content;
    const moderation = JSON.parse(content);

    if (typeof moderation.isAbusive !== "boolean") {
      throw new Error("Invalid moderation response");
    }

    return moderation.isAbusive;
  } catch (error) {
    console.error("AI moderation error:", error);
    throw new ApiError(503, "Message moderation is temporarily unavailable");
  }
};

// for chat history load 
export const getChatHistoryService = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ApiError(404, "Match not found");
  }

  const messages = await prisma.chatMessage.findMany({
    where: { matchId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      user: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return messages.reverse();
};