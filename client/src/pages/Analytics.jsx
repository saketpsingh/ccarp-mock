import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chart, registerables } from 'chart.js';
import { useTheme } from '../components/Theme.jsx';
import { getHistory } from '../lib/session.js';
import { categoryBreakdown } from './Result.jsx';

Chart.register(...registerables);

const COLORS = { c: '#22c55e', w: '#ef4444', u: '#94a3b8', accent: '#6366f1' };

function ChartBox({ title, type, data, options, height = 260 }) {
  const ref = useRef(null);
  const { dark } = useTheme();
  useEffect(() => {
    const fg = dark ? '#cbd5e1' : '#334155';
    const grid = dark ? '#334155' : '#e2e8f0';
    const scales = type === 'doughnut' ? {} : {
      x: { ticks: { color: fg }, grid: { color: grid } },
      y: { ticks: { color: fg }, grid: { color: grid }, beginAtZero: true, ...(options?.y || {}) },
    };
    const chart = new Chart(ref.current, {
      type,
      data,
      options: { responsive: true, maintainAspectRatio: false, scales, plugins: { legend: { display: type === 'doughnut', labels: { color: fg } } } },
    });
    return () => chart.destroy();
  }, [type, data, options, dark]);
  return (
    <div className="card">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <div style={{ height }}><canvas ref={ref} /></div>
    </div>
  );
}

export default function Analytics() {
  const { id } = useParams();
  const nav = useNavigate();
  const history = getHistory();
  const a = history.find((h) => h.id === id) || history[0];
  if (!a) return <p className="text-slate-500">No attempts yet. <Link className="text-indigo-600 underline" to="/">Start a test</Link></p>;

  const unanswered = a.total - a.attempted;
  const cats = categoryBreakdown(a.items);
  const catNames = Object.keys(cats);
  const chrono = [...history].reverse();

  const outcome = { labels: ['Correct', 'Wrong', 'Not answered'], datasets: [{ data: [a.correct, a.wrong, unanswered], backgroundColor: [COLORS.c, COLORS.w, COLORS.u], borderWidth: 0 }] };
  const accuracy = {
    labels: catNames,
    datasets: [{ label: 'Accuracy %', data: catNames.map((c) => (cats[c].attempted ? Math.round((cats[c].correct / cats[c].attempted) * 100) : 0)), backgroundColor: COLORS.accent }],
  };
  const timePer = {
    labels: a.items.map((_, i) => i + 1),
    datasets: [{ label: 'Seconds', data: a.items.map((it) => Math.round(it.t / 1000)), backgroundColor: a.items.map((it) => COLORS[it.out]) }],
  };
  const progress = {
    labels: chrono.map((h) => new Date(h.finishedAt).toLocaleDateString() + ' ' + new Date(h.finishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
    datasets: [{ label: 'Score %', data: chrono.map((h) => h.percent), borderColor: COLORS.accent, backgroundColor: COLORS.accent, tension: 0.25 }],
  };
  const pct = { y: { max: 100 } };

  return (
    <div className="space-y-4">
      <div className="space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <div className="flex items-center justify-between sm:contents">
          <h1 className="text-xl font-semibold">Analytics</h1>
          <Link className="btn-secondary !py-1 sm:order-last sm:ml-auto" to={`/result/${a.id}`}>Result</Link>
        </div>
        <select className="input !py-1 w-full min-w-0 sm:w-auto sm:max-w-[280px]" value={a.id} onChange={(e) => nav(`/analytics/${e.target.value}`)}>
          {history.map((h) => <option key={h.id} value={h.id}>{new Date(h.finishedAt).toLocaleString()} — {h.percent}%</option>)}
        </select>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ChartBox title="Outcome" type="doughnut" data={outcome} />
        <ChartBox title="Accuracy by category (of attempted)" type="bar" data={accuracy} options={pct} />
        <ChartBox title="Time per question (seconds; green correct / red wrong / grey skipped)" type="bar" data={timePer} />
        <ChartBox title={`Progress over attempts (last ${history.length})`} type="line" data={progress} options={pct} />
      </div>
    </div>
  );
}
