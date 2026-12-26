import { WS_EVENTS, WS_STATUS } from './websocket.events';

const MAX_RECONNECT_DELAY = 15000;
const BASE_RECONNECT_DELAY = 1500;

const buildWsUrl = (matchId, since) => {
  const configured = import.meta.env?.VITE_WS_URL;
  if (configured) {
    const clean = configured.replace(/\/$/, '');
    const separator = clean.includes('?') ? '&' : '?';
    return `${clean}${separator}matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
};

class MatchWebSocketService {
  constructor() {
    this.ws = null;
    this.matchId = null;
    this.lastSeq = 0;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.manualClose = false;
    this.status = WS_STATUS.IDLE;
    this.listeners = new Map();
    this.statusListeners = new Set();
  }

  on(eventType, handler) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType).add(handler);
    return () => this.off(eventType, handler);
  }

  off(eventType, handler) {
    this.listeners.get(eventType)?.delete(handler);
  }

  onStatusChange(handler) {
    this.statusListeners.add(handler);
    handler(this.status);
    return () => this.statusListeners.delete(handler);
  }

  setStatus(nextStatus) {
    this.status = nextStatus;
    this.statusListeners.forEach((handler) => handler(nextStatus));
  }

  updateLastSeq(seq) {
    if (Number.isInteger(seq) && seq > this.lastSeq) {
      this.lastSeq = seq;
    }
  }

  connect(matchId, initialSince = 0) {
    if (!matchId) return;

    // Avoid opening duplicate connection for the same match
    if (
      this.matchId === matchId &&
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.disconnect();

    this.matchId = matchId;
    this.lastSeq = Number.isInteger(initialSince) && initialSince >= 0 ? initialSince : 0;
    this.manualClose = false;
    this.reconnectAttempts = 0;

    this.openSocket(false);
  }

  openSocket(isReconnect) {
    if (!this.matchId || this.manualClose) return;

    this.setStatus(isReconnect ? WS_STATUS.RECONNECTING : WS_STATUS.CONNECTING);

    const url = buildWsUrl(this.matchId, this.lastSeq);
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectAttempts = 0;
      this.setStatus(WS_STATUS.CONNECTED);
    };

    socket.onmessage = (event) => {
      if (this.ws !== socket) return;

      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      if (!payload || !payload.type) return;

      if (payload.type === WS_EVENTS.BALL) {
        const seq = Number.isInteger(payload.seq)
          ? payload.seq
          : payload.data?.seq;

        if (!Number.isInteger(seq) || seq <= this.lastSeq) {
          return; // Deduplicate / ignore stale ball events
        }
        this.lastSeq = seq;
      }

      const handlers = this.listeners.get(payload.type);
      if (handlers) {
        handlers.forEach((handler) => handler(payload));
      }
    };

    socket.onerror = () => {
      // onclose will handle reconnection
    };

    socket.onclose = (event) => {
      if (this.ws !== socket) return;
      this.ws = null;

      if (this.manualClose || event.code === 1008) {
        this.setStatus(WS_STATUS.DISCONNECTED);
        return;
      }

      this.setStatus(WS_STATUS.RECONNECTING);
      this.scheduleReconnect();
    };
  }

  scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    if (this.manualClose || !this.matchId) return;

    const delay = Math.min(
      BASE_RECONNECT_DELAY * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.openSocket(true);
    }, delay);
  }

  disconnect() {
    this.manualClose = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;

    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      try {
        socket.close(1000, 'Client disconnected');
      } catch {
        // Ignore close errors
      }
    }

    this.matchId = null;
    this.lastSeq = 0;
    this.reconnectAttempts = 0;
    this.setStatus(WS_STATUS.DISCONNECTED);
  }
}

export const matchWsService = new MatchWebSocketService();
export default matchWsService;
