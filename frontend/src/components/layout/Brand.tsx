import { Link } from "react-router";

/** A compact, overlapping DV, with the same slant as the full wordmark. */
export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label="DanceVision home" className={className}>
      <svg viewBox="0 0 72 36" fill="currentColor" className="block h-full w-auto" aria-hidden="true">
        <path fillRule="evenodd" d="M8 1h17C37 1 41 8 39 18S28 35 17 35H0L8 1Zm8 8-4.3 18h5.6c6.5 0 10.4-3.7 11.7-9.3C30.3 12 28 9 22.2 9Z" />
        <path d="M36 1h10.5l1.2 23L61 1h11L50.5 35H40.1Z" />
      </svg>
    </Link>
  );
}
