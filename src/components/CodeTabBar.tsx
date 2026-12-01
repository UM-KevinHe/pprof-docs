'use client';
import { useRef, type MouseEvent } from 'react';
import { LENS_NAME, useLens, type Lens } from './LensProvider';

export function CodeTabBar({ langs }: { langs: Lens[] }) {
  const { lens, setLens } = useLens();
  const ref = useRef<HTMLDivElement>(null);
  const copy = async (e: MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    const block = ref.current?.closest('[data-code]');
    const pre = block?.querySelector(`[data-lang="${lens}"] pre`) ?? block?.querySelector('pre');
    try { await navigator.clipboard.writeText(pre?.textContent ?? ''); btn.textContent = 'Copied'; }
    catch { btn.textContent = 'Select the code to copy it'; }
    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
  };
  return (
    <div className="code-head" ref={ref}>
      <div className="code-tabs" role="tablist" aria-label="Language">
        {langs.map((l) => <button key={l} type="button" role="tab" aria-selected={lens === l} onClick={() => setLens(l)}>{LENS_NAME[l]}</button>)}
      </div>
      <button className="copy" type="button" onClick={copy}>Copy</button>
    </div>
  );
}
