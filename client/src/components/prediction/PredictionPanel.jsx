import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Target, Lock, Timer, CheckCircle2 } from 'lucide-react';
import {
  placePrediction,
  clearPredictionFeedback,
} from '../../features/predictions/predictionSlice';
import { PREDICTION_BUCKETS, getBucketLabel } from '../../utils/cricket.utils';
import ErrorMessage from '../common/ErrorMessage';
import './PredictionPanel.css';

export default function PredictionPanel({ match }) {
  const [selectedBucket, setSelectedBucket] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const { sessionPredictions, submitting, error, lastSuccess } = useSelector(
    (state) => state.predictions
  );

  const currentInnings = match.innings?.find(
    (i) => i.inningsNumber === match.currentInnings
  );

  const openUntil = currentInnings?.predictionOpenUntil
    ? new Date(currentInnings.predictionOpenUntil).getTime()
    : 0;
  const targetOver = currentInnings?.predictionOverNumber || null;

  useEffect(() => {
    const updateTimer = () => {
      if (!openUntil) {
        setSecondsLeft(0);
        return;
      }
      const remaining = Math.max(0, Math.ceil((openUntil - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [openUntil]);

  useEffect(() => {
    return () => {
      dispatch(clearPredictionFeedback());
    };
  }, [dispatch, match.id]);

  const isWindowOpen =
    match.status === 'LIVE' &&
    currentInnings?.status === 'LIVE' &&
    secondsLeft > 0 &&
    currentInnings?.legalBalls % 6 === 0;

  const matchSessionPreds = sessionPredictions.filter(
    (p) => p.matchId === match.id
  );

  const alreadyPredictedForOver =
    targetOver &&
    matchSessionPreds.some(
      (p) =>
        p.inningsNumber === currentInnings?.inningsNumber &&
        p.overNumber === targetOver
    );

  const handleSubmit = async () => {
    if (!selectedBucket || !isWindowOpen || alreadyPredictedForOver) return;
    const res = await dispatch(
      placePrediction({ matchId: match.id, bucket: selectedBucket })
    );
    if (placePrediction.fulfilled.match(res)) {
      setSelectedBucket(null);
    }
  };

  return (
    <section className="pred-card">
      <div className="pred-header">
        <h3 className="pred-title">
          <Target size={17} color="var(--accent-live)" />
          Over Prediction
        </h3>

        {isWindowOpen ? (
          <span className="pred-timer open mono">
            <Timer size={13} />
            Over {targetOver} · {secondsLeft}s
          </span>
        ) : (
          <span className="pred-timer closed">
            <Lock size={12} />
            Locked
          </span>
        )}
      </div>

      <p className="pred-sub">
        {isWindowOpen
          ? `Predict how many runs will be scored in Over ${targetOver}. Exact hit earns 10 pts, adjacent bucket earns 3 pts.`
          : 'Predictions open for 10 seconds at the end of each over during a live match.'}
      </p>

      {!isAuthenticated ? (
        <div className="pred-auth-note">
          <Link to="/login">Sign in</Link> to submit predictions and climb the
          match leaderboard.
        </div>
      ) : (
        <>
          {error && <ErrorMessage compact message={error} />}
          {lastSuccess && (
            <div className="pred-success">
              <CheckCircle2 size={16} />
              <span>{lastSuccess}</span>
            </div>
          )}

          <div className="pred-buckets">
            {PREDICTION_BUCKETS.map((b) => {
              const isSelected = selectedBucket === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  disabled={!isWindowOpen || submitting || alreadyPredictedForOver}
                  className={`pred-bucket-btn ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedBucket(b.key)}
                >
                  <span className="pred-bucket-label mono">{b.label}</span>
                  <span className="pred-bucket-desc">{b.description}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pred-submit-btn"
            disabled={
              !isWindowOpen ||
              !selectedBucket ||
              submitting ||
              alreadyPredictedForOver
            }
            onClick={handleSubmit}
          >
            {alreadyPredictedForOver
              ? 'Prediction Locked for This Over'
              : submitting
                ? 'Locking Prediction...'
                : 'Lock Prediction'}
          </button>
        </>
      )}

      {matchSessionPreds.length > 0 && (
        <div className="pred-history">
          <span className="pred-history-title">Submitted This Session</span>
          {matchSessionPreds.map((pred) => (
            <div key={pred.id} className="pred-history-item">
              <span className="mono">
                Inn {pred.inningsNumber} · Ov {pred.overNumber}
              </span>
              <strong>{getBucketLabel(pred.bucket)}</strong>
            </div>
          ))}
          <span className="pred-history-note">
            Final settled points appear automatically in the Leaderboard tab.
          </span>
        </div>
      )}
    </section>
  );
}
