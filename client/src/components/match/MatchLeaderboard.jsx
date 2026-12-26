import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Trophy, RefreshCw } from 'lucide-react';
import { fetchLeaderboard } from '../../features/leaderboard/leaderboardSlice';
import Loader from '../common/Loader';
import ErrorMessage from '../common/ErrorMessage';
import EmptyState from '../common/EmptyState';
import './MatchLeaderboard.css';

export default function MatchLeaderboard({ matchId, isVisible = true }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    entries,
    loading,
    error,
    matchId: loadedMatchId,
    stale,
  } = useSelector((state) => state.leaderboard);

  useEffect(() => {
    if (matchId && isVisible && (loadedMatchId !== matchId || stale)) {
      dispatch(fetchLeaderboard({ matchId }));
    }
  }, [dispatch, matchId, isVisible, loadedMatchId, stale]);

  const rows = loadedMatchId === matchId ? entries : [];

  return (
    <section className="lb-card">
      <div className="lb-header">
        <h3 className="lb-title">
          <Trophy size={16} color="var(--accent-amber)" />
          Match Leaderboard
        </h3>
        <button
          type="button"
          className="lb-refresh"
          onClick={() => dispatch(fetchLeaderboard({ matchId, force: true }))}
          disabled={loading}
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {loading && !rows.length ? (
        <Loader size="sm" label="Loading leaderboard..." />
      ) : error ? (
        <div style={{ padding: 14 }}>
          <ErrorMessage
            message={error}
            onRetry={() => dispatch(fetchLeaderboard({ matchId, force: true }))}
          />
        </div>
      ) : rows.length === 0 ? (
        <div style={{ padding: 16 }}>
          <EmptyState
            icon={Trophy}
            title="No settled predictions yet"
            description="Points appear after each completed over once fan predictions are settled."
          />
        </div>
      ) : (
        <div className="table-scroll">
          <table className="lb-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Fan</th>
                <th className="num">Preds</th>
                <th className="num">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isMe = user?.id && row.userId === user.id;
                const rankClass =
                  row.rank === 1
                    ? 'r1'
                    : row.rank === 2
                      ? 'r2'
                      : row.rank === 3
                        ? 'r3'
                        : '';
                return (
                  <tr key={row.userId} className={isMe ? 'lb-row-me' : ''}>
                    <td>
                      <span className={`rank-badge mono ${rankClass}`}>
                        {row.rank}
                      </span>
                    </td>
                    <td>
                      <strong>{row.name}</strong>
                      {isMe && <span className="lb-you-pill">You</span>}
                    </td>
                    <td className="num mono">{row.predictions}</td>
                    <td className="num mono">
                      <strong>{row.points}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
