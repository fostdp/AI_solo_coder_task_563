import { Play, Pause, RotateCcw, Save } from 'lucide-react';
import { SimulationParams } from '../types';

interface ControlPanelProps {
  params: SimulationParams;
  isRunning: boolean;
  onParamsChange: (params: SimulationParams) => void;
  onToggleRunning: () => void;
  onReset: () => void;
  onSaveSnapshot: () => void;
}

export function ControlPanel({
  params,
  isRunning,
  onParamsChange,
  onToggleRunning,
  onReset,
  onSaveSnapshot,
}: ControlPanelProps) {
  const handleSliderChange = (key: keyof SimulationParams, value: number) => {
    onParamsChange({ ...params, [key]: value });
  };

  return (
    <div className="bg-slate-800 rounded-xl p-6 shadow-xl h-full">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
        控制面板
      </h2>

      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-slate-300">电流强度</label>
            <span className="text-sm font-mono text-blue-400">
              {params.current.toFixed(2)} A/m²
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.01"
            value={params.current}
            onChange={(e) => handleSliderChange('current', parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>0</span>
            <span>2.0</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-slate-300">流速</label>
            <span className="text-sm font-mono text-green-400">
              {params.flowRate.toFixed(2)} m/s
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.01"
            value={params.flowRate}
            onChange={(e) => handleSliderChange('flowRate', parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-green-500"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>0</span>
            <span>2.0</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-slate-300">边界层厚度</label>
            <span className="text-sm font-mono text-amber-400">
              {(params.boundaryLayerThickness * 100).toFixed(1)} %
            </span>
          </div>
          <input
            type="range"
            min="0.01"
            max="0.3"
            step="0.01"
            value={params.boundaryLayerThickness}
            onChange={(e) => handleSliderChange('boundaryLayerThickness', parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>1%</span>
            <span>30%</span>
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <div className="flex gap-3">
          <button
            onClick={onToggleRunning}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium transition-all ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
            {isRunning ? '暂停' : '开始'}
          </button>

          <button
            onClick={onReset}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-slate-600 hover:bg-slate-500 text-white transition-all"
          >
            <RotateCcw size={18} />
          </button>
        </div>

        <button
          onClick={onSaveSnapshot}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all"
        >
          <Save size={18} />
          保存快照
        </button>
      </div>

      <div className="mt-6 p-4 bg-slate-900 rounded-lg">
        <h3 className="text-sm font-medium text-slate-400 mb-2">物理公式</h3>
        <div className="text-xs font-mono text-slate-500 space-y-1">
          <p>J = -D∇c - (zF/RT)Dc∇φ + cv</p>
          <p className="text-slate-600">Nernst-Planck 方程</p>
        </div>
      </div>
    </div>
  );
}
