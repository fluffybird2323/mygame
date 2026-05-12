import { Hammer, Swords, Move } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

interface BottomBarProps {
  onOpenShop: () => void;
  onAttack: () => void;
}

export function BottomBar({ onOpenShop, onAttack }: BottomBarProps) {
  const { isEditing, setEditing } = useGameStore();

  return (
    <div className="absolute bottom-0 left-0 right-0 p-6 flex justify-between items-end pointer-events-none z-10">
      <div className="flex gap-4 pointer-events-auto">
        <button 
          onClick={onAttack}
          className="bg-gradient-to-b from-orange-400 to-red-600 hover:from-orange-300 hover:to-red-500 text-white p-3 rounded-2xl border-2 border-black/80 shadow-[0_6px_0_rgba(153,27,27,1)] flex flex-col items-center gap-1 transition-transform active:translate-y-1 active:shadow-[0_2px_0_rgba(153,27,27,1)] outline outline-2 outline-white/20 outline-offset-[-4px]"
        >
          <Swords size={32} className="text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
          <span className="text-[11px] font-black uppercase tracking-wider drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">Attack!</span>
        </button>

        <button 
          onClick={() => setEditing(!isEditing)}
          className={`bg-gradient-to-b ${isEditing ? 'from-blue-400 to-blue-600 shadow-[0_6px_0_rgba(30,58,138,1)] active:shadow-[0_2px_0_rgba(30,58,138,1)]' : 'from-slate-400 to-slate-600 shadow-[0_6px_0_rgba(51,65,85,1)] active:shadow-[0_2px_0_rgba(51,65,85,1)]'} text-white p-3 rounded-2xl border-2 border-black/80 flex flex-col items-center gap-1 transition-transform active:translate-y-1 outline outline-2 outline-white/20 outline-offset-[-4px]`}
        >
          <Move size={32} className="text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
          <span className="text-[11px] font-black uppercase tracking-wider drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">{isEditing ? 'Done' : 'Edit'}</span>
        </button>
      </div>

      <button 
        onClick={onOpenShop}
        className="pointer-events-auto bg-gradient-to-b from-slate-400 to-slate-600 hover:from-slate-300 hover:to-slate-500 text-white p-3 rounded-2xl border-2 border-black/80 shadow-[0_6px_0_rgba(51,65,85,1)] flex flex-col items-center gap-1 transition-transform active:translate-y-1 active:shadow-[0_2px_0_rgba(51,65,85,1)] outline outline-2 outline-white/20 outline-offset-[-4px]"
      >
        <Hammer size={32} className="text-amber-400 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
        <span className="text-[11px] font-black uppercase tracking-wider drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">Shop</span>
      </button>
    </div>
  );
}
