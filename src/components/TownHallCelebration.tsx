import { X, Star } from 'lucide-react';
import thProgressionData from '../config/TownHallProgression.json';

const thProgression = thProgressionData as Record<string, any>;

const TH_UNLOCKS: Record<number, string[]> = {
  2: ['Cannon', 'Archer Tower', '+1 Army Camp', 'More Walls (40)'],
  3: ['+1 Gold Mine', '+1 Elixir Collector', '+2nd Storage', '+1 Barracks', 'More Walls (50)'],
  4: ['+1 Mine/Collector', '+2nd Cannon & Tower', '+1 Army Camp', 'More Walls (75)'],
  5: ['+1 Mine/Collector/Barracks', '+2nd Army Camp', '+4th Army Camp', 'Max Walls (100)'],
};

interface Props {
  newLevel: number;
  onClose: () => void;
}

export function TownHallCelebration({ newLevel, onClose }: Props) {
  const unlocks = TH_UNLOCKS[newLevel] ?? [];

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-gradient-to-b from-[#1a1a2e] to-[#16213e] border-2 border-amber-400/50 rounded-3xl shadow-2xl px-8 py-8 flex flex-col items-center gap-5 max-w-sm w-full mx-4 animate-in zoom-in-90 duration-300">
        {/* Stars */}
        <div className="flex gap-2 text-amber-400">
          {[...Array(3)].map((_, i) => (
            <Star key={i} size={28} fill="currentColor" className="animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
          ))}
        </div>

        <div className="text-center">
          <div className="text-slate-400 text-sm uppercase tracking-widest mb-1">Town Hall</div>
          <div className="text-4xl font-black text-amber-400 drop-shadow-lg">Level {newLevel}!</div>
        </div>

        {unlocks.length > 0 && (
          <div className="w-full bg-slate-800/60 rounded-xl px-4 py-3 flex flex-col gap-2">
            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Unlocked</div>
            {unlocks.map((u, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-emerald-300">
                <span className="text-emerald-400 font-bold">✓</span>
                {u}
              </div>
            ))}
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold py-3 rounded-xl border-b-4 border-amber-700 active:border-b-0 active:translate-y-0.5 transition-all text-sm"
        >
          Awesome!
        </button>

        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
