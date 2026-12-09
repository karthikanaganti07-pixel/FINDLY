import React from 'react';

export const Logo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  darkBg?: boolean;
}> = ({ size = 'md', showTagline = false, darkBg = false }) => {
  const iconSize = size === 'sm' ? 34 : size === 'lg' ? 48 : 40;
  const textClass =
    size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Unique Neo-Brutalist Geometric Radar-Target Brand Mark */}
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {/* Hard offset shadow */}
        <rect x="6" y="6" width="38" height="38" fill="#171717" />
        {/* Main Electric Cobalt block */}
        <rect
          x="2"
          y="2"
          width="38"
          height="38"
          fill="#244BFF"
          stroke="#171717"
          strokeWidth="2.5"
        />
        {/* Acid Lime corner lock */}
        <rect
          x="24"
          y="2"
          width="16"
          height="16"
          fill="#D5FF3F"
          stroke="#171717"
          strokeWidth="2.5"
        />
        {/* Geometric Finder Lens */}
        <circle cx="19" cy="22" r="8" fill="#FFFFFF" stroke="#171717" strokeWidth="2.5" />
        <circle cx="19" cy="22" r="3" fill="#171717" />
        {/* Diagonal handle */}
        <path
          d="M25 28L33 36"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="square"
        />
      </svg>

      <div className="leading-none">
        <div
          className={`font-display font-bold tracking-tight uppercase ${textClass} ${
            darkBg ? 'text-white' : 'text-[#171717]'
          }`}
        >
          FIND<span className={darkBg ? 'text-[#D5FF3F]' : 'text-[#244BFF]'}>LY</span>
        </div>
        {showTagline && (
          <div
            className={`font-mono-tech text-[10px] font-bold uppercase tracking-wider mt-1 ${
              darkBg ? 'text-[#F5F0E6]/75' : 'text-[#171717]/70'
            }`}
          >
            Lost something? We&apos;ll find it.
          </div>
        )}
      </div>
    </div>
  );
};
