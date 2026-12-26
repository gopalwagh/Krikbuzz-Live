import { Link } from 'react-router-dom';
import { MapPin, ArrowRight } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import TeamAvatar from '../common/TeamAvatar';
import { formatOvers } from '../../utils/cricket.utils';
import './MatchCard.css';

export default function MatchCard({ match }) {
  const inningsList = match.innings || [];

  const getTeamInnings = (teamName) =>
    inningsList.find(
      (inn) => inn.battingTeam?.toLowerCase() === teamName?.toLowerCase()
    );

  const teamAInnings = getTeamInnings(match.teamA);
  const teamBInnings = getTeamInnings(match.teamB);

  const isLive = match.status === 'LIVE';

  return (
    <article className={`match-card ${isLive ? 'live' : ''}`}>
      <div className="match-card-top">
        <StatusBadge status={match.status} />
        <span className="match-format">
          {match.matchType} · {match.oversLimit} ov
        </span>
      </div>

      <div className="match-teams">
        <div className="match-team-row">
          <div className="match-team-info">
            <TeamAvatar shortCode={match.teamAShort} size="sm" />
            <span className="match-team-name">{match.teamA}</span>
          </div>
          <div className="match-team-score">
            {teamAInnings ? (
              <>
                <span className="match-runs mono">
                  {teamAInnings.totalRuns}/{teamAInnings.wickets}
                </span>
                <span className="match-overs mono">
                  ({formatOvers(teamAInnings.legalBalls)})
                </span>
              </>
            ) : (
              <span className="match-yet-to-bat">
                {match.status === 'SCHEDULED' ? '—' : 'Yet to bat'}
              </span>
            )}
          </div>
        </div>

        <div className="match-team-row">
          <div className="match-team-info">
            <TeamAvatar shortCode={match.teamBShort} size="sm" />
            <span className="match-team-name">{match.teamB}</span>
          </div>
          <div className="match-team-score">
            {teamBInnings ? (
              <>
                <span className="match-runs mono">
                  {teamBInnings.totalRuns}/{teamBInnings.wickets}
                </span>
                <span className="match-overs mono">
                  ({formatOvers(teamBInnings.legalBalls)})
                </span>
              </>
            ) : (
              <span className="match-yet-to-bat">
                {match.status === 'SCHEDULED' ? '—' : 'Yet to bat'}
              </span>
            )}
          </div>
        </div>
      </div>

      {match.resultText && <p className="match-result">{match.resultText}</p>}

      <div className="match-meta">
        <MapPin size={14} aria-hidden="true" />
        <span>{match.venue}</span>
      </div>

      <Link to={`/matches/${match.id}`} className="match-card-cta">
        {isLive ? 'Watch Live Match' : 'View Match'}
        <ArrowRight size={15} />
      </Link>
    </article>
  );
}
