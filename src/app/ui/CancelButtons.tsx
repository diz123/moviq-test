'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useFormStatus } from 'react-dom';

/** The confirm step's two actions; while the cancel runs, "Yes, cancel" shows "Cancelling" and "Keep my spot" is disabled. */
export function CancelButtons({ backHref, questionId }: { backHref: string; questionId: string }) {
  const { pending } = useFormStatus();

  // DESIGN.md, Inline confirm step: focus moves to the question.
  useEffect(() => {
    document.getElementById(questionId)?.focus();
  }, [questionId]);

  return (
    <>
      <button className="btn btn-danger" type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending && <span className="spinner" aria-hidden="true" />}
        {pending ? 'Cancelling' : 'Yes, cancel'}
      </button>
      {pending ? (
        <button className="btn btn-secondary" type="button" disabled>
          Keep my spot
        </button>
      ) : (
        <Link className="btn btn-secondary" href={backHref}>
          Keep my spot
        </Link>
      )}
    </>
  );
}
