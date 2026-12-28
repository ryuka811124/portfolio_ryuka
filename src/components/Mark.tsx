/** The RYUKA mark: a drop of water whose highlight is the slit of a dragon's eye. */
export const DROP = "M32 3C32 3 54 27.5 54 41.2A22 22 0 0 1 10 41.2C10 27.5 32 3 32 3Z";
export const SLIT = "M32 21C35.4 28.6 37 34.6 37 40.4C37 46.6 35.2 51.6 32 56.4C28.8 51.6 27 46.6 27 40.4C27 34.6 28.6 28.6 32 21Z";

export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 66" aria-hidden="true" focusable="false">
      <path fill="currentColor" fillRule="evenodd" d={DROP + SLIT} />
    </svg>
  );
}
