import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ShieldCheck,
  Plus,
  Play,
  Square,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  fetchMatches,
  createNewMatch,
  startSimulationThunk,
  stopSimulationThunk,
  clearAdminError,
} from '../../features/matches/matchSlice';
import StatusBadge from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import ConfirmModal from '../../components/common/ConfirmModal';
import './Admin.css';

const DEFAULT_FORM = {
  teamA: 'India',
  teamB: 'Australia',
  teamAShort: 'IND',
  teamBShort: 'AUS',
  venue: 'Wankhede Stadium, Mumbai',
  matchType: 'T20',
  oversLimit: 5,
};

export default function Admin() {
  const dispatch = useDispatch();
  const {
    items,
    loadingList,
    listError,
    adminActionLoading,
    adminActionError,
    simulatingIds,
  } = useSelector((state) => state.matches);

  const [form, setForm] = useState(DEFAULT_FORM);
  const [toasts, setToasts] = useState([]);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    dispatch(fetchMatches());
    return () => {
      dispatch(clearAdminError());
    };
  }, [dispatch]);

  const pushToast = (type, message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      teamAShort: form.teamAShort.trim().toUpperCase(),
      teamBShort: form.teamBShort.trim().toUpperCase(),
      oversLimit: Number(form.oversLimit),
    };
    const res = await dispatch(createNewMatch(payload));
    if (createNewMatch.fulfilled.match(res)) {
      pushToast('success', `Match created: ${res.payload.teamA} vs ${res.payload.teamB}`);
    } else {
      pushToast('error', res.payload || 'Failed to create match');
    }
  };

  const executeSimulationAction = async () => {
    if (!confirmAction) return;
    const { type, match } = confirmAction;
    setConfirmAction(null);

    if (type === 'start') {
      const res = await dispatch(startSimulationThunk(match.id));
      if (startSimulationThunk.fulfilled.match(res)) {
        pushToast('success', `Simulation started for ${match.teamA} vs ${match.teamB}`);
      } else {
        pushToast('error', res.payload || 'Could not start simulation');
      }
    } else {
      const res = await dispatch(stopSimulationThunk(match.id));
      if (stopSimulationThunk.fulfilled.match(res)) {
        pushToast('info', `Simulation stopped for ${match.teamA} vs ${match.teamB}`);
      } else {
        pushToast('error', res.payload || 'Could not stop simulation');
      }
    }
  };

  return (
    <div className="container admin-page">
      <div className="admin-header">
        <div className="admin-title-wrap">
          <h1 className="admin-title">
            <ShieldCheck size={24} color="var(--accent-live)" />
            Admin Dashboard
          </h1>
          <p className="admin-sub">
            Create matches and control live backend match simulation.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn ghost"
          onClick={() => dispatch(fetchMatches({ force: true }))}
          disabled={loadingList}
        >
          <RefreshCw size={14} />
          Refresh Matches
        </button>
      </div>

      {adminActionError && <ErrorMessage compact message={adminActionError} />}

      <div className="admin-grid">
        <section className="admin-card">
          <h2 className="admin-card-title">Create New Match</h2>
          <p className="admin-note">
            Note: The backend simulator currently has predefined squads for{' '}
            <strong>India (IND)</strong> and <strong>Australia (AUS)</strong>.
          </p>

          <form className="admin-form" onSubmit={handleCreateMatch}>
            <div className="admin-form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="teamA">
                  Team A
                </label>
                <input
                  id="teamA"
                  className="form-input"
                  value={form.teamA}
                  onChange={(e) => setForm({ ...form, teamA: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="teamAShort">
                  Short Code
                </label>
                <input
                  id="teamAShort"
                  className="form-input"
                  maxLength={5}
                  value={form.teamAShort}
                  onChange={(e) =>
                    setForm({ ...form, teamAShort: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="teamB">
                  Team B
                </label>
                <input
                  id="teamB"
                  className="form-input"
                  value={form.teamB}
                  onChange={(e) => setForm({ ...form, teamB: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="teamBShort">
                  Short Code
                </label>
                <input
                  id="teamBShort"
                  className="form-input"
                  maxLength={5}
                  value={form.teamBShort}
                  onChange={(e) =>
                    setForm({ ...form, teamBShort: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="venue">
                Venue
              </label>
              <input
                id="venue"
                className="form-input"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                required
              />
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="matchType">
                  Format
                </label>
                <select
                  id="matchType"
                  className="form-input"
                  value={form.matchType}
                  onChange={(e) =>
                    setForm({ ...form, matchType: e.target.value })
                  }
                >
                  <option value="T20">T20</option>
                  <option value="ODI">ODI</option>
                  <option value="TEST">TEST</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="oversLimit">
                  Overs Limit
                </label>
                <input
                  id="oversLimit"
                  type="number"
                  min={1}
                  max={50}
                  className="form-input"
                  value={form.oversLimit}
                  onChange={(e) =>
                    setForm({ ...form, oversLimit: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="admin-btn primary"
              disabled={adminActionLoading}
            >
              <Plus size={16} />
              {adminActionLoading ? 'Creating...' : 'Create Match'}
            </button>
          </form>
        </section>

        <section className="admin-card">
          <h2 className="admin-card-title">Manage Matches & Simulation</h2>

          {loadingList && !items.length ? (
            <Loader size="sm" label="Loading matches..." />
          ) : listError ? (
            <ErrorMessage
              message={listError}
              onRetry={() => dispatch(fetchMatches({ force: true }))}
            />
          ) : !items.length ? (
            <EmptyState
              icon={ShieldCheck}
              title="No matches created yet"
              description="Use the form to create your first match."
            />
          ) : (
            <div className="admin-match-list">
              {items.map((match) => {
                const canSimulate =
                  match.status === 'SCHEDULED' || match.status === 'LIVE';
                const isRunning = Boolean(simulatingIds[match.id]);

                return (
                  <div key={match.id} className="admin-match-item">
                    <div className="admin-match-top">
                      <div>
                        <p className="admin-match-name">
                          {match.teamA} vs {match.teamB}
                        </p>
                        <p className="admin-match-meta">
                          {match.matchType} · {match.oversLimit} ov ·{' '}
                          {match.venue}
                        </p>
                      </div>
                      <StatusBadge status={match.status} />
                    </div>

                    <div className="admin-match-actions">
                      {canSimulate && (
                        <button
                          type="button"
                          className="admin-btn primary"
                          disabled={adminActionLoading}
                          onClick={() =>
                            setConfirmAction({ type: 'start', match })
                          }
                        >
                          <Play size={14} />
                          {isRunning ? 'Start / Resume' : 'Start Simulation'}
                        </button>
                      )}

                      {canSimulate && (
                        <button
                          type="button"
                          className="admin-btn stop"
                          disabled={adminActionLoading}
                          onClick={() =>
                            setConfirmAction({ type: 'stop', match })
                          }
                        >
                          <Square size={14} />
                          Stop Simulation
                        </button>
                      )}

                      <Link
                        to={`/matches/${match.id}`}
                        className="admin-btn ghost"
                      >
                        <ExternalLink size={14} />
                        Open Match
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'start'
            ? 'Start match simulation?'
            : 'Stop match simulation?'
        }
        description={
          confirmAction
            ? confirmAction.type === 'start'
              ? `This will run live ball-by-ball simulation for ${confirmAction.match.teamA} vs ${confirmAction.match.teamB}.`
              : `This will pause the active simulation loop for ${confirmAction.match.teamA} vs ${confirmAction.match.teamB}.`
            : ''
        }
        confirmLabel={
          confirmAction?.type === 'start' ? 'Start Simulation' : 'Stop'
        }
        variant={confirmAction?.type === 'stop' ? 'danger' : 'confirm'}
        loading={adminActionLoading}
        onConfirm={executeSimulationAction}
        onCancel={() => setConfirmAction(null)}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
