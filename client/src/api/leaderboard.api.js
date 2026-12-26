import api from './api';

export const getLeaderboard = async (matchId) => {
  const { data } = await api.get(`/matches/${matchId}/leaderboard`);
  return data.data; // Array<{ rank, userId, name, points, predictions }>
};
