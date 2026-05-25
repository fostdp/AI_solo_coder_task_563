export const CONSTANTS = {
  FARADAY: 96485,
  GAS_CONSTANT: 8.314,
  TEMPERATURE: 298,
  DIFFUSION_COEFFICIENT: 1e-9,
  MEMBRANE_POSITION: 0.5,
} as const;

export interface SimulationParams {
  current: number;
  flowRate: number;
  membranePotential: number;
  boundaryLayerThickness: number;
}

export interface ConcentrationData {
  position: number[];
  cationConcentration: number[];
  anionConcentration: number[];
}

export interface CoupledSolution {
  position: number[];
  cationConcentration: number[];
  anionConcentration: number[];
  electricPotential: number[];
  electricField: number[];
  cationFlux: number[];
  anionFlux: number[];
  currentDensity: number[];
  spaceCharge: number[];
}

export interface IVCurvePoint {
  current: number;
  voltage: number;
  limitingCurrent: number;
  ohmicPotential: number;
  overpotential: number;
  nemstPotential: number;
}

export interface Snapshot {
  id: number;
  name: string;
  timestamp: string;
  params: SimulationParams;
  concentrationData: ConcentrationData;
  ivCurveData?: IVCurvePoint[];
  limitingCurrent?: number;
  coupledSolution?: CoupledSolution;
  coupledData?: CoupledSnapshotData;
}

export interface CoupledSnapshotData {
  maxConcentrationPolarization: number;
  membranePotentialMV: number;
  ohmicPotential: number;
  overpotential: number;
  totalVoltage: number;
}
