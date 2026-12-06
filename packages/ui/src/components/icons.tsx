import type { BrandId } from '@destin/core';

export function Arrow({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M4 12 12 4M6 4h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ExternalMark() {
  return <span className="ext" aria-hidden="true">↗</span>;
}

/** Brand marks reproduced from the supplied logo SVGs (assets/brand/logo-mark-*.svg). */
export function BrandMark({ brand, size = 40 }: { brand: BrandId; size?: number }) {
  if (brand === 'aloha') {
    return (
      <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" focusable="false">
        <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="M10 26a16 16 0 0 1 32 0" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M8 30q9-8 18 0t18 0M8 37q9-8 18 0t18 0" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.3" />
        <circle cx="26" cy="13" r="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" focusable="false">
      <path d="M26 3 48 45 26 33 4 45Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M26 3v30M12 38l14-10 14 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ brand }: { brand: BrandId }) {
  return brand === 'aloha' ? (
    <span className="wordmark">
      <b>ALOHA</b>
      <small>PONTOON RENTALS</small>
    </span>
  ) : (
    <span className="wordmark">
      <b>RENT BOATS</b>
      <small>DESTIN FLORIDA</small>
    </span>
  );
}
