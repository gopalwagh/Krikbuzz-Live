import { WebSocketServer } from "ws";
import prisma from "../config/prisma.js";

import {
  addClient,
  removeClient,
  sendEvent,
  finishReplay,
} from "./websocket.manager.js";

export const initializeWebSocket = (server) => {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
  });

  wss.on("connection", async (ws, req) => {
    let matchId;
    let client;

    try {
      const url = new URL(req.url, "http://localhost");

      matchId = url.searchParams.get("matchId");
      const sinceParam = url.searchParams.get("since") ?? "0";
      const since = Number(sinceParam);

      if (
        !matchId ||
        !/^\d+$/.test(sinceParam) ||
        !Number.isSafeInteger(since) ||
        since < 0
      ) {
        ws.close(1008, "Invalid connection parameters");
        return;
      }

      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });

      if (!match) {
        ws.close(1008, "Match not found");
        return;
      }

      // Subscribe first. New events are buffered during replay.
      client = addClient(matchId, ws);
      client.lastSeq = since;

      ws.on("close", () => {
        removeClient(matchId, client);
      });

      ws.on("error", () => {
        removeClient(matchId, client);
      });

      const missedBalls = await prisma.ball.findMany({
        where: {
          matchId,
          seq: { gt: since },
        },
        orderBy: { seq: "asc" },
      });

      // Replay missed deliveries in sequence order.
      for (const ball of missedBalls) {
        if (ws.readyState !== 1) return;

        sendEvent(client, {
          type: "ball",
          seq: ball.seq,
          data: ball,
        });
      }

      // Flush events received while replay was running.
      finishReplay(client);
    } catch (error) {
      console.error("WebSocket connection error:", error);

      if (client && matchId) {
        removeClient(matchId, client);
      }

      if (ws.readyState === 1) {
        ws.close(1011, "Internal server error");
      }
    }
  });

  return wss;
};