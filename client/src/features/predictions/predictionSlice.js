import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { submitPrediction as submitPredictionApi } from '../../api/prediction.api';

export const placePrediction = createAsyncThunk(
  'predictions/submit',
  async ({ matchId, bucket }, { rejectWithValue }) => {
    try {
      return await submitPredictionApi(matchId, bucket);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  // Backend does not expose GET /predictions, so track predictions made during this session
  sessionPredictions: [],
  submitting: false,
  error: null,
  lastSuccess: null,
};

const predictionSlice = createSlice({
  name: 'predictions',
  initialState,
  reducers: {
    clearPredictionFeedback(state) {
      state.error = null;
      state.lastSuccess = null;
    },
    resetSessionPredictions(state) {
      state.sessionPredictions = [];
      state.error = null;
      state.lastSuccess = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(placePrediction.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.lastSuccess = null;
      })
      .addCase(placePrediction.fulfilled, (state, action) => {
        state.submitting = false;
        const pred = action.payload;
        if (pred) {
          state.sessionPredictions.unshift(pred);
          state.lastSuccess = `Prediction locked for Over ${pred.overNumber}`;
        }
      })
      .addCase(placePrediction.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload || 'Failed to submit prediction';
      });
  },
});

export const { clearPredictionFeedback, resetSessionPredictions } =
  predictionSlice.actions;

export default predictionSlice.reducer;
