import "dotenv/config";
import { createServer } from "http";
import app from "./app.js";

import { initializeWebSocket } from "./websocket/websocket.server.js";

const PORT = process.env.PORT || 5000;

const server = createServer(app);

initializeWebSocket(server);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});