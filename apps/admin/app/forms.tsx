'use client';
import { useActionState, type ReactNode } from 'react';

type State = { error?: string; ok?: string } | undefined;

export function ActionForm({ action, children, className, encType }: { action: (s: State, fd: FormData) => Promise<State>; children: ReactNode; className?: string; encType?: 'multipart/form-data' }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className} encType={encType} aria-busy={pending}>
      {children}
      <p role="status" aria-live="polite" className={state?.error ? 'msg msg--err' : state?.ok ? 'msg msg--ok' : 'msg'}>
        {pending ? 'Working…' : state?.error ?? state?.ok ?? ''}
      </p>
    </form>
  );
}
