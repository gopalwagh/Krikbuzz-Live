import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
  getAllMatches,
  getMatchById,
  getMatchBalls,
  createMatch,
  startMatchSimulation,
  stopMatchSimulation,
} from '../../api/match.api';
import { getCommentaries } from '../../api/ai.api';

// Single-flight promise map so StrictMode double-mounts or simultaneous calls
// for the same matchId share one HTTP batch instead of duplicating requests.
const inFlightDetailPromises = new Map();

export const fetchMatches = createAsyncThunk(
  'matches/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      return await getAllMatches();
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
  {
    condition: (arg, { getState }) => {
      const force = arg?.force === true;
      const { matches } = getState();
      if (matches.loadingList) return false;
      if (
        !force &&
        matches.lastFetchedListAt &&
        Date.now() - matches.lastFetchedListAt < 15000
      ) {
        return false;
      }
      return true;
    },
  }
);

export const fetchMatchDetail = createAsyncThunk(
  'matches/fetchDetail',
  async (matchId, { rejectWithValue }) => {
    try {
      let promise = inFlightDetailPromises.get(matchId);
      if (!promise) {
        promise = Promise.all([
          getMatchById(matchId),
          getMatchBalls(matchId, 0),
          getCommentaries(matchId),
        ]).finally(() => {
          inFlightDetailPromises.delete(matchId);
        });
        inFlightDetailPromises.set(matchId, promise);
      }

      const [match, balls, commentaries] = await promise;
      return { match, balls, commentaries };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
  {
    condition: (matchId, { getState }) => {
      if (!matchId) return false;
      const { matches } = getState();
      if (matches.loadingDetail && matches.loadingDetailMatchId === matchId) {
        return false;
      }
      return true;
    },
  }
);

export const refreshMatchState = createAsyncThunk(
  'matches/refreshState',
  async (matchId, { rejectWithValue }) => {
    try {
      return await getMatchById(matchId);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
  {
    condition: (matchId, { getState }) => {
      if (!matchId) return false;
      const { matches } = getState();
      if (matches.refreshingState) return false;
      return true;
    },
  }
);

export const createNewMatch = createAsyncThunk(
  'matches/create',
  async (payload, { rejectWithValue }) => {
    try {
      return await createMatch(payload);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const startSimulationThunk = createAsyncThunk(
  'matches/startSimulation',
  async (matchId, { rejectWithValue }) => {
    try {
      return await startMatchSimulation(matchId);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const stopSimulationThunk = createAsyncThunk(
  'matches/stopSimulation',
  async (matchId, { rejectWithValue }) => {
    try {
      return await stopMatchSimulation(matchId);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const getRotationRuns = (ball) => {
  if (ball.extraType === 'WIDE') return ball.extras || 0;
  if (ball.extraType === 'NO_BALL') {
    return (ball.batterRuns || 0) + Math.max(0, (ball.extras || 0) - 1);
  }
  if (ball.extraType === 'BYE' || ball.extraType === 'LEG_BYE') {
    return ball.extras || 0;
  }
  return ball.batterRuns || 0;
};

const initialState = {
  items: [],
  loadingList: false,
  lastFetchedListAt: 0,
  listError: null,

  activeMatch: null,
  balls: [],
  commentaries: {}, // keyed by ballId -> commentary object
  lastSeq: 0,
  loadingDetail: false,
  loadingDetailMatchId: null,
  refreshingState: false,
  detailError: null,

  adminActionLoading: false,
  adminActionError: null,
  simulatingIds: {},
};

const matchSlice = createSlice({
  name: 'matches',
  initialState,
  reducers: {
    clearActiveMatch(state) {
      state.activeMatch = null;
      state.balls = [];
      state.commentaries = {};
      state.lastSeq = 0;
      state.detailError = null;
      state.loadingDetail = false;
      state.loadingDetailMatchId = null;
      state.refreshingState = false;
    },
    addLiveBall(state, action) {
      const ball = action.payload;
      if (!ball || !state.activeMatch || ball.matchId !== state.activeMatch.id) {
        return;
      }
      if (ball.seq <= state.lastSeq) return;
      if (state.balls.some((b) => b.seq === ball.seq)) return;

      state.balls.push(ball);
      state.lastSeq = ball.seq;

      if (!state.activeMatch.innings) {
        state.activeMatch.innings = [];
      }

      let innings = state.activeMatch.innings.find(
        (inn) => inn.id === ball.inningsId
      );

      // Handle innings transition (match start or 2nd innings start) directly from WS ball
      if (!innings) {
        const firstInnings = state.activeMatch.innings.find(
          (inn) => inn.inningsNumber === 1
        );
        const isSecond = Boolean(firstInnings);
        const inningsNumber = isSecond ? 2 : 1;
        const battingTeam = isSecond
          ? firstInnings.bowlingTeam
          : state.activeMatch.teamA;
        const bowlingTeam = isSecond
          ? firstInnings.battingTeam
          : state.activeMatch.teamB;

        if (firstInnings && firstInnings.status !== 'COMPLETED') {
          firstInnings.status = 'COMPLETED';
        }

        innings = {
          id: ball.inningsId,
          matchId: state.activeMatch.id,
          inningsNumber,
          battingTeam,
          bowlingTeam,
          totalRuns: 0,
          wickets: 0,
          legalBalls: 0,
          status: 'LIVE',
          striker: ball.batter,
          nonStriker: null,
          currentBowler: ball.bowler,
          predictionOpenUntil: null,
          predictionOverNumber: null,
        };
        state.activeMatch.innings.push(innings);
        state.activeMatch.status = 'LIVE';
        state.activeMatch.currentInnings = inningsNumber;
      }

      // Derive updated totals directly from WebSocket ball payload
      const updatedRuns = (innings.totalRuns || 0) + (ball.totalRuns || 0);
      const updatedLegalBalls =
        (innings.legalBalls || 0) + (ball.isLegal ? 1 : 0);
      const updatedWickets = (innings.wickets || 0) + (ball.isWicket ? 1 : 0);

      innings.totalRuns = updatedRuns;
      innings.legalBalls = updatedLegalBalls;
      innings.wickets = updatedWickets;

      const overCompleted = ball.isLegal && updatedLegalBalls % 6 === 0;
      const oversLimitBalls = (state.activeMatch.oversLimit || 20) * 6;
      const inningsCompleted =
        updatedWickets >= 10 || updatedLegalBalls >= oversLimitBalls;

      // Update striker, non-striker, and bowler using backend rotation rules
      let nextStriker = ball.batter;
      let nextNonStriker =
        innings.nonStriker && innings.nonStriker !== ball.batter
          ? innings.nonStriker
          : innings.striker && innings.striker !== ball.batter
            ? innings.striker
            : null;

      if (getRotationRuns(ball) % 2 === 1) {
        [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
      }

      if (ball.isWicket) {
        if (nextStriker === (ball.dismissedBatter || ball.batter)) {
          nextStriker = updatedWickets < 10 ? 'Incoming Batter' : null;
        } else {
          nextNonStriker = updatedWickets < 10 ? 'Incoming Batter' : null;
        }
      }

      if (overCompleted) {
        [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
      }

      innings.striker = nextStriker;
      innings.nonStriker = nextNonStriker;
      innings.currentBowler =
        overCompleted && !inningsCompleted ? 'Next Bowler' : ball.bowler;

      // Check 2nd innings target / match completion
      let matchCompleted = false;
      if (innings.inningsNumber === 2) {
        const firstInnings = state.activeMatch.innings.find(
          (inn) => inn.inningsNumber === 1
        );
        const targetReached =
          firstInnings && updatedRuns > firstInnings.totalRuns;

        if (targetReached || inningsCompleted) {
          matchCompleted = true;
          innings.status = 'COMPLETED';
          state.activeMatch.status = 'COMPLETED';

          if (firstInnings) {
            if (updatedRuns > firstInnings.totalRuns) {
              state.activeMatch.winner = innings.battingTeam;
              state.activeMatch.resultText = `${innings.battingTeam} won the match`;
            } else if (updatedRuns < firstInnings.totalRuns) {
              state.activeMatch.winner = innings.bowlingTeam;
              state.activeMatch.resultText = `${innings.bowlingTeam} won the match`;
            } else {
              state.activeMatch.winner = null;
              state.activeMatch.resultText = 'Match tied';
            }
          }
        }
      } else if (inningsCompleted) {
        innings.status = 'COMPLETED';
        state.activeMatch.currentInnings = 2;
      }

      // Sync prediction window state locally without polling GET /matches/:id
      if (overCompleted && !inningsCompleted && !matchCompleted) {
        innings.predictionOverNumber = Math.floor(updatedLegalBalls / 6) + 1;
        innings.predictionOpenUntil = new Date(
          Date.now() + 9500
        ).toISOString();
      } else {
        innings.predictionOpenUntil = null;
      }
    },
    upsertLiveCommentary(state, action) {
      const commentary = action.payload;
      if (!commentary || !commentary.ballId) return;
      state.commentaries[commentary.ballId] = {
        ...state.commentaries[commentary.ballId],
        ...commentary,
      };
    },
    clearAdminError(state) {
      state.adminActionError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // List
      .addCase(fetchMatches.pending, (state) => {
        state.loadingList = true;
        state.listError = null;
      })
      .addCase(fetchMatches.fulfilled, (state, action) => {
        state.loadingList = false;
        state.items = action.payload || [];
        state.lastFetchedListAt = Date.now();
      })
      .addCase(fetchMatches.rejected, (state, action) => {
        state.loadingList = false;
        state.listError = action.payload || 'Failed to load matches';
      })
      // Detail
      .addCase(fetchMatchDetail.pending, (state, action) => {
        state.loadingDetail = true;
        state.loadingDetailMatchId = action.meta.arg;
        state.detailError = null;
      })
      .addCase(fetchMatchDetail.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.loadingDetailMatchId = null;
        const { match, balls, commentaries } = action.payload;
        state.activeMatch = match;
        state.balls = balls || [];
        state.lastSeq = balls?.length
          ? Math.max(...balls.map((b) => b.seq))
          : 0;

        const map = {};
        for (const item of commentaries || []) {
          if (item.ballId) {
            map[item.ballId] = item;
          }
        }
        state.commentaries = map;
      })
      .addCase(fetchMatchDetail.rejected, (state, action) => {
        state.loadingDetail = false;
        state.loadingDetailMatchId = null;
        state.detailError = action.payload || 'Failed to load match details';
      })
      // Refresh match metadata/innings without clobbering newer WS ball counts
      .addCase(refreshMatchState.pending, (state) => {
        state.refreshingState = true;
      })
      .addCase(refreshMatchState.fulfilled, (state, action) => {
        state.refreshingState = false;
        const incoming = action.payload;
        if (!incoming || !state.activeMatch || incoming.id !== state.activeMatch.id) {
          return;
        }
        const mergedInnings = (incoming.innings || []).map((incInn) => {
          const currentBalls = state.balls.filter((b) => b.inningsId === incInn.id);
          if (!currentBalls.length) return incInn;

          const maxLocalRuns = currentBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);
          const maxLocalLegal = currentBalls.filter((b) => b.isLegal).length;
          const maxLocalWickets = currentBalls.filter((b) => b.isWicket).length;

          if (incInn.legalBalls < maxLocalLegal || incInn.totalRuns < maxLocalRuns) {
            return {
              ...incInn,
              totalRuns: maxLocalRuns,
              legalBalls: maxLocalLegal,
              wickets: maxLocalWickets,
            };
          }
          return incInn;
        });

        state.activeMatch = {
          ...incoming,
          innings: mergedInnings,
        };
      })
      .addCase(refreshMatchState.rejected, (state) => {
        state.refreshingState = false;
      })
      // Admin create match
      .addCase(createNewMatch.pending, (state) => {
        state.adminActionLoading = true;
        state.adminActionError = null;
      })
      .addCase(createNewMatch.fulfilled, (state, action) => {
        state.adminActionLoading = false;
        state.items.unshift({ ...action.payload, innings: [] });
      })
      .addCase(createNewMatch.rejected, (state, action) => {
        state.adminActionLoading = false;
        state.adminActionError = action.payload || 'Failed to create match';
      })
      // Admin simulate
      .addCase(startSimulationThunk.pending, (state) => {
        state.adminActionLoading = true;
        state.adminActionError = null;
      })
      .addCase(startSimulationThunk.fulfilled, (state, action) => {
        state.adminActionLoading = false;
        state.simulatingIds[action.payload.matchId] = true;
        const match = state.items.find((m) => m.id === action.payload.matchId);
        if (match && match.status === 'SCHEDULED') {
          match.status = 'LIVE';
        }
      })
      .addCase(startSimulationThunk.rejected, (state, action) => {
        state.adminActionLoading = false;
        state.adminActionError = action.payload || 'Failed to start simulation';
      })
      // Admin stop simulate
      .addCase(stopSimulationThunk.pending, (state) => {
        state.adminActionLoading = true;
        state.adminActionError = null;
      })
      .addCase(stopSimulationThunk.fulfilled, (state, action) => {
        state.adminActionLoading = false;
        delete state.simulatingIds[action.payload.matchId];
      })
      .addCase(stopSimulationThunk.rejected, (state, action) => {
        state.adminActionLoading = false;
        state.adminActionError = action.payload || 'Failed to stop simulation';
      });
  },
});

export const {
  clearActiveMatch,
  addLiveBall,
  upsertLiveCommentary,
  clearAdminError,
} = matchSlice.actions;

export default matchSlice.reducer;
