import { MessageSquareText } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import { getBallBadge } from '../../utils/cricket.utils';
import './CommentaryFeed.css';

export default function CommentaryFeed({ balls, commentaries }) {
  if (!balls?.length) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="Commentary awaiting first ball"
        description="Live AI ball-by-ball commentary will appear here as deliveries are bowled."
      />
    );
  }

  const orderedBalls = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="commentary-list">
      {orderedBalls.map((ball) => {
        const badge = getBallBadge(ball);
        const comm = commentaries?.[ball.id];

        return (
          <article key={ball.id || ball.seq} className="comm-item">
            <div className="comm-meta">
              <span className="comm-over mono">
                {ball.overNumber}.{ball.ballInOver}
              </span>
              <span className={`ball-chip mono ${badge.variant}`}>
                {badge.label}
              </span>
            </div>

            <div className="comm-content">
              <p className="comm-pair">
                {ball.bowler} to {ball.batter}
                {ball.isWicket && ball.wicketType
                  ? ` · ${ball.wicketType.replace('_', ' ')}`
                  : ''}
              </p>
              {comm?.content ? (
                <p className="comm-text">{comm.content}</p>
              ) : (
                <p className="comm-pending">Generating commentary...</p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
