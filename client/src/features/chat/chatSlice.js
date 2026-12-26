import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getChatHistory, sendChatMessage } from '../../api/chat.api';

const normalizeArg = (arg) =>
  typeof arg === 'string'
    ? { matchId: arg, force: false }
    : { matchId: arg?.matchId, force: Boolean(arg?.force) };

export const fetchChatHistory = createAsyncThunk(
  'chat/fetchHistory',
  async (arg, { rejectWithValue }) => {
    const { matchId } = normalizeArg(arg);
    try {
      const messages = await getChatHistory(matchId);
      return { matchId, messages };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
  {
    condition: (arg, { getState }) => {
      const { matchId, force } = normalizeArg(arg);
      if (!matchId) return false;
      const { chat } = getState();
      if (chat.loading && chat.loadingMatchId === matchId) return false;
      if (!force && chat.loadedMatchId === matchId && !chat.loadError) {
        return false;
      }
      return true;
    },
  }
);

export const postChatMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ matchId, text }, { rejectWithValue }) => {
    try {
      return await sendChatMessage(matchId, text);
    } catch (error) {
      return rejectWithValue({
        message: error.message,
        status: error.status || 0,
      });
    }
  }
);

const initialState = {
  loadedMatchId: null,
  loadingMatchId: null,
  messages: [],
  loading: false,
  sending: false,
  loadError: null,
  sendError: null,
  sendErrorStatus: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    clearChat(state) {
      state.loadedMatchId = null;
      state.loadingMatchId = null;
      state.messages = [];
      state.loadError = null;
      state.sendError = null;
      state.sendErrorStatus = null;
    },
    clearChatSendError(state) {
      state.sendError = null;
      state.sendErrorStatus = null;
    },
    addLiveChatMessage(state, action) {
      const msg = action.payload;
      if (!msg || !msg.id) return;
      if (state.messages.some((m) => m.id === msg.id)) return;
      state.messages.push(msg);
      if (state.messages.length > 100) {
        state.messages = state.messages.slice(-100);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChatHistory.pending, (state, action) => {
        const { matchId } = normalizeArg(action.meta.arg);
        state.loading = true;
        state.loadingMatchId = matchId;
        state.loadError = null;
      })
      .addCase(fetchChatHistory.fulfilled, (state, action) => {
        state.loading = false;
        state.loadingMatchId = null;
        state.loadedMatchId = action.payload.matchId;
        state.messages = action.payload.messages || [];
      })
      .addCase(fetchChatHistory.rejected, (state, action) => {
        state.loading = false;
        state.loadingMatchId = null;
        state.loadError = action.payload || 'Failed to load chat';
      })
      .addCase(postChatMessage.pending, (state) => {
        state.sending = true;
        state.sendError = null;
        state.sendErrorStatus = null;
      })
      .addCase(postChatMessage.fulfilled, (state, action) => {
        state.sending = false;
        const msg = action.payload;
        if (msg && !state.messages.some((m) => m.id === msg.id)) {
          state.messages.push(msg);
        }
      })
      .addCase(postChatMessage.rejected, (state, action) => {
        state.sending = false;
        state.sendError = action.payload?.message || 'Failed to send message';
        state.sendErrorStatus = action.payload?.status || 0;
      });
  },
});

export const { clearChat, clearChatSendError, addLiveChatMessage } =
  chatSlice.actions;

export default chatSlice.reducer;
