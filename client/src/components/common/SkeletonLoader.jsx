import './SkeletonLoader.css';

export function SkeletonBlock({ width = '100%', height = 16, radius = 6 }) {
  return (
    <div
      className="skeleton"
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="skeleton-row">
        <SkeletonBlock width="70px" height={20} radius={999} />
        <SkeletonBlock width="50px" height={16} />
      </div>
      <div className="skeleton-row">
        <SkeletonBlock width="55%" height={20} />
        <SkeletonBlock width="25%" height={20} />
      </div>
      <div className="skeleton-row">
        <SkeletonBlock width="50%" height={20} />
        <SkeletonBlock width="25%" height={20} />
      </div>
      <SkeletonBlock width="75%" height={14} />
      <SkeletonBlock width="100%" height={36} radius={8} />
    </div>
  );
}
