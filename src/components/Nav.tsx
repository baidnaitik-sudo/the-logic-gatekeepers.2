import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, RotateCcw, X } from 'lucide-react';
import { useRecord } from '../lib/record';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/inspect', label: 'AI Inspection' },
  { to: '/compare', label: 'Golden Reference' },
  { to: '/wafermap', label: 'Wafer Map' },
  { to: '/chip3d', label: '3D Chip' },
  { to: '/repair', label: 'RepairIQ' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/library', label: 'Defect Library' },
  { to: '/history', label: 'History' },
  { to: '/reports', label: 'Reports' },
  { to: '/how', label: 'How it works' },
];

export const Nav: React.FC = () => {
  const { resetDemo, current } = useRecord();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDemo();
      setOpen(false);
      navigate('/');
    } finally {
      setResetting(false);
    }
  };

  return (
    <header className="glass-bar sticky top-0 z-40 no-print">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00D9FF]/40 bg-[#00D9FF]/10 font-mono text-xs font-semibold text-[#00D9FF]">
              WQ
            </span>
            <div className="leading-tight">
              <div className="font-mono text-sm font-semibold tracking-wider text-[#EAF2FF]">WAFERIQ</div>
              <div className="hidden sm:block font-mono text-[10px] text-[#6B7D99]">PS-01 INSPECTION</div>
            </div>
          </Link>
        </div>

        <nav className="hidden xl:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-[#00D9FF]/14 text-[#00D9FF] border border-[#00D9FF]/30'
                    : 'text-[#9FB0C9] hover:text-[#EAF2FF] hover:bg-white/[0.04] border border-transparent'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {current && (
            <Link
              to={`/report/${current.id}`}
              className="hidden md:inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-[#9FB0C9] hover:text-[#EAF2FF]"
              title="Open current inspection report"
            >
              {current.id}
            </Link>
          )}
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="btn-secondary !px-2.5 !py-1.5 text-xs"
            title="Clear local storage, reseed demo records, and return home"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset demo</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="xl:hidden rounded-lg border border-white/10 bg-white/[0.04] p-2 text-[#EAF2FF]"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="xl:hidden border-t border-white/10 bg-[#0D1422] px-4 py-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-xs font-medium ${
                    isActive
                      ? 'bg-[#00D9FF]/15 text-[#00D9FF] border border-[#00D9FF]/30'
                      : 'text-[#9FB0C9] bg-white/[0.03] border border-white/5'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
