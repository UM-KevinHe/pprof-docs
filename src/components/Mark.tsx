/** The pprof mark: SerBIN's information matrix, three diagonal provider blocks and the dense border. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
      <rect className="diag" x="1.5" y="1.5" width="4" height="4" rx=".6" />
      <rect className="diag" x="6.5" y="6.5" width="4" height="4" rx=".6" />
      <rect className="diag" x="11.5" y="11.5" width="4" height="4" rx=".6" />
      <rect className="edge" x="17.5" y="1.5" width="5" height="21" rx=".8" />
      <rect className="edge" x="1.5" y="17.5" width="21" height="5" rx=".8" />
    </svg>
  );
}
