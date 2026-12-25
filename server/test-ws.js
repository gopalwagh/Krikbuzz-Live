const ws = new WebSocket(
  "ws://localhost:5000/ws?matchId=cmy2m1tvy0000tkvdfi7govd2&since=33"
);

ws.onopen = () => console.log("WebSocket Connected");

ws.onmessage = (event) => {
  console.log("Received:", JSON.parse(event.data));
};

ws.onerror = (error) => console.log("WebSocket Error:", error);

ws.onclose = (event) => console.log("Disconnected:", event.code);