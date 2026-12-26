import { MapPin, Wifi, WifiOff } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import TeamAvatar from '../common/TeamAvatar';
import {
  formatOvers,
  calcRunRate,
  calcRequiredRate,
  getBallBadge,
  computePlayerStats,
} from '../../utils/cricket.utils';
import { WS_STATUS } from '../../services/websocket.events';
import './Scoreboard.css';

export default function Scoreboard({ match, balls, wsStatus }) {
  const inningsList = match.innings || [];
  const currentInnings =
    inningsList.find((i) => i.inningsNumber === match.currentInnings) ||
    inningsList[inningsList.length - 1] ||
    null;

  const firstInnings = inningsList.find((i) => i.inningsNumber === 1) || null;
  const isSecondInnings = currentInnings?.inningsNumber === 2 && firstInnings;
  const target = isSecondInnings ? firstInnings.totalRuns + 1 : null;
  const legalBallsLeft = currentInnings
    ? Math.max(0, match.oversLimit * 6 - (currentInnings.legalBalls || 0))
    : 0;

  const currentInningsBalls = currentInnings
    ? balls.filter((b) => b.inningsId === currentInnings.id)
    : [];

  const { batters, bowlers } = computePlayerStats(currentInningsBalls);
  const strikerStat = currentInnings?.striker
    ? batters[currentInnings.striker]
    : null;
  const nonStrikerStat = currentInnings?.nonStriker
    ? batters[currentInnings.nonStriker]
    : null;
  const bowlerStat = currentInnings?.currentBowler
    ? bowlers[currentInnings.currentBowler]
    : null;

  const recentBalls = currentInningsBalls.slice(-12);

  const wsLabel =
    wsStatus === WS_STATUS.CONNECTED
      ? 'Live Feed'
      : wsStatus === WS_STATUS.RECONNECTING
        ? 'Reconnecting...'
        : wsStatus === WS_STATUS.CONNECTING
          ? 'Connecting...'
          : match.status === 'LIVE'
            ? 'Disconnected'
            : 'Feed Idle';

  return (
    <section className={`scoreboard ${match.status === 'LIVE' ? 'live' : ''}`}>
      <div className="sb-header">
        <div className="sb-header-left">
          <StatusBadge status={match.status} />
          <span className="sb-venue">
            {match.matchType} · {match.oversLimit} ov
          </span>
          <span className="sb-venue">
            <MapPin size={13} />
            {match.venue}
          </span>
        </div>

        <span className={`ws-pill ${wsStatus || 'idle'}`}>
          {wsStatus === WS_STATUS.DISCONNECTED ? (
            <WifiOff size={12} />
          ) : (
            <Wifi size={12} />
          )}
          {wsLabel}
        </span>
      </div>

      <div className="sb-body">
        <div className="sb-teams-strip">
          <div className="sb-matchup">
            <TeamAvatar shortCode={match.teamAShort} size="sm" />
            <span className="sb-matchup-title">{match.teamA}</span>
            <span className="sb-vs">vs</span>
            <span className="sb-matchup-title">{match.teamB}</span>
            <TeamAvatar shortCode={match.teamBShort} size="sm" />
          </div>
        </div>

        {match.resultText && (
          <div className="sb-result-banner">{match.resultText}</div>
        )}

        {currentInnings ? (
          <div className="sb-score-main">
            <span className="sb-batting-label">
              Innings {currentInnings.inningsNumber} · {currentInnings.battingTeam} Batting
            </span>
            <div className="sb-score-line">
              <span className="sb-big-score mono">
                {currentInnings.totalRuns}/{currentInnings.wickets}
              </span>
              <span className="sb-overs mono">
                ({formatOvers(currentInnings.legalBalls)} / {match.oversLimit} ov)
              </span>
            </div>

            <div className="sb-rates">
              <span className="sb-rate-chip">
                CRR
                <strong className="mono">
                  {calcRunRate(currentInnings.totalRuns, currentInnings.legalBalls)}
                </strong>
              </span>

              {isSecondInnings && target && (
                <>
                  <span className="sb-rate-chip">
                    Target <strong className="mono">{target}</strong>
                  </span>
                  {match.status === 'LIVE' && (
                    <>
                      <span className="sb-rate-chip">
                        Need{' '}
                        <strong className="mono">
                          {Math.max(0, target - currentInnings.totalRuns)}
                        </strong>{' '}
                        off <strong className="mono">{legalBallsLeft}</strong>
                      </span>
                      <span className="sb-rate-chip">
                        RRR{' '}
                        <strong className="mono">
                          {calcRequiredRate(
                            target,
                            currentInnings.totalRuns,
                            legalBallsLeft
                          )}
                        </strong>
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            {isSecondInnings && firstInnings && (
              <p className="sb-prev-innings">
                1st Innings: {firstInnings.battingTeam}{' '}
                <strong className="mono">
                  {firstInnings.totalRuns}/{firstInnings.wickets}
                </strong>{' '}
                ({formatOvers(firstInnings.legalBalls)} ov)
              </p>
            )}
          </div>
        ) : (
          <p className="sb-prev-innings">
            Match has not started yet. Waiting for first innings.
          </p>
        )}

        {currentInnings && (
          <div className="sb-crease-grid">
            <div className="sb-player-card">
              <div>
                <p className="sb-player-role">Striker</p>
                <p className="sb-player-name">
                  <span className="striker-dot" aria-hidden="true" />
                  {currentInnings.striker || '—'}
                </p>
              </div>
              <span className="sb-player-stat mono">
                {strikerStat ? strikerStat.runs : 0}
                <span className="sb-player-sub">
                  ({strikerStat ? strikerStat.balls : 0})
                </span>
              </span>
            </div>

            <div className="sb-player-card">
              <div>
                <p className="sb-player-role">Non-Striker</p>
                <p className="sb-player-name">
                  {currentInnings.nonStriker || '—'}
                </p>
              </div>
              <span className="sb-player-stat mono">
                {nonStrikerStat ? nonStrikerStat.runs : 0}
                <span className="sb-player-sub">
                  ({nonStrikerStat ? nonStrikerStat.balls : 0})
                </span>
              </span>
            </div>

            <div className="sb-player-card">
              <div>
                <p className="sb-player-role">Bowler</p>
                <p className="sb-player-name">
                  {currentInnings.currentBowler || '—'}
                </p>
              </div>
              <span className="sb-player-stat mono">
                {bowlerStat
                  ? `${bowlerStat.wickets}-${bowlerStat.runs}`
                  : '0-0'}
                <span className="sb-player-sub">
                  ({formatOvers(bowlerStat?.legalBalls || 0)})
                </span>
              </span>
            </div>
          </div>
        )}

        {recentBalls.length > 0 && (
          <div className="sb-recent-overs">
            <span className="sb-recent-label">Recent Deliveries</span>
            <div className="sb-balls-strip">
              {recentBalls.map((ball) => {
                const badge = getBallBadge(ball);
                return (
                  <span
                    key={ball.id || ball.seq}
                    className={`ball-chip mono ${badge.variant}`}
                    title={`Over ${ball.overNumber}.${ball.ballInOver} — ${ball.batter} vs ${ball.bowler}`}
                  >
                    {badge.label}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
