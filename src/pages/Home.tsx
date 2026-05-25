import { useState, useEffect, useCallback, useMemo } from 'react';
import { CanvasSimulator } from '../components/CanvasSimulator';
import { ControlPanel } from '../components/ControlPanel';
import { DataPanel } from '../components/DataPanel';
import { IVCurveChart } from '../components/IVCurveChart';
import {
  calculateNernstPlanck,
  calculateMembranePotential,
  calculateOhmicPotential,
  calculateOverpotential,
  updateParticles,
  initializeParticles,
} from '../utils/nernstPlanck';
import {
  solveCoupledTransport,
  generateCoupledIVCurve,
  CoupledTransportSolver,
} from '../utils/coupledSolver';
import { 
  SimulationParams, 
  ConcentrationData, 
  IonParticle, 
  Snapshot,
  CoupledSolution,
  CoupledSnapshotData
} from '../types';

const API_BASE_URL = 'http://localhost:3001/api';

const defaultParams: SimulationParams = {
  current: 0.5,
  flowRate: 0.3,
  membranePotential: 0,
  boundaryLayerThickness: 0.1,
};

export default function Home() {
  const [isRunning, setIsRunning] = useState(true);
  const [params, setParams] = useState<SimulationParams>(defaultParams);
  const [concentrationData, setConcentrationData] = useState<ConcentrationData>({
    position: [],
    cationConcentration: [],
    anionConcentration: [],
  });
  const [coupledSolution, setCoupledSolution] = useState<CoupledSolution | null>(null);
  const [useCoupledSolver, setUseCoupledSolver] = useState(true);
  const [particles, setParticles] = useState<IonParticle[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [time, setTime] = useState(0);
  const [isServerMode, setIsServerMode] = useState(false);

  useEffect(() => {
    setParticles(initializeParticles(40));
  }, []);

  const solver = useMemo(() => new CoupledTransportSolver(200), []);

  const limitingCurrent = useMemo(() => 
    solver.calculateLimitingCurrent(params.flowRate, params.boundaryLayerThickness),
    [solver, params.flowRate, params.boundaryLayerThickness]
  );

  const ivCurveData = useMemo(() => 
    generateCoupledIVCurve(params.flowRate, params.boundaryLayerThickness),
    [params.flowRate, params.boundaryLayerThickness]
  );

  const totalVoltage = useMemo(() => {
    const ohmic = calculateOhmicPotential(params.current);
    const overpotential = calculateOverpotential(params.current, limitingCurrent);
    return params.membranePotential + ohmic + overpotential;
  }, [params.current, params.membranePotential, limitingCurrent]);

  const coupledData = useMemo((): CoupledSnapshotData | undefined => {
    if (!coupledSolution) return undefined;
    return {
      maxConcentrationPolarization: ivCurveData.find(d => Math.abs(d.current - params.current) < 0.01)?.maxConcentrationPolarization || 1,
      membranePotentialMV: params.membranePotential,
      ohmicPotential: calculateOhmicPotential(params.current),
      overpotential: calculateOverpotential(params.current, limitingCurrent),
      totalVoltage: totalVoltage,
    };
  }, [coupledSolution, ivCurveData, params.current, params.membranePotential, limitingCurrent, totalVoltage]);

  useEffect(() => {
    if (useCoupledSolver) {
      const solution = solveCoupledTransport(params, time);
      setCoupledSolution(solution);
      const concData: ConcentrationData = {
        position: solution.position,
        cationConcentration: solution.cationConcentration,
        anionConcentration: solution.anionConcentration,
      };
      setConcentrationData(concData);
      const membranePot = solver.calculateMembranePotential(solution);
      setParams((prev) => ({ 
        ...prev, 
        membranePotential: membranePot
      }));
    } else {
      const newConcentration = calculateNernstPlanck(params, time);
      const membranePotential = calculateMembranePotential(newConcentration);
      setConcentrationData(newConcentration);
      setCoupledSolution(null);
      setParams((prev) => ({ ...prev, membranePotential }));
    }
  }, [params.current, params.flowRate, params.boundaryLayerThickness, time, useCoupledSolver, solver]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setTime((t) => t + 0.016);
      setParticles((prev) => updateParticles(prev, params, 0.016));
    }, 16);

    return () => clearInterval(interval);
  }, [isRunning, params]);

  useEffect(() => {
    fetchSnapshots();
  }, []);

  const fetchSnapshots = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/snapshots`);
      const result = await response.json();
      if (result.success) {
        setSnapshots(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch snapshots:', error);
    }
  };

  const calculateServerLimitingCurrent = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/snapshots/limiting-current`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          flowRate: params.flowRate,
          boundaryLayerThickness: params.boundaryLayerThickness,
        }),
      });
      const result = await response.json();
      if (result.success) {
        console.log('Server calculated limiting current:', result.data.limitingCurrent);
        return result.data.limitingCurrent;
      }
    } catch (error) {
      console.error('Failed to get server limiting current:', error);
    }
    return null;
  };

  const handleParamsChange = useCallback((newParams: SimulationParams) => {
    setParams(newParams);
  }, []);

  const handleToggleRunning = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    setParams(defaultParams);
    setTime(0);
    setParticles(initializeParticles(40));
  }, []);

  const handleSaveSnapshot = useCallback(async () => {
    try {
      const snapshotName = `快照 ${new Date().toLocaleTimeString('zh-CN')}`;
      const response = await fetch(`${API_BASE_URL}/snapshots`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: snapshotName,
          params,
          concentrationData,
          ivCurveData,
          limitingCurrent,
          coupledSolution: coupledSolution,
          coupledData: coupledData,
        }),
      });

      const result = await response.json();
      if (result.success) {
        fetchSnapshots();
      }
    } catch (error) {
      console.error('Failed to save snapshot:', error);
    }
  }, [params, concentrationData, ivCurveData, limitingCurrent, coupledSolution, coupledData]);

  const handleLoadSnapshot = useCallback((snapshot: Snapshot) => {
    setParams(snapshot.params);
    setConcentrationData(snapshot.concentrationData);
    if (snapshot.coupledSolution) {
      setCoupledSolution(snapshot.coupledSolution);
      setUseCoupledSolver(true);
    }
  }, []);

  const handleDeleteSnapshot = useCallback(async (id: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/snapshots/${id}`, {
        method: 'DELETE',
      });

      const result = await response.json();
      if (result.success) {
        fetchSnapshots();
      }
    } catch (error) {
      console.error('Failed to delete snapshot:', error);
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <header className="mb-6 text-center">
        <h1 className="text-3xl font-bold text-white mb-2">
          离子交换膜分离过程模拟
        </h1>
        <p className="text-slate-400 text-sm">
          基于 Nernst-Planck 方程的电渗析过程实时可视化模拟
        </p>
        <div className="mt-2 flex justify-center gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useCoupledSolver}
              onChange={(e) => setUseCoupledSolver(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            启用耦合求解器
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isServerMode}
              onChange={(e) => setIsServerMode(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            服务端计算模式
          </label>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr_300px] gap-4 max-w-[1800px] mx-auto">
        <div className="order-2 xl:order-1">
          <ControlPanel
            params={params}
            isRunning={isRunning}
            onParamsChange={handleParamsChange}
            onToggleRunning={handleToggleRunning}
            onReset={handleReset}
            onSaveSnapshot={handleSaveSnapshot}
          />
        </div>

        <div className="order-1 xl:order-2 space-y-4">
          <CanvasSimulator
            params={params}
            concentrationData={concentrationData}
            particles={particles}
            coupledSolution={coupledSolution}
          />
          
          <IVCurveChart
            params={params}
            ivCurveData={ivCurveData}
            limitingCurrent={limitingCurrent}
            totalVoltage={totalVoltage}
          />
        </div>

        <div className="order-3">
          <DataPanel
            params={params}
            snapshots={snapshots}
            ivCurveData={ivCurveData}
            totalVoltage={totalVoltage}
            limitingCurrent={limitingCurrent}
            useCoupledSolver={useCoupledSolver}
            coupledData={coupledData}
            onLoadSnapshot={handleLoadSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
          />
        </div>
      </div>

      <footer className="mt-8 text-center text-slate-500 text-xs">
        <p>离子交换膜分离过程模拟系统 | IEM Simulation System</p>
        <p className="mt-1">
          当前模式: {useCoupledSolver ? '耦合求解器 (对流-扩散-电势)' : '简化Nernst-Planck模型'}
          {isServerMode && ' | 服务端计算模式'}
        </p>
      </footer>
    </div>
  );
}
