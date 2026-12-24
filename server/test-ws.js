const ws = new WebSocket(
  "ws://localhost:5000/ws?matchId=demo&since=0"
);

ws.onopen = () => console.log("WebSocket Connected");

ws.onmessage = (event) => {
  console.log("Received:", JSON.parse(event.data));
};

ws.onerror = (error) => console.log("WebSocket Error:", error);

ws.onclose = (event) => console.log("Disconnected:", event.code);