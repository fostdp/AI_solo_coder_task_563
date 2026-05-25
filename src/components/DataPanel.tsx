import { Zap, Activity, Layers, Trash2, ZapOff, Gauge } from 'lucide-react';
import { SimulationParams, Snapshot, IVCurvePoint, CoupledSnapshotData } from '../types';

interface DataPanelProps {
  params: SimulationParams;
  snapshots: Snapshot[];
  ivCurveData: IVCurvePoint[];
  totalVoltage: number;
  limitingCurrent?: number;
  useCoupledSolver?: boolean;
  coupledData?: CoupledSnapshotData;
  onLoadSnapshot: (snapshot: Snapshot) => void;
  onDeleteSnapshot: (id: number) => void;
}

export function DataPanel({ 
  params, 
  snapshots, 
  ivCurveData, 
  totalVoltage,
  limitingCurrent,
  useCoupledSolver,
  coupledData,
  onLoadSnapshot, 
  onDeleteSnapshot 
}: DataPanelProps) {
  const actualLimitingCurrent = limitingCurrent || ivCurveData[0]?.limitingCurrent || 0;
  const isNearLimiting = params.current / actualLimitingCurrent > 0.8;

  return (
    <div className="bg-slate-800 rounded-xl p-6 shadow-xl h-full overflow-y-auto">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full animate-pulse ${isNearLimiting ? 'bg-red-500' : 'bg-green-500'}`} />
        实时数据
      </h2>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-slate-900 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap size={16} className="text-yellow-400" />
            <span className="text-xs text-slate-400">膜电位</span>
          </div>
          <div className="text-2xl font-mono font-bold text-yellow-400">
            {params.membranePotential.toFixed(1)}
            <span className="text-sm font-normal text-slate-500 ml-1">mV</span>
          </div>
        </div>

        <div className="bg-slate-900 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <ZapOff size={16} className="text-orange-400" />
            <span className="text-xs text-slate-400">总电压</span>
          </div>
          <div className="text-2xl font-mono font-bold text-orange-400">
            {totalVoltage.toFixed(1)}
            <span className="text-sm font-normal text-slate-500 ml-1">mV</span>
          </div>
        </div>

        <div className="bg-slate-900 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity size={16} className="text-blue-400" />
            <span className="text-xs text-slate-400">电流密度</span>
          </div>
          <div className="text-2xl font-mono font-bold text-blue-400">
            {(params.current * 100).toFixed(0)}
            <span className="text-sm font-normal text-slate-500 ml-1">A/m²</span>
          </div>
        </div>

        <div className={`bg-slate-900 rounded-lg p-4 ${isNearLimiting ? 'ring-2 ring-red-500' : ''}`}>
          <div className="flex items-center gap-2 mb-2">
            <Activity size={16} className="text-red-400" />
            <span className="text-xs text-slate-400">极限电流</span>
          </div>
          <div className="text-2xl font-mono font-bold text-red-400">
            {(actualLimitingCurrent * 100).toFixed(0)}
            <span className="text-sm font-normal text-slate-500 ml-1">A/m²</span>
          </div>
          {isNearLimiting && (
            <div className="text-xs text-red-400 mt-1 animate-pulse">
              ⚠ 接近极限电流
            </div>
          )}
        </div>

        {useCoupledSolver && (
          <div className="bg-gradient-to-r from-purple-900/50 to-blue-900/50 rounded-lg p-4 border border-purple-500/30">
            <div className="flex items-center gap-2 mb-3">
              <Gauge size={16} className="text-purple-400" />
              <span className="text-xs text-slate-400">耦合求解状态</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <span className="text-slate-500">浓差极化率</span>
                <div className="text-purple-400 font-bold text-lg">
                  {coupledData?.maxConcentrationPolarization?.toFixed(2) || '1.00'}
                </div>
              </div>
              <div>
                <span className="text-slate-500">欧姆电位</span>
                <div className="text-yellow-400 font-bold text-lg">
                  {coupledData?.ohmicPotential?.toFixed(1) || '0.0'} mV
                </div>
              </div>
              <div>
                <span className="text-slate-500">过电位</span>
                <div className="text-orange-400 font-bold text-lg">
                  {coupledData?.overpotential?.toFixed(1) || '0.0'} mV
                </div>
              </div>
              <div>
                <span className="text-slate-500">电流效率</span>
                <div className="text-green-400 font-bold text-lg">
                  {Math.min(100, (params.current / actualLimitingCurrent * 100)).toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="bg-slate-900 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Layers size={16} className="text-amber-400" />
            <span className="text-xs text-slate-400">边界层</span>
          </div>
          <div className="text-2xl font-mono font-bold text-amber-400">
            {(params.boundaryLayerThickness * 1000).toFixed(0)}
            <span className="text-sm font-normal text-slate-500 ml-1">μm</span>
          </div>
        </div>

        <div className="bg-slate-900 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity size={16} className="text-green-400" />
            <span className="text-xs text-slate-400">流速</span>
          </div>
          <div className="text-2xl font-mono font-bold text-green-400">
            {(params.flowRate * 100).toFixed(0)}
            <span className="text-sm font-normal text-slate-500 ml-1">cm/s</span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-700 pt-6">
        <h3 className="text-sm font-medium text-slate-400 mb-4">快照历史</h3>
        {snapshots.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            暂无保存的快照
            <br />
            点击"保存快照"按钮
          </div>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="bg-slate-900 rounded-lg p-3 hover:bg-slate-700 transition-colors cursor-pointer group"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm font-medium text-white">{snapshot.name}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSnapshot(snapshot.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded transition-all"
                  >
                    <Trash2 size={14} className="text-red-400" />
                  </button>
                </div>
                <div className="text-xs text-slate-500 mb-2">
                  {new Date(snapshot.timestamp).toLocaleString('zh-CN')}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <span className="text-blue-400">
                    {snapshot.params.current.toFixed(2)} A/m²
                  </span>
                  <span className="text-green-400">
                    {snapshot.params.flowRate.toFixed(2)} m/s
                  </span>
                </div>
                <button
                  onClick={() => onLoadSnapshot(snapshot)}
                  className="mt-2 w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded transition-colors"
                >
                  加载此快照
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 p-4 bg-slate-900 rounded-lg">
        <h3 className="text-sm font-medium text-slate-400 mb-3">物理常数</h3>
        <div className="space-y-2 text-xs font-mono">
          <div className="flex justify-between">
            <span className="text-slate-500">法拉第常数 F</span>
            <span className="text-slate-300">96485 C/mol</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">气体常数 R</span>
            <span className="text-slate-300">8.314 J/mol·K</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">温度 T</span>
            <span className="text-slate-300">298 K (25°C)</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">扩散系数 D</span>
            <span className="text-slate-300">1e-9 m²/s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
