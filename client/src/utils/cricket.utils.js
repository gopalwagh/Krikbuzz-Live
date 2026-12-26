export const formatOvers = (legalBalls = 0) => {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  return `${Math.floor(safeBalls / 6)}.${safeBalls % 6}`;
};

export const calcRunRate = (totalRuns = 0, legalBalls = 0) => {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return (totalRuns / (legalBalls / 6)).toFixed(2);
};

export const calcRequiredRate = (target, currentRuns, legalBallsLeft) => {
  const needed = target - currentRuns;
  if (needed <= 0) return '0.00';
  if (!legalBallsLeft || legalBallsLeft <= 0) return '—';
  return (needed / (legalBallsLeft / 6)).toFixed(2);
};

export const getBallBadge = (ball) => {
  if (!ball) return { label: '·', variant: 'dot' };

  if (ball.isWicket) {
    return { label: 'W', variant: 'wicket' };
  }
  if (ball.extraType === 'WIDE') {
    return { label: ball.extras > 1 ? `${ball.extras}WD` : 'WD', variant: 'extra' };
  }
  if (ball.extraType === 'NO_BALL') {
    return {
      label: ball.batterRuns > 0 ? `${ball.totalRuns}NB` : 'NB',
      variant: 'extra',
    };
  }
  if (ball.extraType === 'BYE') {
    return { label: `${ball.extras}B`, variant: 'extra' };
  }
  if (ball.extraType === 'LEG_BYE') {
    return { label: `${ball.extras}LB`, variant: 'extra' };
  }
  if (ball.batterRuns === 6) {
    return { label: '6', variant: 'six' };
  }
  if (ball.batterRuns === 4) {
    return { label: '4', variant: 'four' };
  }
  if (ball.totalRuns === 0) {
    return { label: '0', variant: 'dot' };
  }
  return { label: String(ball.totalRuns), variant: 'run' };
};

export const formatTime = (isoString) => {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

export const formatRelativeDate = (isoString) => {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

export const PREDICTION_BUCKETS = [
  {
    key: 'LOW_0_5',
    label: '0–5 Runs',
    description: 'Tight over / wicket chance',
  },
  {
    key: 'MID_6_10',
    label: '6–10 Runs',
    description: 'Balanced scoring over',
  },
  {
    key: 'HIGH_11_PLUS',
    label: '11+ Runs',
    description: 'Big hitting over',
  },
];

export const getBucketLabel = (bucketKey) => {
  return (
    PREDICTION_BUCKETS.find((b) => b.key === bucketKey)?.label || bucketKey
  );
};

export const getTeamColor = (shortCode = '') => {
  const code = shortCode.toUpperCase();
  if (code === 'IND') return '#2563eb';
  if (code === 'AUS') return '#d97706';
  if (code === 'ENG') return '#dc2626';
  if (code === 'PAK') return '#16a34a';
  if (code === 'SA') return '#059669';
  if (code === 'NZ') return '#475569';
  if (code === 'WI') return '#9f1239';
  if (code === 'SL') return '#1d4ed8';
  return '#10b981';
};

export const computePlayerStats = (balls = []) => {
  const batters = {};
  const bowlers = {};

  for (const ball of balls) {
    // Batting stats
    if (!batters[ball.batter]) {
      batters[ball.batter] = { name: ball.batter, runs: 0, balls: 0, fours: 0, sixes: 0 };
    }
    batters[ball.batter].runs += ball.batterRuns || 0;
    if (ball.extraType !== 'WIDE') {
      batters[ball.batter].balls += 1;
    }
    if (ball.batterRuns === 4) batters[ball.batter].fours += 1;
    if (ball.batterRuns === 6) batters[ball.batter].sixes += 1;

    // Bowling stats
    if (!bowlers[ball.bowler]) {
      bowlers[ball.bowler] = { name: ball.bowler, legalBalls: 0, runs: 0, wickets: 0 };
    }
    if (ball.isLegal) {
      bowlers[ball.bowler].legalBalls += 1;
    }
    const bowlerRuns =
      (ball.totalRuns || 0) -
      (ball.extraType === 'BYE' || ball.extraType === 'LEG_BYE'
        ? ball.extras || 0
        : 0);
    bowlers[ball.bowler].runs += bowlerRuns;
    if (ball.isWicket && ball.wicketType !== 'RUN_OUT') {
      bowlers[ball.bowler].wickets += 1;
    }
  }

  return { batters, bowlers };
};

export const groupBallsByOver = (balls = []) => {
  const map = new Map();
  for (const ball of balls) {
    const key = `${ball.inningsId}-${ball.overNumber}`;
    if (!map.has(key)) {
      map.set(key, {
        inningsId: ball.inningsId,
        overNumber: ball.overNumber,
        balls: [],
        runs: 0,
        wickets: 0,
      });
    }
    const over = map.get(key);
    over.balls.push(ball);
    over.runs += ball.totalRuns || 0;
    if (ball.isWicket) over.wickets += 1;
  }
  return Array.from(map.values()).sort((a, b) => b.overNumber - a.overNumber);
};
