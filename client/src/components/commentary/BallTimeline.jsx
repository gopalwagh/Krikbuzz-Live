import { Clock } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import { groupBallsByOver, getBallBadge } from '../../utils/cricket.utils';
import './BallTimeline.css';

export default function BallTimeline({ balls }) {
  if (!balls?.length) {
    return (
      <EmptyState
        icon={Clock}
        title="No deliveries yet"
        description="Over-by-over ball timeline will stream here live."
      />
    );
  }

  const overs = groupBallsByOver(balls);

  return (
    <div className="timeline-list">
      {overs.map((over) => (
        <div key={`${over.inningsId}-${over.overNumber}`} className="over-group">
          <div className="over-group-header">
            <span className="over-group-title mono">Over {over.overNumber}</span>
            <span className="over-group-summary mono">
              {over.runs} run{over.runs === 1 ? '' : 's'}
              {over.wickets > 0
                ? ` · ${over.wickets} wkt${over.wickets === 1 ? '' : 's'}`
                : ''}
            </span>
          </div>
          <div className="over-balls-row">
            {over.balls.map((ball) => {
              const badge = getBallBadge(ball);
              return (
                <span
                  key={ball.id || ball.seq}
                  className={`ball-chip mono ${badge.variant}`}
                  title={`${ball.overNumber}.${ball.ballInOver}: ${ball.bowler} to ${ball.batter}`}
                >
                  {badge.label}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
