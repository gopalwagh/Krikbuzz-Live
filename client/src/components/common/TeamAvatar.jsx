import { getTeamColor } from '../../utils/cricket.utils';
import './TeamAvatar.css';

export default function TeamAvatar({ shortCode, size = 'md' }) {
  const code = (shortCode || 'TM').slice(0, 3).toUpperCase();
  const bg = getTeamColor(code);

  return (
    <span
      className={`team-avatar ${size}`}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}
