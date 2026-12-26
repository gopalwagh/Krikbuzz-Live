import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowLeft,
  MessageSquareText,
  Clock,
  BarChart3,
  Trophy,
  Sparkles,
  Target,
  MessageCircle,
} from 'lucide-react';
import {
  fetchMatchDetail,
  clearActiveMatch,
} from '../../features/matches/matchSlice';
import { clearChat } from '../../features/chat/chatSlice';
import { clearLeaderboard } from '../../features/leaderboard/leaderboardSlice';
import useMatchWebSocket from '../../hooks/useMatchWebSocket';
import Scoreboard from '../../components/scoreboard/Scoreboard';
import MatchStats from '../../components/scoreboard/MatchStats';
import BallTimeline from '../../components/commentary/BallTimeline';
import CommentaryFeed from '../../components/commentary/CommentaryFeed';
import PredictionPanel from '../../components/prediction/PredictionPanel';
import FanChat from '../../components/chat/FanChat';
import AskMatchPanel from '../../components/ai/AskMatchPanel';
import MatchLeaderboard from '../../components/match/MatchLeaderboard';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import './LiveMatch.css';

const TABS = [
  { key: 'commentary', label: 'Commentary', icon: MessageSquareText },
  { key: 'timeline', label: 'Timeline', icon: Clock },
  { key: 'stats', label: 'Stats', icon: BarChart3 },
  { key: 'ask', label: 'Ask AI', icon: Sparkles },
  { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
];

export default function LiveMatch() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('commentary');
  const [sideTab, setSideTab] = useState('predict');

  const dispatch = useDispatch();
  const {
    activeMatch,
    balls,
    commentaries,
    lastSeq,
    loadingDetail,
    detailError,
  } = useSelector((state) => state.matches);

  useEffect(() => {
    if (id) {
      dispatch(fetchMatchDetail(id));
    }
    return () => {
      dispatch(clearActiveMatch());
      dispatch(clearChat());
      dispatch(clearLeaderboard());
    };
  }, [dispatch, id]);

  const isLoadedForThisMatch = Boolean(activeMatch && activeMatch.id === id);

  const wsStatus = useMatchWebSocket(id, lastSeq, isLoadedForThisMatch, {
    isLeaderboardVisible: activeTab === 'leaderboard',
  });

  if (loadingDetail && !isLoadedForThisMatch) {
    return (
      <div className="container">
        <Loader fullPage label="Loading live match centre..." />
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="container" style={{ maxWidth: 600 }}>
        <Link to="/" className="live-back-link" style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} /> Back to Matches
        </Link>
        <ErrorMessage
          title="Could not load match"
          message={detailError}
          onRetry={() => dispatch(fetchMatchDetail(id))}
        />
      </div>
    );
  }

  if (!isLoadedForThisMatch) {
    return null;
  }

  return (
    <div className="container live-page">
      <Link to="/" className="live-back-link">
        <ArrowLeft size={16} />
        Back to Matches
      </Link>

      <Scoreboard match={activeMatch} balls={balls} wsStatus={wsStatus} />

      <div className="live-layout">
        <div className="live-primary">
          <div className="live-tabs" role="tablist" aria-label="Match sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  className={`live-tab ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  <Icon size={15} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="live-tab-panel">
            <div className={activeTab === 'commentary' ? '' : 'tab-hidden'}>
              <CommentaryFeed balls={balls} commentaries={commentaries} />
            </div>
            <div className={activeTab === 'timeline' ? '' : 'tab-hidden'}>
              <BallTimeline balls={balls} />
            </div>
            <div className={activeTab === 'stats' ? '' : 'tab-hidden'}>
              <MatchStats match={activeMatch} balls={balls} />
            </div>
            <div className={activeTab === 'ask' ? '' : 'tab-hidden'}>
              <AskMatchPanel matchId={activeMatch.id} />
            </div>
            <div className={activeTab === 'leaderboard' ? '' : 'tab-hidden'}>
              <MatchLeaderboard
                matchId={activeMatch.id}
                isVisible={activeTab === 'leaderboard'}
              />
            </div>
          </div>
        </div>

        <aside className="live-sidebar">
          <div className="live-tabs" role="tablist" aria-label="Fan zone">
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'predict'}
              className={`live-tab ${sideTab === 'predict' ? 'active' : ''}`}
              onClick={() => setSideTab('predict')}
            >
              <Target size={15} />
              Predict Over
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'chat'}
              className={`live-tab ${sideTab === 'chat' ? 'active' : ''}`}
              onClick={() => setSideTab('chat')}
            >
              <MessageCircle size={15} />
              Fan Chat
            </button>
          </div>

          <div className={sideTab === 'predict' ? '' : 'tab-hidden'}>
            <PredictionPanel match={activeMatch} />
          </div>
          <div className={sideTab === 'chat' ? '' : 'tab-hidden'}>
            <FanChat match={activeMatch} isVisible={sideTab === 'chat'} />
          </div>
        </aside>
      </div>
    </div>
  );
}
