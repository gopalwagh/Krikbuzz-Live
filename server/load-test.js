
import WebSocket from "ws";

const MATCH_ID = "cmy3etth6009o3gvd7zxhip9k";
const WS_BASE_URL = "wss://krikbuzz-live-d49k.onrender.com/ws";

const TOTAL_CLIENTS = 50;
const TEST_DURATION = 60_000;
const RECONNECT_DELAY = 1000;

const clients = [];
const eventStats = new Map();

let connectedClients = 0;
let connectionErrors = 0;
let totalMessages = 0;
let testRunning = true;

function connectClient(index) {
  return new Promise((resolve) => {
    const url = `${WS_BASE_URL}?matchId=${MATCH_ID}&since=0`;
    const ws = new WebSocket(url);

    const client = {
      index,
      ws,
      connected: false,
      receivedSeqs: new Set(),
    };

    clients.push(client);

    ws.on("open", () => {
      client.connected = true;
      connectedClients++;

      console.log(`Client ${index + 1} connected`);
      resolve(client);
    });

    ws.on("message", (rawData) => {
      if (!testRunning) return;

      try {
        const message = JSON.parse(rawData.toString());

        if (message.type !== "ball") return;

        const seq = Number(message.seq);

        if (!Number.isInteger(seq)) return;

        totalMessages++;
        client.receivedSeqs.add(seq);

        const now = Date.now();

        if (!eventStats.has(seq)) {
          eventStats.set(seq, {
            firstReceived: now,
            lastReceived: now,
            clients: new Set(),
          });
        }

        const stats = eventStats.get(seq);

        stats.lastReceived = now;
        stats.clients.add(index);
      } catch (error) {
        console.error(`Client ${index + 1}: Invalid message`);
      }
    });

    ws.on("error", (error) => {
      connectionErrors++;
      console.error(`Client ${index + 1} error:`, error.message);

      if (!client.connected) {
        resolve(client);
      }
    });

    ws.on("close", () => {
      if (client.connected) {
        client.connected = false;
        connectedClients--;
      }
    });

    setTimeout(() => resolve(client), 10_000);
  });
}

function getAverageDeliveries() {
  const counts = clients.map((client) => client.receivedSeqs.size);

  if (counts.length === 0) return 0;

  return counts.reduce((sum, count) => sum + count, 0) / counts.length;
}

function printReport(startTime) {
  const duration = (Date.now() - startTime) / 1000;

  const totalEvents = eventStats.size;

  const fullyReceived = [...eventStats.values()].filter(
    (event) => event.clients.size === TOTAL_CLIENTS
  ).length;

  const partiallyReceived = totalEvents - fullyReceived;

  const fanoutTimes = [...eventStats.values()].map(
    (event) => event.lastReceived - event.firstReceived
  );

  const averageFanout = fanoutTimes.length
    ? fanoutTimes.reduce((sum, value) => sum + value, 0) /
      fanoutTimes.length
    : 0;

  const maximumFanout = fanoutTimes.length
    ? Math.max(...fanoutTimes)
    : 0;

  const underOneSecond = fanoutTimes.filter(
    (time) => time < 1000
  ).length;

  console.log("\n========== LOAD TEST REPORT ==========");
  console.log(`Match ID: ${MATCH_ID}`);
  console.log(`Target clients: ${TOTAL_CLIENTS}`);
  console.log(`Clients connected at end: ${connectedClients}`);
  console.log(`Connection errors: ${connectionErrors}`);
  console.log(`Total messages received: ${totalMessages}`);
  console.log(`Unique ball events: ${totalEvents}`);
  console.log(`Events received by all 50 clients: ${fullyReceived}`);
  console.log(`Events missing for at least one client: ${partiallyReceived}`);
  console.log(`Average deliveries per client: ${getAverageDeliveries().toFixed(2)}`);
  console.log(`Test duration: ${duration.toFixed(1)} seconds`);

  console.log("\n---------- FANOUT SPREAD ----------");
  console.log(`Average fanout spread: ${averageFanout.toFixed(2)} ms`);
  console.log(`Maximum fanout spread: ${maximumFanout} ms`);
  console.log(`Events with spread under 1 second: ${underOneSecond}/${totalEvents}`);

  console.log("=====================================");
}

async function runLoadTest() {
  const startTime = Date.now();

  console.log(`Starting load test with ${TOTAL_CLIENTS} clients...\n`);

  for (let i = 0; i < TOTAL_CLIENTS; i++) {
    await connectClient(i);

    // Small delay to avoid opening all connections simultaneously.
    await new Promise((resolve) =>
      setTimeout(resolve, RECONNECT_DELAY)
    );
  }

  console.log("\nAll connection attempts completed.");
  console.log(`Currently connected: ${connectedClients}/${TOTAL_CLIENTS}`);
  console.log(`Collecting events for ${TEST_DURATION / 1000} seconds...\n`);

  await new Promise((resolve) => setTimeout(resolve, TEST_DURATION));

  testRunning = false;

  printReport(startTime);

  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.close();
    }
  }

  console.log("\nLoad test completed.");
}

runLoadTest().catch((error) => {
  console.error("Load test failed:", error);
  process.exitCode = 1;
});
