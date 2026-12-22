import { lazy, Suspense, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useTheme } from './components/Theme.jsx';
import { EXAM } from './lib/config.js';
import Start from './pages/Start.jsx';
import Test from './pages/Test.jsx';
import Result from './pages/Result.jsx';
import Review from './pages/Review.jsx';
import History from './pages/History.jsx';
import Search from './pages/Search.jsx';
import Admin from './pages/Admin.jsx';

const Analytics = lazy(() => import('./pages/Analytics.jsx'));

const navItems = [
  { to: '/', label: 'Start', icon: '🏠', end: true },
  { to: '/search', label: 'Search', icon: '🔍' },
  { to: '/history', label: 'History', icon: '📋' },
  { to: '/analytics', label: 'Analytics', icon: '📊' },
  { to: '/admin', label: 'Admin', icon: '⚙️' },
];

function NavItem({ to, label, icon, end, onClick }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
          isActive
            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
        }`
      }
    >
      <span className="text-base">{icon}</span>
      <span>{label}</span>
    </NavLink>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="flex items-center gap-3 text-slate-500">
        <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span>Loading...</span>
      </div>
    </div>
  );
}

export default function App() {
  const { dark, toggle } = useTheme();
  const location = useLocation();
  const isTestPage = location.pathname === '/test';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header - hidden during test */}
      {!isTestPage && (
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur-lg dark:border-slate-700/80 dark:bg-slate-900/80">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:gap-4">
            {/* Logo */}
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-base font-bold text-white shadow-md sm:h-9 sm:w-9 sm:text-lg">
                C
              </div>
              <div className="hidden sm:block">
                <h1 className="text-sm font-bold text-slate-800 dark:text-white">{EXAM.name}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">Mock Test</p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="ml-4 hidden gap-1 md:flex lg:ml-6">
              {navItems.map((item) => (
                <NavItem key={item.to} {...item} />
              ))}
            </nav>

            {/* Mobile Menu Button */}
            <button
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all hover:bg-slate-50 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>

            {/* Theme Toggle */}
            <button
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-lg transition-all hover:bg-slate-50 md:ml-auto dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              onClick={toggle}
              aria-label="Toggle dark mode"
            >
              {dark ? '☀️' : '🌙'}
            </button>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <nav className="border-t border-slate-200/80 px-4 py-3 md:hidden dark:border-slate-700/80">
              <div className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <NavItem key={item.to} {...item} onClick={() => setMobileMenuOpen(false)} />
                ))}
              </div>
            </nav>
          )}
        </header>
      )}

      {/* Main Content */}
      <main className={`mx-auto min-w-0 max-w-7xl px-4 ${isTestPage ? 'py-4' : 'py-8'}`}>
        <Suspense fallback={<LoadingSpinner />}>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/test" element={<Test />} />
            <Route path="/result/:id" element={<Result />} />
            <Route path="/review/:id" element={<Review />} />
            <Route path="/search" element={<Search />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/analytics/:id" element={<Analytics />} />
            <Route path="/history" element={<History />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      {/* Footer - hidden during test */}
      {!isTestPage && (
        <footer className="border-t border-slate-200 bg-white/50 py-4 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto max-w-7xl px-4 text-center text-sm text-slate-500">
            <p>Practice exam for {EXAM.name} certification</p>
          </div>
        </footer>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div className="py-16 text-center">
      <div className="text-6xl">🔍</div>
      <h1 className="mt-4 text-2xl font-bold text-slate-800 dark:text-white">Page not found</h1>
      <p className="mt-2 text-slate-500">The page you're looking for doesn't exist.</p>
      <NavLink to="/" className="btn-primary mt-6 inline-flex">
        Go Home
      </NavLink>
    </div>
  );
}
