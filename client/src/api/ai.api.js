import api from './api';

export const getCommentaries = async (matchId) => {
  const { data } = await api.get(`/matches/${matchId}/commentaries`);
  return data.data; // Commentary[]
};

export const askMatch = async (matchId, question) => {
  const { data } = await api.post(`/matches/${matchId}/ask`, { question });
  return data.data; // { answer, intent?, data? }
};
