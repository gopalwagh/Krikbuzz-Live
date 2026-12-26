import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import matchWsService from '../services/websocket.service';
import { WS_EVENTS, WS_STATUS } from '../services/websocket.events';
import {
  addLiveBall,
  upsertLiveCommentary,
} from '../features/matches/matchSlice';
import { addLiveChatMessage } from '../features/chat/chatSlice';
import {
  fetchLeaderboard,
  markLeaderboardStale,
} from '../features/leaderboard/leaderboardSlice';

export default function useMatchWebSocket(
  matchId,
  initialSeq,
  enabled,
  options = {}
) {
  const { isLeaderboardVisible = false } = options;
  const dispatch = useDispatch();
  const [wsStatus, setWsStatus] = useState(WS_STATUS.IDLE);

  const sessionPredictions = useSelector(
    (state) => state.predictions.sessionPredictions
  );

  // Keep latest values in refs synced via effects so WebSocket listeners
  // stay registered once and never re-subscribe on tab switches or state updates.
  const initialSeqRef = useRef(initialSeq);
  const isLeaderboardVisibleRef = useRef(isLeaderboardVisible);
  const sessionPredictionsRef = useRef(sessionPredictions);

  useEffect(() => {
    initialSeqRef.current = initialSeq;
  }, [initialSeq]);

  useEffect(() => {
    isLeaderboardVisibleRef.current = isLeaderboardVisible;
  }, [isLeaderboardVisible]);

  useEffect(() => {
    sessionPredictionsRef.current = sessionPredictions;
  }, [sessionPredictions]);

  useEffect(() => {
    if (!enabled || !matchId) {
      return undefined;
    }

    const unsubStatus = matchWsService.onStatusChange(setWsStatus);

    const unsubBall = matchWsService.on(WS_EVENTS.BALL, (payload) => {
      const ball = payload.data;
      if (!ball) return;

      dispatch(addLiveBall(ball));

      // Backend settles predictions inside createBallService when an over completes
      // (ball.isLegal && ball.ballInOver === 6). Mark leaderboard stale and only
      // fetch immediately if the user is viewing the leaderboard or predicted this over.
      if (ball.isLegal && ball.ballInOver === 6) {
        dispatch(markLeaderboardStale(matchId));

        const predictedThisOver = sessionPredictionsRef.current.some(
          (p) => p.matchId === matchId && p.overNumber === ball.overNumber
        );

        if (isLeaderboardVisibleRef.current || predictedThisOver) {
          dispatch(fetchLeaderboard({ matchId, force: true }));
        }
      }
    });

    const unsubCommentary = matchWsService.on(WS_EVENTS.COMMENTARY, (payload) => {
      if (payload.data) {
        dispatch(upsertLiveCommentary(payload.data));
      }
    });

    const unsubChat = matchWsService.on(WS_EVENTS.CHAT, (payload) => {
      if (payload.data) {
        dispatch(addLiveChatMessage(payload.data));
      }
    });

    matchWsService.connect(matchId, initialSeqRef.current);

    return () => {
      unsubStatus();
      unsubBall();
      unsubCommentary();
      unsubChat();
      matchWsService.disconnect();
    };
  }, [matchId, enabled, dispatch]);

  return wsStatus;
}
