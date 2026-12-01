'use client';
import { useId, useState } from 'react';

type Option = { value: string; label: string };

/** One multiple-choice question with feedback for every answer. */
export function Quiz({ question, options, answer, feedback }: { question: string; options: Option[]; answer: string; feedback: Record<string, string> }) {
  const [picked, setPicked] = useState<string | null>(null);
  const name = useId();
  return (
    <form className="quiz" onSubmit={(e) => e.preventDefault()}>
      <fieldset>
        <legend>{question}</legend>
        {options.map((o) => (
          <label key={o.value} className={picked === o.value ? (o.value === answer ? 'is-right' : 'is-wrong') : undefined}>
            <input type="radio" name={name} value={o.value} checked={picked === o.value} onChange={() => setPicked(o.value)} /> {o.label}
          </label>
        ))}
      </fieldset>
      <p className="feedback" aria-live="polite">{picked ? feedback[picked] : ''}</p>
    </form>
  );
}
