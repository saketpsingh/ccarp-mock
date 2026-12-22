import { isCorrect } from '../lib/scoring.js';

const letter = (i) => String.fromCharCode(65 + i);

/**
 * Renders one question.
 *  - selection: array (option keys, or per-row choices for matrix)
 *  - locked: answer submitted -> show colours + feedback
 *  - onPick(key): single-answer: select & lock; multiple: toggle
 *  - onMatrix(rowIndex, choice), onSubmit()
 * Option letters shown are positional (they survive option randomisation); explanations are
 * attached to each option by its original key, so they stay correct after shuffling.
 */
export default function QuestionCard({ q, selection = [], locked, onPick, onMatrix, onSubmit, unanswered = false }) {
  const verdict = locked && !unanswered ? isCorrect(q, selection) : null;
  const ready = q.type === 'matrix' ? q.rows.every((_, i) => selection[i]) : selection.length > 0;
  const need = q.answers?.length || 0;

  return (
    <div className="space-y-4">
      <p className="whitespace-pre-line text-base leading-relaxed">{q.text}</p>

      {q.type === 'multiple' && !locked && (
        <p className="text-sm text-slate-500 dark:text-slate-400">Select {need} answers, then press “Submit answer”.</p>
      )}

      {q.type === 'matrix' ? (
        <div className="space-y-3">
          {q.rows.map((r, i) => {
            const chosen = selection[i];
            return (
              <div key={i} className="rounded-md border border-slate-200 p-3 dark:border-slate-700">
                <p className="mb-2 text-sm">{r.text}</p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o) => {
                    const isSel = chosen === o.key;
                    const isAns = locked && r.answer.toLowerCase() === o.key.toLowerCase();
                    let cls = 'border-slate-300 dark:border-slate-600';
                    if (isSel && !locked) cls = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950';
                    if (locked && isAns) cls = 'border-green-500 bg-green-50 dark:bg-green-950';
                    else if (locked && isSel) cls = 'border-red-500 bg-red-50 dark:bg-red-950';
                    return (
                      <button key={o.key} disabled={locked} onClick={() => onMatrix(i, o.key)} className={`rounded-md border px-3 py-1.5 text-sm ${cls}`}>
                        {o.text}
                      </button>
                    );
                  })}
                </div>
                {locked && r.reasoning && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{r.reasoning}</p>}
              </div>
            );
          })}
        </div>
      ) : (
        <ul className="space-y-2">
          {q.options.map((o, i) => {
            const isSel = selection.includes(o.key);
            const isAns = q.answers.includes(o.key);
            let cls = 'border-slate-300 hover:border-indigo-400 dark:border-slate-600';
            if (isSel && !locked) cls = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950';
            if (locked && isAns) cls = 'border-green-500 bg-green-50 dark:bg-green-950';
            else if (locked && isSel) cls = 'border-red-500 bg-red-50 dark:bg-red-950';
            const note = locked && q.optionNotes?.[o.key];
            return (
              <li key={o.key}>
                <button disabled={locked} onClick={() => onPick(o.key)} className={`flex w-full items-start gap-3 rounded-md border p-3 text-left text-sm ${cls}`}>
                  {q.type === 'multiple' ? (
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${isSel ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-400'}`}>{isSel ? '✓' : ''}</span>
                  ) : (
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${isSel ? 'border-indigo-600 bg-indigo-600' : 'border-slate-400'}`}>
                      {isSel && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                  )}
                  <span className="font-semibold">{letter(i)}.</span>
                  <span className="flex-1">
                    {o.text}
                    {note && (
                      <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                        <b>{isAns ? 'Correct' : 'Incorrect'}.</b> {note.text}
                      </span>
                    )}
                  </span>
                  {locked && isAns && <span className="text-green-600">✔</span>}
                  {locked && isSel && !isAns && <span className="text-red-600">✘</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!locked && (q.type === 'multiple' || q.type === 'matrix') && (
        <button className="btn-primary" disabled={!ready} onClick={onSubmit}>Submit answer</button>
      )}

      {locked && (
        <div className={`rounded-md border p-4 text-sm ${unanswered ? 'border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800' : verdict ? 'border-green-500 bg-green-50 dark:bg-green-950' : 'border-red-500 bg-red-50 dark:bg-red-950'}`}>
          <p className="mb-1 text-base font-semibold">{unanswered ? 'Not answered' : verdict ? '✔ Correct' : '✘ Incorrect'}</p>
          {q.type !== 'matrix' && (
            <>
              <p><b>Your answer:</b> {unanswered || !selection.length ? '—' : answerText(q, selection)}</p>
              <p><b>Correct answer:</b> {answerText(q, q.answers)}</p>
            </>
          )}
          {!q.optionNotes && q.explanation && (
            <p className="mt-2 whitespace-pre-line text-slate-700 dark:text-slate-300"><b>Explanation:</b> {q.explanation}</p>
          )}
        </div>
      )}
    </div>
  );
}

function answerText(q, keys) {
  return q.options
    .map((o, i) => [o, i])
    .filter(([o]) => keys.includes(o.key))
    .map(([o, i]) => `${letter(i)}. ${o.text}`)
    .join('  |  ');
}
