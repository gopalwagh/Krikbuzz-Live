import { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Radio, RefreshCw, CalendarDays } from 'lucide-react';
import { fetchMatches } from '../../features/matches/matchSlice';
import MatchCard from '../../components/match/MatchCard';
import { MatchCardSkeleton } from '../../components/common/SkeletonLoader';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import './Home.css';

const FILTERS = [
  { key: 'ALL', label: 'All Matches' },
  { key: 'LIVE', label: 'Live' },
  { key: 'SCHEDULED', label: 'Upcoming' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function Home() {
  const [filter, setFilter] = useState('ALL');
  const dispatch = useDispatch();
  const { items, loadingList, listError } = useSelector((state) => state.matches);

  useEffect(() => {
    dispatch(fetchMatches());
  }, [dispatch]);

  const grouped = useMemo(() => {
    const live = items.filter((m) => m.status === 'LIVE');
    const upcoming = items.filter((m) => m.status === 'SCHEDULED');
    const completed = items.filter(
      (m) => m.status === 'COMPLETED' || m.status === 'ABANDONED'
    );
    return { live, upcoming, completed };
  }, [items]);

  const visibleSections = useMemo(() => {
    const sections = [
      { key: 'LIVE', title: 'Live Matches', list: grouped.live },
      { key: 'SCHEDULED', title: 'Upcoming Matches', list: grouped.upcoming },
      { key: 'COMPLETED', title: 'Completed Matches', list: grouped.completed },
    ];
    if (filter === 'ALL') return sections.filter((s) => s.list.length > 0);
    return sections.filter((s) => s.key === filter);
  }, [filter, grouped]);

  return (
    <div className="container home-page">
      <section className="home-hero">
        <div>
          <span className="home-hero-eyebrow">
            <Radio size={14} />
            Real-Time Match Centre
          </span>
          <h1 className="home-hero-title">Live Cricket. Instant Insights.</h1>
          <p className="home-hero-desc">
            Follow ball-by-ball updates, AI commentary, over predictions, fan
            chat, and match analytics in one responsive dashboard.
          </p>
        </div>

        <div className="home-stats">
          <div className="home-stat-card">
            <div className="home-stat-num live mono">{grouped.live.length}</div>
            <div className="home-stat-label">Live</div>
          </div>
          <div className="home-stat-card">
            <div className="home-stat-num mono">{grouped.upcoming.length}</div>
            <div className="home-stat-label">Upcoming</div>
          </div>
          <div className="home-stat-card">
            <div className="home-stat-num mono">{grouped.completed.length}</div>
            <div className="home-stat-label">Completed</div>
          </div>
        </div>
      </section>

      <div className="filter-bar">
        <div className="filter-tabs" role="tablist" aria-label="Filter matches">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`filter-tab ${filter === f.key ? 'active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="refresh-btn"
          onClick={() => dispatch(fetchMatches({ force: true }))}
          disabled={loadingList}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {loadingList && !items.length ? (
        <div className="matches-grid">
          <MatchCardSkeleton />
          <MatchCardSkeleton />
          <MatchCardSkeleton />
        </div>
      ) : listError ? (
        <ErrorMessage
          title="Unable to load matches"
          message={listError}
          onRetry={() => dispatch(fetchMatches({ force: true }))}
        />
      ) : visibleSections.length === 0 ||
        visibleSections.every((s) => s.list.length === 0) ? (
        <EmptyState
          icon={CalendarDays}
          title="No matches found"
          description={
            filter === 'ALL'
              ? 'Matches will appear here once created by an admin.'
              : `There are currently no ${filter.toLowerCase()} matches.`
          }
        />
      ) : (
        visibleSections.map((section) => (
          <section key={section.key} className="matches-section">
            <h2 className="section-heading">
              {section.title}
              <span className="section-count mono">{section.list.length}</span>
            </h2>
            {section.list.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={`No ${section.title.toLowerCase()}`}
              />
            ) : (
              <div className="matches-grid">
                {section.list.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
}
