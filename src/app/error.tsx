'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="wrap">
      <div className="gone" role="alert">
        <h1>Something went wrong</h1>
        <p className="muted">Nothing was changed. Try again in a moment.</p>
        <button className="btn btn-secondary" type="button" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
