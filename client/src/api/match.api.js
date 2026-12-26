import api from './api';

export const getAllMatches = async () => {
  const { data } = await api.get('/matches');
  return data.data; // Match[]
};

export const getMatchById = async (matchId) => {
  const { data } = await api.get(`/matches/${matchId}`);
  return data.data; // Match with full innings[]
};

export const getMatchBalls = async (matchId, since = 0) => {
  const { data } = await api.get(`/matches/${matchId}/balls`, {
    params: { since },
  });
  return data.data.balls; // Ball[]
};

export const createMatch = async (payload) => {
  const { data } = await api.post('/matches', payload);
  return data.data; // Match
};

export const startMatchSimulation = async (matchId) => {
  const { data } = await api.post(`/matches/${matchId}/simulate`);
  return data.data; // { matchId, status: 'SIMULATION_STARTED' }
};

export const stopMatchSimulation = async (matchId) => {
  const { data } = await api.post(`/matches/${matchId}/simulate/stop`);
  return data.data; // { matchId, status: 'SIMULATION_STOPPED' }
};
