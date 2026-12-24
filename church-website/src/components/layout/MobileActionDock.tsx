import React from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

export const MobileActionDock: React.FC = () => {
  const { lang } = useLanguage();

  const items = [
    { to: '/visit', label: lang === 'ceb' ? 'Bisita' : 'Visit' },
    { to: '/watch', label: lang === 'ceb' ? 'Tan-awa' : 'Watch' },
    { to: '/give', label: lang === 'ceb' ? 'Hatag' : 'Give' },
    { to: '/prayer', label: lang === 'ceb' ? 'Ampo' : 'Prayer' },
  ];

  return (
    <nav
      aria-label="Quick church actions"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 divide-x divide-[#E3E1DA] border-t border-[#101612] bg-white lg:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `py-3.5 text-center text-[11px] font-bold uppercase tracking-[0.14em] transition ${
              isActive ? 'bg-[#135E3B] text-white' : 'bg-white text-[#101612]'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
};
