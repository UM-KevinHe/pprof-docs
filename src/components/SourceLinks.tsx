import { generated, LANG_NAME, type Lang } from '@/lib/data';

type Src = { package: Lang; piece: string; repo: string; file: string; start: number; end: number | null; url: string; commit: string };

/** Where an algorithm lives in each package, located in the pinned commits when the site is built. */
export function SourceLinks({ slug }: { slug: string }) {
  const { sources } = generated<{ sources: Src[] }>(`algorithms/${slug}.json`);
  return (
    <div className="table-scroll wide">
      <table className="data">
        <thead><tr><th scope="col">Package</th><th scope="col">Piece</th><th scope="col">Source</th></tr></thead>
        <tbody>
          {sources.map((s) => (
            <tr key={s.url}>
              <td>{LANG_NAME[s.package]}</td>
              <td>{s.piece}</td>
              <td><a href={s.url}><code>{s.file.split('/').slice(-2).join('/')}</code></a> <span className="small">lines {s.start}{s.end ? `–${s.end}` : ''}, {s.repo} at {s.commit.slice(0, 7)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
