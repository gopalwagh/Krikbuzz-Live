const matchClients = new Map();

export const addClient = (matchId, ws) => {
  if (!matchClients.has(matchId)) {
    matchClients.set(matchId, new Set());
  }

  const client = {
    ws,
    replaying: true,
    buffer: [],
    lastSeq: 0,
  };

  matchClients.get(matchId).add(client);

  return client;
};

export const removeClient = (matchId, client) => {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  clients.delete(client);

  if (clients.size === 0) {
    matchClients.delete(matchId);
  }
};

export const sendEvent = (client, event) => {
  if (client.ws.readyState !== 1) return;

  if (event.seq <= client.lastSeq) return;

  client.ws.send(JSON.stringify(event));
  client.lastSeq = event.seq;
};

export const broadcastToMatch = (matchId, event) => {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  for (const client of clients) {
    if (client.ws.readyState !== 1) continue;

    if (client.replaying) {
      client.buffer.push(event);
    } else {
      sendEvent(client, event);
    }
  }
};

export const finishReplay = (client) => {
  client.buffer.sort((a, b) => a.seq - b.seq);

  for (const event of client.buffer) {
    sendEvent(client, event);
  }

  client.buffer = [];
  client.replaying = false;
};