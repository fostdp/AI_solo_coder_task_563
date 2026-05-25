import { IVCurvePoint, SimulationParams } from '../types';

interface IVCurveChartProps {
  ivCurveData: IVCurvePoint[];
  params: SimulationParams;
  limitingCurrent: number;
  totalVoltage: number;
}

export function IVCurveChart({ ivCurveData, params, limitingCurrent, totalVoltage }: IVCurveChartProps) {
  const width = 500;
  const height = 220;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const validCurrents = ivCurveData.map(d => d.current).filter(c => isFinite(c));
  const validVoltages = ivCurveData.map(d => d.voltage).filter(v => isFinite(v));
  const currentCurrent = isFinite(params.current) ? params.current : 0;
  const currentVoltage = isFinite(totalVoltage) ? totalVoltage : 0;
  
  const maxCurrent = Math.max(...validCurrents, currentCurrent, 1) * 1.1;
  const maxVoltage = Math.max(...validVoltages, currentVoltage, 1) * 1.1;

  const xScale = (current: number) => {
    const safeCurrent = isFinite(current) ? current : 0;
    return padding.left + (safeCurrent / maxCurrent) * chartWidth;
  };
  const yScale = (voltage: number) => {
    const safeVoltage = isFinite(voltage) ? voltage : 0;
    return padding.top + chartHeight - (safeVoltage / maxVoltage) * chartHeight;
  };

  const validPoints = ivCurveData.filter(p => isFinite(p.current) && isFinite(p.voltage));
  const pathD = validPoints
    .map((point, i) => `${i === 0 ? 'M' : 'L'} ${xScale(point.current)} ${yScale(point.voltage)}`)
    .join(' ');

  const actualLimitingCurrent = isFinite(limitingCurrent) ? limitingCurrent : 1;
  const gridLines = [0.2, 0.4, 0.6, 0.8, 1.0];

  return (
    <div className="bg-slate-900 rounded-lg p-3 mb-4">
      <h4 className="text-sm font-medium text-slate-300 mb-2 text-center">
        电流-电压 (I-V) 极化曲线
      </h4>
      <svg width={width} height={height} className="mx-auto">
        {gridLines.map(factor => (
          <line
            key={`h-${factor}`}
            x1={padding.left}
            y1={yScale(maxVoltage * factor)}
            x2={width - padding.right}
            y2={yScale(maxVoltage * factor)}
            stroke="#334155"
            strokeWidth={0.5}
            strokeDasharray="2,2"
          />
        ))}
        {gridLines.map(factor => (
          <line
            key={`v-${factor}`}
            x1={xScale(maxCurrent * factor)}
            y1={padding.top}
            x2={xScale(maxCurrent * factor)}
            y2={height - padding.bottom}
            stroke="#334155"
            strokeWidth={0.5}
            strokeDasharray="2,2"
          />
        ))}

        <line
          x1={xScale(actualLimitingCurrent)}
          y1={padding.top}
          x2={xScale(actualLimitingCurrent)}
          y2={height - padding.bottom}
          stroke="#f59e0b"
          strokeWidth={1.5}
          strokeDasharray="4,4"
        />

        <path d={pathD} fill="none" stroke="#3b82f6" strokeWidth={2} />

        <circle cx={xScale(params.current)} cy={yScale(totalVoltage)} r={5} fill="#ef4444" stroke="#fff" strokeWidth={1.5} />

        <line x1={padding.left} y1={height - padding.bottom} x2={width - padding.right} y2={height - padding.bottom} stroke="#64748b" strokeWidth={1} />
        <line x1={padding.left} y1={padding.top} x2={padding.left} y2={height - padding.bottom} stroke="#64748b" strokeWidth={1} />

        <text x={width / 2} y={height - 8} textAnchor="middle" fill="#94a3b8" fontSize={10}>
          电流密度 (A/m²)
        </text>
        <text x={12} y={height / 2} textAnchor="middle" fill="#94a3b8" fontSize={10} transform={`rotate(-90, 12, ${height / 2})`}>
          电压 (mV)
        </text>

        <text x={xScale(actualLimitingCurrent) + 5} y={padding.top + 15} fill="#f59e0b" fontSize={9}>
          i_lim = {actualLimitingCurrent.toFixed(2)}
        </text>
      </svg>

      <div className="mt-2 flex justify-center gap-4 text-xs">
        <div className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-blue-500"></span>
          <span className="text-slate-400">I-V曲线</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-amber-500" style={{borderStyle: 'dashed'}}></span>
          <span className="text-slate-400">极限电流</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 bg-red-500 rounded-full"></span>
          <span className="text-slate-400">当前点</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-800 p-2 rounded text-center">
          <div className="text-slate-400">极限电流</div>
          <div className="text-amber-400 font-mono font-bold">{actualLimitingCurrent.toFixed(3)} A/m²</div>
        </div>
        <div className="bg-slate-800 p-2 rounded text-center">
          <div className="text-slate-400">电流效率</div>
          <div className="text-green-400 font-mono font-bold">
            {Math.min(100, (params.current / actualLimitingCurrent * 100)).toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
}
