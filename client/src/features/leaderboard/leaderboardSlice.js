import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getLeaderboard } from '../../api/leaderboard.api';

const normalizeArg = (arg) =>
  typeof arg === 'string'
    ? { matchId: arg, force: false }
    : { matchId: arg?.matchId, force: Boolean(arg?.force) };

export const fetchLeaderboard = createAsyncThunk(
  'leaderboard/fetch',
  async (arg, { rejectWithValue }) => {
    const { matchId } = normalizeArg(arg);
    try {
      const entries = await getLeaderboard(matchId);
      return { matchId, entries };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
  {
    condition: (arg, { getState }) => {
      const { matchId, force } = normalizeArg(arg);
      if (!matchId) return false;
      const { leaderboard } = getState();
      if (leaderboard.loading && leaderboard.loadingMatchId === matchId) {
        return false;
      }
      if (
        !force &&
        leaderboard.matchId === matchId &&
        !leaderboard.stale &&
        !leaderboard.error
      ) {
        return false;
      }
      return true;
    },
  }
);

const initialState = {
  matchId: null,
  loadingMatchId: null,
  entries: [],
  stale: true,
  loading: false,
  error: null,
};

const leaderboardSlice = createSlice({
  name: 'leaderboard',
  initialState,
  reducers: {
    clearLeaderboard(state) {
      state.matchId = null;
      state.loadingMatchId = null;
      state.entries = [];
      state.stale = true;
      state.error = null;
    },
    markLeaderboardStale(state, action) {
      if (!action.payload || state.matchId === action.payload) {
        state.stale = true;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaderboard.pending, (state, action) => {
        const { matchId } = normalizeArg(action.meta.arg);
        state.loading = true;
        state.loadingMatchId = matchId;
        state.error = null;
      })
      .addCase(fetchLeaderboard.fulfilled, (state, action) => {
        state.loading = false;
        state.loadingMatchId = null;
        state.matchId = action.payload.matchId;
        state.entries = action.payload.entries || [];
        state.stale = false;
      })
      .addCase(fetchLeaderboard.rejected, (state, action) => {
        state.loading = false;
        state.loadingMatchId = null;
        state.error = action.payload || 'Failed to load leaderboard';
      });
  },
});

export const { clearLeaderboard, markLeaderboardStale } =
  leaderboardSlice.actions;

export default leaderboardSlice.reducer;
