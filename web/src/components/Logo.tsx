/**
 * A clay savings pot (matir bank) with a coin going in, and the forecast line across it.
 * The same drawing as `app/icon.svg`. Its colours are fixed, so it looks alike in both themes.
 */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="15" fill="#24593f" />
      <path
        fill="#f2b84b"
        d="M20.5 21a11.5 11.5 0 0 1 23 0z"
      />
      <path
        fill="#ffffff"
        d="M21 25h22c7.5 2 12.6 6.5 13 12-12 0-16 8.5-27 8.5-8 0-12-2.5-20.4-2.8-.4-1.4-.6-2.6-.6-3.7 0-6.5 5-11.8 13-14z"
      />
      <path
        fill="#a5d4ba"
        d="M56 41c-10 .5-15 8.5-27 8.5-7.5 0-12-2.3-18.6-2.8 1.6 2.8 3.9 5.2 6.8 7.1.8.5 1.6.7 2.5.7h24.6c.9 0 1.7-.2 2.5-.7C52 50.5 55.5 46 56 41z"
      />
    </svg>
  );
}
