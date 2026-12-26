import api from './api';

export const getChatHistory = async (matchId) => {
  const { data } = await api.get(`/matches/${matchId}/chat`);
  return data.data; // ChatMessage[]
};

export const sendChatMessage = async (matchId, text) => {
  const { data } = await api.post(`/matches/${matchId}/chat`, { text });
  return data.data; // ChatMessage
};
