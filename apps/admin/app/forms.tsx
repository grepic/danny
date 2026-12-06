'use client';
import { startTransition, useActionState, type FormEvent, type ReactNode } from 'react';

type State = { error?: string; ok?: string } | undefined;

/**
 * Server-action form with status messages. By default React resets uncontrolled fields after an action;
 * `keepValues` submits manually so long forms (e.g. the price table) never lose typed data on a validation error.
 */
export function ActionForm({ action, children, className, encType, keepValues }: { action: (s: State, fd: FormData) => Promise<State>; children: ReactNode; className?: string; encType?: 'multipart/form-data'; keepValues?: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const onSubmit = keepValues
    ? (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }
    : undefined;
  return (
    <form {...(keepValues ? { onSubmit } : { action: formAction })} className={className} encType={encType} aria-busy={pending}>
      {children}
      <p role="status" aria-live="polite" className={state?.error ? 'msg msg--err' : state?.ok ? 'msg msg--ok' : 'msg'}>
        {pending ? 'Working…' : state?.error ?? state?.ok ?? ''}
      </p>
    </form>
  );
}
