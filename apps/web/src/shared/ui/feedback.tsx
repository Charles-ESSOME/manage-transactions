import { AlertIcon } from './icons';

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <section className="feedback feedback--error" role="alert">
      <span className="feedback__icon" aria-hidden="true"><AlertIcon size={16} /></span>
      <div><h2>Something went wrong</h2><p>{message}</p></div>
      {onRetry && <button className="button button--secondary" onClick={onRetry} type="button">Try again</button>}
    </section>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="skeleton-list" aria-label="Loading transactions" role="status">
      <span className="sr-only">Loading transactions…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div className="skeleton-row" key={index} aria-hidden="true">
          <i /><i /><i /><i /><i />
        </div>
      ))}
    </div>
  );
}
