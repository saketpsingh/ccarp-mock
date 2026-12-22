// Question palette: Current / Answered / Not Answered (visited) / Not Visited, + bookmark star.
export const PALETTE_LEGEND = [
  ['Current', 'ring-2 ring-indigo-500 border-indigo-500'],
  ['Answered', 'bg-green-500 text-white border-green-600'],
  ['Not Answered', 'bg-amber-400 text-slate-900 border-amber-500'],
  ['Not Visited', 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600'],
];

export default function Palette({ questions, current, answers, visited, bookmarks, onJump }) {
  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
        {questions.map((q, i) => {
          let state = 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600';
          if (answers[q.id]) state = 'bg-green-500 text-white border-green-600';
          else if (visited[q.id]) state = 'bg-amber-400 text-slate-900 border-amber-500';
          return (
            <button
              key={q.id}
              onClick={() => onJump(i)}
              title={`Question ${i + 1}`}
              className={`relative rounded border py-1.5 text-xs font-medium ${state} ${i === current ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-800' : ''}`}
            >
              {i + 1}
              {bookmarks.has(q.id) && <span className="absolute -right-1 -top-1.5 text-[11px] leading-none text-yellow-500">★</span>}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-1 text-xs">
        {PALETTE_LEGEND.map(([label, cls]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-3 rounded border ${cls}`} /> {label}
          </li>
        ))}
        <li className="flex items-center gap-1.5"><span className="text-yellow-500">★</span> Bookmarked</li>
      </ul>
    </div>
  );
}
