import { AlertCircle, RefreshCw } from 'lucide-react';
import './ErrorMessage.css';

export default function ErrorMessage({
  title = 'Something went wrong',
  message = 'Unable to load data. Please try again.',
  onRetry,
  compact = false,
}) {
  if (compact) {
    return (
      <div className="error-box compact" role="alert">
        <AlertCircle size={16} className="error-box-icon" />
        <span className="error-box-msg">{message}</span>
      </div>
    );
  }

  return (
    <div className="error-box" role="alert">
      <AlertCircle size={24} className="error-box-icon" />
      <p className="error-box-title">{title}</p>
      <p className="error-box-msg">{message}</p>
      {onRetry && (
        <button type="button" className="error-box-retry" onClick={onRetry}>
          <RefreshCw size={14} />
          Try again
        </button>
      )}
    </div>
  );
}
