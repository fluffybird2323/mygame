import { useState, useEffect } from 'react';
import { TopBar } from './components/TopBar';
import { BottomBar } from './components/BottomBar';
import { GameScene } from './components/3d/GameScene';
import { Shop } from './components/Shop';
import { TrainingMenu } from './components/TrainingMenu';
import { SpellMenu } from './components/SpellMenu';
import { AttackView } from './components/AttackView';
import { BuildingInfoPanel } from './components/BuildingInfoPanel';
import { TownHallCelebration } from './components/TownHallCelebration';
import { BuildingType } from './types';
import { useGameStore } from './store/useGameStore';
import { TownHallInfoPanel } from './components/TownHallInfoPanel';
import { BuilderStatus } from './components/BuilderStatus';
import { ToastLayer } from './components/ToastLayer';
import { toast } from './store/useToastStore';
import buildingStatsData from './config/building_stats.json';
import thProgressionData from './config/TownHallProgression.json';
import { Coins, Move, CheckSquare, XSquare } from 'lucide-react';

const rawStats = buildingStatsData as Record<string, any>;
const thProgression = thProgressionData as Record<string, any>;

function formatNum(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

export default function App() {
  const [showShop, setShowShop] = useState(false);
  const [showTraining, setShowTraining] = useState(false);
  const [showSpells, setShowSpells] = useState(false);
  const [showAttack, setShowAttack] = useState(false);
  const [placingBuilding, setPlacingBuilding] = useState<BuildingType | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [showTownHallInfo, setShowTownHallInfo] = useState(false);

  const {
    buildings, gold, isEditing, setEditing, movingBuildingId,
    pendingTHCelebration, dismissTHCelebration,
    offlineCompletions, dismissOfflineToast,
    selectedWallIds, setSelectedWallIds, upgradeWalls,
    loadFromServer,
  } = useGameStore();

  useEffect(() => { loadFromServer(); }, []);

  useEffect(() => {
    if (offlineCompletions > 0) {
      toast.success(`${offlineCompletions} upgrade${offlineCompletions > 1 ? 's' : ''} completed while you were away`, '⚡');
      const t = setTimeout(dismissOfflineToast, 5000);
      return () => clearTimeout(t);
    }
  }, [offlineCompletions, dismissOfflineToast]);

  const handleBuildingClick = (id: string, type: BuildingType) => {
    if (isEditing || movingBuildingId) return;
    if (type === BuildingType.BARRACKS) setShowTraining(true);
    if (type === BuildingType.SPELL_FACTORY) setShowSpells(true);
  };

  const selectedBuilding = buildings.find(b => b.id === selectedBuildingId);

  // Wall batch upgrade cost
  const wallUpgradeCost = selectedWallIds.reduce((sum, id) => {
    const b = buildings.find(bl => bl.id === id);
    if (!b) return sum;
    const thLevel = buildings.find(bl => bl.type === BuildingType.TOWN_HALL)?.level ?? 1;
    const prog = thProgression[thLevel.toString()] || thProgression['1'];
    const maxLevel = prog.maxBuildingLevel[BuildingType.WALL] || 1;
    if (b.level >= maxLevel) return sum;
    const ns = rawStats[BuildingType.WALL]?.levels[(b.level + 1).toString()];
    return sum + (ns?.buildCostGold || 0);
  }, 0);

  const canAffordWalls = gold >= wallUpgradeCost;

  return (
    <div className="w-full h-screen bg-slate-900 overflow-hidden flex flex-col relative select-none">
      <GameScene
        placingBuilding={placingBuilding}
        onCancelPlacement={() => setPlacingBuilding(null)}
        onBuildingClick={handleBuildingClick}
        selectedBuildingId={selectedBuildingId}
        setSelectedBuildingId={(newId) => {
          setSelectedBuildingId(newId);
          if (newId && selectedWallIds.length > 0) setSelectedWallIds([]);
        }}
      />

      <TopBar />
      <BuilderStatus />

      <BottomBar
        onOpenShop={() => setShowShop(true)}
        onAttack={() => setShowAttack(true)}
      />

      {/* Building Info Panel */}
      {selectedBuilding && !placingBuilding && (
        <BuildingInfoPanel
          building={selectedBuilding}
          onClose={() => setSelectedBuildingId(null)}
          onViewTownHallInfo={selectedBuilding.type === BuildingType.TOWN_HALL ? () => setShowTownHallInfo(true) : undefined}
        />
      )}

      {/* Wall batch selection panel */}
      {selectedWallIds.length > 0 && !placingBuilding && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-[#2a2a3e] text-white rounded-2xl border-2 border-[#4a4a6e] shadow-2xl z-40 px-4 py-3 flex items-center gap-3 animate-in slide-in-from-bottom-6 duration-150">
          <CheckSquare size={18} className="text-amber-400 shrink-0" />
          <span className="text-sm font-medium text-slate-300">{selectedWallIds.length} wall{selectedWallIds.length > 1 ? 's' : ''} selected</span>

          <button
            disabled={wallUpgradeCost === 0 || !canAffordWalls}
            onClick={() => upgradeWalls(selectedWallIds)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border-b-2 transition-all active:translate-y-0.5 active:border-b-0
              ${wallUpgradeCost === 0 ? 'bg-slate-700 border-slate-800 text-slate-500 cursor-not-allowed'
              : canAffordWalls ? 'bg-amber-500 hover:bg-amber-400 border-amber-700 text-slate-900'
              : 'bg-slate-700 border-slate-800 text-red-400 cursor-not-allowed'}`}
          >
            <Coins size={13} />
            {wallUpgradeCost === 0 ? 'All maxed' : `Upgrade ${formatNum(wallUpgradeCost)}`}
          </button>

          <button
            onClick={() => setSelectedWallIds([])}
            className="text-slate-500 hover:text-white ml-1"
          >
            <XSquare size={16} />
          </button>
        </div>
      )}

      {showTownHallInfo && selectedBuilding?.type === BuildingType.TOWN_HALL && (
        <TownHallInfoPanel
          level={selectedBuilding.level}
          onClose={() => setShowTownHallInfo(false)}
        />
      )}

      {showShop && (
        <Shop
          onClose={() => setShowShop(false)}
          onSelectBuilding={(type) => setPlacingBuilding(type)}
        />
      )}

      {showTraining && <TrainingMenu onClose={() => setShowTraining(false)} />}
      {showSpells && <SpellMenu onClose={() => setShowSpells(false)} />}
      {showAttack && <AttackView onClose={() => setShowAttack(false)} />}

      {/* TH level-up celebration */}
      {pendingTHCelebration && (
        <TownHallCelebration
          newLevel={pendingTHCelebration}
          onClose={dismissTHCelebration}
        />
      )}

      <ToastLayer />

      {placingBuilding && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-[#8B8B8B] text-white px-6 py-3 rounded-full border-4 border-[#5A5A5A] shadow-2xl z-20 flex items-center gap-4 animate-in fade-in zoom-in">
          <span className="font-bold drop-shadow-md text-amber-300">New Building</span>
          <span className="text-sm font-medium">Select a spot on the grid</span>
          <button
            onClick={() => setPlacingBuilding(null)}
            className="bg-red-500 hover:bg-red-400 px-3 py-1 rounded-lg text-sm font-bold border-b-4 border-red-700 active:translate-y-1 active:border-b-0"
          >
            Cancel
          </button>
        </div>
      )}

      {isEditing && movingBuildingId && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-amber-600/90 text-white px-8 py-3 rounded-full border-4 border-amber-400 shadow-2xl z-20 flex items-center gap-4 animate-in slide-in-from-top duration-300">
          <Move className="animate-pulse" />
          <span className="font-bold drop-shadow-md">Moving Building: Tap a spot to place</span>
        </div>
      )}

      {isEditing && !movingBuildingId && !placingBuilding && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-blue-600/60 text-white px-8 py-3 rounded-full border-4 border-blue-400/50 shadow-xl z-20 flex items-center gap-4 pointer-events-auto cursor-pointer" onClick={() => setEditing(false)}>
          <span className="text-sm font-bold opacity-80 uppercase tracking-widest">Village Layout Mode (Tap to Exit)</span>
        </div>
      )}
    </div>
  );
}
