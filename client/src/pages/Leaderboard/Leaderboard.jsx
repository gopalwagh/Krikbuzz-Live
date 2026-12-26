import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Trophy } from 'lucide-react';
import { fetchMatches } from '../../features/matches/matchSlice';
import MatchLeaderboard from '../../components/match/MatchLeaderboard';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import './Leaderboard.css';

export default function Leaderboard() {
  const dispatch = useDispatch();
  const { items, loadingList, listError } = useSelector((state) => state.matches);
  const [selectedMatchId, setSelectedMatchId] = useState('');

  useEffect(() => {
    if (!items.length) {
      dispatch(fetchMatches());
    }
  }, [dispatch, items.length]);

  const activeMatchId =
    selectedMatchId ||
    (items.find((m) => m.status === 'LIVE') || items[0])?.id ||
    '';

  return (
    <div className="container lb-page">
      <div className="lb-page-header">
        <h1 className="lb-page-title">Prediction Leaderboard</h1>
        <p className="lb-page-desc">
          Select a match to view top predictors ranked by settled over points.
        </p>
      </div>

      {loadingList && !items.length ? (
        <Loader label="Loading matches..." />
      ) : listError ? (
        <ErrorMessage
          message={listError}
          onRetry={() => dispatch(fetchMatches({ force: true }))}
        />
      ) : !items.length ? (
        <EmptyState
          icon={Trophy}
          title="No matches available"
          description="Leaderboards will appear once matches are created."
        />
      ) : (
        <>
          <div className="lb-selector-row">
            <label htmlFor="lb-match-select" className="form-label">
              Select Match
            </label>
            <select
              id="lb-match-select"
              className="lb-select"
              value={activeMatchId}
              onChange={(e) => setSelectedMatchId(e.target.value)}
            >
              {items.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.teamA} vs {m.teamB} ({m.status}) — {m.venue}
                </option>
              ))}
            </select>
          </div>

          {activeMatchId && <MatchLeaderboard matchId={activeMatchId} />}
        </>
      )}
    </div>
  );
}
