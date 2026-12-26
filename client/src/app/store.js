import { configureStore } from '@reduxjs/toolkit';
import authReducer, {
  setCredentials,
  clearCredentials,
} from '../features/auth/authSlice';
import matchReducer from '../features/matches/matchSlice';
import predictionReducer from '../features/predictions/predictionSlice';
import chatReducer from '../features/chat/chatSlice';
import leaderboardReducer from '../features/leaderboard/leaderboardSlice';
import { registerAuthCallbacks } from '../api/api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    matches: matchReducer,
    predictions: predictionReducer,
    chat: chatReducer,
    leaderboard: leaderboardReducer,
  },
});

registerAuthCallbacks({
  refreshed: (payload) => store.dispatch(setCredentials(payload)),
  failed: () => store.dispatch(clearCredentials()),
});

export default store;
