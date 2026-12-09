import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Search } from 'lucide-react';
import { api } from '../lib/api';
import type { CampusLocation } from '../types';

interface CampusMapProps {
  selectedLocationId: string;
  onSelect: (loc: CampusLocation) => void;
  compact?: boolean;
}

export const CampusMap: React.FC<CampusMapProps> = ({
  selectedLocationId,
  onSelect,
  compact = false,
}) => {
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get<{ locations: CampusLocation[] }>('/api/locations')
      .then((res) => setLocations(res.locations))
      .catch(() => {});
  }, []);

  const filtered = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.zone.toLowerCase().includes(search.toLowerCase()) ||
      l.type.toLowerCase().includes(search.toLowerCase()),
  );

  const selected = locations.find((l) => l.id === selectedLocationId);

  return (
    <div className="border-2 border-[#171717] bg-white shadow-[4px_4px_0px_#171717] overflow-hidden">
      <div className="px-4 py-3 border-b-2 border-[#171717] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#171717] text-white">
        <div className="flex items-center gap-2 font-mono-tech text-xs font-bold uppercase tracking-wider">
          <MapPin className="w-4 h-4 text-[#D5FF3F]" />
          <span>Campus Sector Grid // Location Selector</span>
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-[#171717] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter building or zone..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white text-[#171717] border-2 border-[#171717] focus:outline-none focus:bg-[#D5FF3F]/20"
          />
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'md:grid-cols-12'}`}>
        {/* Neo-Brutalist Blueprint SVG Campus Map */}
        <div className={`${compact ? 'lg:col-span-7' : 'md:col-span-7'} bg-[#F5F0E6] p-3.5`}>
          <svg
            viewBox="0 0 100 90"
            className="w-full h-64 sm:h-68 border-2 border-[#171717] bg-white"
          >
            <defs>
              <pattern id="nbCampusGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#E5E0D5" strokeWidth="0.55" />
              </pattern>
            </defs>
            <rect width="100" height="90" fill="url(#nbCampusGrid)" />

            {/* Architectural transit & quad routes */}
            <path d="M 18 72 L 50 70 L 82 72" stroke="#171717" strokeWidth="1.2" fill="none" strokeDasharray="2 1.5" />
            <path d="M 24 34 L 45 38 L 70 54 L 74 34" stroke="#244BFF" strokeWidth="1.6" fill="none" />
            <path d="M 45 38 L 28 57 L 50 70" stroke="#244BFF" strokeWidth="1.6" fill="none" />
            <rect x="42" y="45" width="17" height="7.5" fill="#F5F0E6" stroke="#171717" strokeWidth="0.6" />
            <text x="50.5" y="49.8" textAnchor="middle" fontSize="2.4" fill="#171717" fontWeight="700" fontFamily="monospace">
              CENTRAL QUAD
            </text>

            {locations.map((loc) => {
              const isSelected = loc.id === selectedLocationId;
              return (
                <g
                  key={loc.id}
                  onClick={() => onSelect(loc)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <rect
                      x={loc.x - 4.6}
                      y={loc.y - 4.6}
                      width="9.2"
                      height="9.2"
                      fill="#D5FF3F"
                      stroke="#171717"
                      strokeWidth="0.9"
                    />
                  )}
                  <rect
                    x={loc.x - 2.3}
                    y={loc.y - 2.3}
                    width="4.6"
                    height="4.6"
                    fill={isSelected ? '#244BFF' : '#171717'}
                    stroke="#FFFFFF"
                    strokeWidth="0.7"
                  />
                  <text
                    x={loc.x}
                    y={loc.y - 5.4}
                    textAnchor="middle"
                    fontSize={isSelected ? '3.1' : '2.6'}
                    fontWeight="700"
                    fill={isSelected ? '#244BFF' : '#171717'}
                    fontFamily="sans-serif"
                  >
                    {loc.name
                      .replace('University ', '')
                      .replace('Academic ', '')
                      .replace('Student Union ', '')
                      .replace('Other Campus Location', 'Other Spot')}
                  </text>
                </g>
              );
            })}
          </svg>

          {selected && (
            <div className="mt-3 flex items-center justify-between text-xs px-3 py-2 bg-[#D5FF3F] border-2 border-[#171717] text-[#171717]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <div>
                  <span className="font-display font-bold">{selected.name}</span>
                  <span className="font-mono-tech text-[11px] ml-1.5">[{selected.zone}]</span>
                </div>
              </div>
              <span className="font-mono-tech text-[10px] font-bold uppercase px-2 py-0.5 bg-white border border-[#171717]">
                {selected.type}
              </span>
            </div>
          )}
        </div>

        {/* Searchable Building List */}
        <div className={`${compact ? 'lg:col-span-5' : 'md:col-span-5'} border-t-2 md:border-t-0 md:border-l-2 border-[#171717] max-h-80 overflow-y-auto divide-y-2 divide-[#171717]/15`}>
          {filtered.map((loc) => {
            const active = loc.id === selectedLocationId;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelect(loc)}
                className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#244BFF] text-white'
                    : 'hover:bg-[#F5F0E6] text-[#171717]'
                }`}
              >
                <div>
                  <div className="text-xs font-display font-bold">{loc.name}</div>
                  <div
                    className={`text-[11px] line-clamp-1 mt-0.5 ${
                      active ? 'text-white/80' : 'text-[#171717]/65'
                    }`}
                  >
                    {loc.zone} · {loc.description}
                  </div>
                </div>
                {active && <CheckCircle2 className="w-4 h-4 text-[#D5FF3F] shrink-0 mt-0.5" />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-4 text-xs font-mono-tech text-[#171717]/60 text-center">
              NO MATCHING SECTORS
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
