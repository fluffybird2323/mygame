import React, { useRef, useEffect } from 'react';
import { X, Star } from 'lucide-react';
import { CAMPAIGN_LEVELS, CampaignLevel } from '../config/campaign_levels';
import { useGameStore } from '../store/useGameStore';

interface AttackMapProps {
  onSelectLevel: (level: CampaignLevel) => void;
  onClose: () => void;
}

export function AttackMap({ onSelectLevel, onClose }: AttackMapProps) {
  const { campaignProgress } = useGameStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom (first level) on load
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  return (
    <div className="absolute inset-0 bg-black/90 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#2a2a3e] px-5 py-4 flex justify-between items-center border-b-2 border-[#4a4a6e] shrink-0 shadow-xl z-10">
        <div className="flex flex-col">
          <h2 className="text-2xl font-black text-white uppercase tracking-wider drop-shadow-md">Single Player</h2>
          <div className="text-amber-400 font-bold text-sm">Goblin Map</div>
        </div>
        <button onClick={onClose} className="bg-red-600 hover:bg-red-500 text-white p-2 rounded-xl shadow-lg border-b-4 border-red-800 active:translate-y-1 active:border-b-0 transition-all">
          <X size={24} />
        </button>
      </div>

      {/* Scrollable Map Area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto relative overscroll-none"
        style={{ backgroundColor: '#c8b896' }}
      >
        {/*
          Aspect-ratio wrapper: image is 2466×1492 ≈ 60.5% tall relative to width.
          paddingBottom keeps height proportional on every screen size.
          Nodes use % coordinates so they stay locked to the image.
        */}
        <div
          className="relative w-full"
          style={{
            paddingBottom: '60.5%',
            backgroundImage: 'url(/attack_bg.png)',
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
          }}
        >
          {/* Draw dotted path connecting levels */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <polyline
              points={CAMPAIGN_LEVELS.map(l => `${l.x}%,${l.y}%`).join(' ')}
              fill="none"
              stroke="#3d2a10"
              strokeWidth="0.5%"
              strokeDasharray="1.2% 1.2%"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.75"
            />
          </svg>

          {/* Level Nodes */}
          {CAMPAIGN_LEVELS.map((level, index) => {
            const stars = campaignProgress?.[level.id] || 0;
            const isUnlocked = index === 0 || (campaignProgress?.[CAMPAIGN_LEVELS[index - 1].id] || 0) > 0;

            return (
              <div
                key={level.id}
                className="absolute flex flex-col items-center"
                style={{ left: `${level.x}%`, top: `${level.y}%`, transform: 'translate(-50%, -50%)' }}
              >
                {/* Level Name */}
                <div className="px-2 py-0.5 rounded-full mb-1 border border-[#7a5a2b]/60 whitespace-nowrap" style={{ background: 'rgba(60,35,10,0.78)' }}>
                  <span className="text-[#f5e6c8] font-bold text-xs drop-shadow-md">{level.name}</span>
                </div>

                {/* Stars */}
                <div className="flex gap-0.5 mb-1 drop-shadow-lg">
                  {[1, 2, 3].map(s => (
                    <Star
                      key={s}
                      size={14}
                      className={s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-800 fill-slate-800/50'}
                      style={{ strokeWidth: 2 }}
                    />
                  ))}
                </div>

                {/* Node Button */}
                <button
                  disabled={!isUnlocked}
                  onClick={() => onSelectLevel(level)}
                  className={`
                    w-12 h-12 rounded-full border-4 shadow-[0_4px_10px_rgba(0,0,0,0.5)] flex items-center justify-center
                    transition-transform hover:scale-110 active:scale-95
                    ${isUnlocked ? 'bg-amber-600 border-white' : 'bg-slate-600 border-slate-400 opacity-80 cursor-not-allowed'}
                  `}
                >
                  <div className={`w-7 h-7 rounded-full ${isUnlocked ? 'bg-amber-400' : 'bg-slate-500'} shadow-inner`} />
                </button>

                {/* Lock */}
                {!isUnlocked && (
                  <div className="absolute inset-0 flex items-center justify-center mt-6 pointer-events-none">
                    <span className="text-xl drop-shadow-md">🔒</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
