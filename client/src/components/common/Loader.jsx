import './Loader.css';

export default function Loader({ size = 'md', label = 'Loading...', fullPage = false }) {
  return (
    <div className={`loader-wrap ${fullPage ? 'full-page' : ''}`} role="status">
      <div className={`loader-spinner ${size}`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </div>
  );
}
