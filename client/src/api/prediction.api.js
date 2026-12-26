import api from './api';

export const submitPrediction = async (matchId, bucket) => {
  const { data } = await api.post(`/matches/${matchId}/predictions`, { bucket });
  return data.data; // Prediction
};
