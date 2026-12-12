import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useRecord } from '../lib/record';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/inspect', label: 'CV Inspection' },
  { to: '/compare', label: 'Golden Reference' },
  { to: '/wafermap', label: 'Wafer Map' },
  { to: '/chip3d', label: '3D Chip' },
  { to: '/repair', label: 'RepairIQ' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/library', label: 'Defect Library' },
  { to: '/history', label: 'History' },
  { to: '/reports', label: 'Reports' },
  { to: '/datasets', label: 'Datasets & ML' },
  { to: '/how', label: 'How it works' },
];

export const Nav: React.FC = () => {
  const { resetDemo, current } = useRecord();
  const navigate = useNavigate();
  const [resetting, setResetting] = React.useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDemo();
      navigate('/');
    } finally {
      setResetting(false);
    }
  };

  return (
    <header className="glass-bar sticky top-0 z-40 no-print">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2 md:px-6 xl:flex-row xl:items-center xl:justify-between xl:gap-4 xl:px-8">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <Link to="/" className="flex min-h-[44px] items-center gap-2 shrink-0 md:min-h-[36px]">
            <span className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/15 bg-white/[0.04] font-mono type-label text-[#EAF2FF]">
              WQ
            </span>
            <span className="font-mono type-card tracking-wider text-[#EAF2FF]">WAFERIQ</span>
          </Link>

          <div className="flex items-center gap-2 xl:hidden">
            {current && (
              <Link
                to={`/report/${current.id}`}
                className="chip border-white/15 bg-white/[0.04] text-[#9FB0C9] hover:text-[#EAF2FF] min-h-[44px] md:min-h-[36px]"
                title="Open current inspection report"
              >
                {current.id}
              </Link>
            )}
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="btn-secondary"
              title="Clear local storage, reseed demo records, and return home"
            >
              <span className="icon-box">
                <RotateCcw className="h-4 w-4" />
              </span>
              <span>Reset demo</span>
            </button>
          </div>
        </div>

        <nav
          className="nav-scroll flex items-center gap-1 xl:overflow-visible xl:[mask-image:none]"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `seg-btn whitespace-nowrap shrink-0 ${isActive ? 'seg-btn-active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden xl:flex items-center gap-2 shrink-0">
          {current && (
            <Link
              to={`/report/${current.id}`}
              className="btn-secondary font-mono type-meta text-[#9FB0C9]"
              title="Open current inspection report"
            >
              {current.id}
            </Link>
          )}
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="btn-secondary"
            title="Clear local storage, reseed demo records, and return home"
          >
            <span className="icon-box">
              <RotateCcw className="h-4 w-4" />
            </span>
            <span>Reset demo</span>
          </button>
        </div>
      </div>
    </header>
  );
};
