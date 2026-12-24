const matchClients = new Map();

export const addClient = (matchId, ws,since =0) => {
  if (!matchClients.has(matchId)) {
    matchClients.set(matchId, new Set());
  }

  const client = {
    ws,
    replaying: true,
    buffer: [],
    lastSeq: since,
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

  // Sequence handling only for ball events
  if (event.type === "ball") {
    if (!Number.isInteger(event.seq)) return;

    if (event.seq <= client.lastSeq) return;

    client.ws.send(JSON.stringify(event));
    client.lastSeq = event.seq;
    return;
  }

  // Chat and commentary events don't modify lastSeq
  client.ws.send(JSON.stringify(event));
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
  const bufferedEvents = [...client.buffer];

  try {
    const ballEvents = bufferedEvents
      .filter((event) => event.type === "ball")
      .sort((a, b) => a.seq - b.seq);

    for (const event of ballEvents) {
      sendEvent(client, event);
    }

    const otherEvents = bufferedEvents.filter(
      (event) => event.type !== "ball"
    );

    for (const event of otherEvents) {
      sendEvent(client, event);
    }
  } finally {
    client.buffer = [];
    client.replaying = false;
  }
};
