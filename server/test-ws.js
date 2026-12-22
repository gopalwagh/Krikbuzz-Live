import WebSocket from "ws";

const MATCH_ID = "cmxyz7dm70002i0vdfszxp0mw";

const ws = new WebSocket(
  `ws://localhost:5000/ws?matchId=${MATCH_ID}&since=0`
);

ws.on("open", () => {
  console.log("CONNECTED SUCCESSFULLY");
});

ws.on("message", (data) => {
  console.log("BALL EVENT:", JSON.parse(data.toString()));
});

ws.on("error", (error) => {
  console.log("WEBSOCKET ERROR:", error.message);
});

ws.on("close", (code, reason) => {
  console.log("CONNECTION CLOSED:", code, reason.toString());
});