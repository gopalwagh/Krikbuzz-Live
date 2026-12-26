import { BarChart3 } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import { computePlayerStats, formatOvers } from '../../utils/cricket.utils';
import './MatchStats.css';

export default function MatchStats({ match, balls }) {
  const inningsList = match.innings || [];

  if (!balls?.length || !inningsList.length) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No match statistics yet"
        description="Batting and bowling figures appear automatically once deliveries are bowled."
      />
    );
  }

  return (
    <div className="stats-wrapper">
      {inningsList.map((inn) => {
        const innBalls = balls.filter((b) => b.inningsId === inn.id);
        if (!innBalls.length) return null;

        const { batters, bowlers } = computePlayerStats(innBalls);
        const batterRows = Object.values(batters);
        const bowlerRows = Object.values(bowlers);

        return (
          <div key={inn.id} className="stats-wrapper">
            <div className="stats-card">
              <div className="stats-card-header">
                Innings {inn.inningsNumber} Batting — {inn.battingTeam}
              </div>
              <div className="table-scroll">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th>Batter</th>
                      <th className="num">R</th>
                      <th className="num">B</th>
                      <th className="num">4s</th>
                      <th className="num">6s</th>
                      <th className="num">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batterRows.map((b) => {
                      const sr = b.balls
                        ? ((b.runs / b.balls) * 100).toFixed(1)
                        : '0.0';
                      return (
                        <tr key={b.name}>
                          <td className="stats-player-name">{b.name}</td>
                          <td className="num mono">
                            <strong>{b.runs}</strong>
                          </td>
                          <td className="num mono">{b.balls}</td>
                          <td className="num mono">{b.fours}</td>
                          <td className="num mono">{b.sixes}</td>
                          <td className="num mono">{sr}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stats-card">
              <div className="stats-card-header">
                Innings {inn.inningsNumber} Bowling — {inn.bowlingTeam}
              </div>
              <div className="table-scroll">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th>Bowler</th>
                      <th className="num">O</th>
                      <th className="num">R</th>
                      <th className="num">W</th>
                      <th className="num">Econ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bowlerRows.map((bw) => {
                      const econ = bw.legalBalls
                        ? (bw.runs / (bw.legalBalls / 6)).toFixed(2)
                        : '0.00';
                      return (
                        <tr key={bw.name}>
                          <td className="stats-player-name">{bw.name}</td>
                          <td className="num mono">
                            {formatOvers(bw.legalBalls)}
                          </td>
                          <td className="num mono">{bw.runs}</td>
                          <td className="num mono">
                            <strong>{bw.wickets}</strong>
                          </td>
                          <td className="num mono">{econ}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
