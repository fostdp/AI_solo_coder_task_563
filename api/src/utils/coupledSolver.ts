import { CONSTANTS, SimulationParams } from '../../types/index.js';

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

export class CoupledTransportSolver {
  private numPoints: number;
  private dx: number;
  private D: number;
  private F: number;
  private R: number;
  private T: number;
  private membranePosition: number;

  constructor(numPoints: number = 200) {
    this.numPoints = numPoints;
    this.dx = 1.0 / (numPoints - 1);
    this.D = CONSTANTS.DIFFUSION_COEFFICIENT * 1e6;
    this.F = CONSTANTS.FARADAY;
    this.R = CONSTANTS.GAS_CONSTANT;
    this.T = CONSTANTS.TEMPERATURE;
    this.membranePosition = CONSTANTS.MEMBRANE_POSITION;
  }

  private centralDifference(f: number[], i: number): number {
    if (i === 0) return (f[1] - f[0]) / this.dx;
    if (i === this.numPoints - 1) return (f[i] - f[i - 1]) / this.dx;
    return (f[i + 1] - f[i - 1]) / (2 * this.dx);
  }

  private secondDifference(f: number[], i: number): number {
    if (i === 0 || i === this.numPoints - 1) return 0;
    return (f[i + 1] - 2 * f[i] + f[i - 1]) / (this.dx * this.dx);
  }

  private upwindConvection(
    c: number[],
    velocity: number,
    i: number
  ): number {
    if (velocity > 0) {
      if (i === 0) return 0;
      return velocity * (c[i] - c[i - 1]) / this.dx;
    } else {
      if (i === this.numPoints - 1) return 0;
      return velocity * (c[i + 1] - c[i]) / this.dx;
    }
  }

  solvePoissonEquation(
    cationConcentration: number[],
    anionConcentration: number[]
  ): number[] {
    const potential: number[] = new Array(this.numPoints).fill(0);
    const A: number[][] = new Array(this.numPoints).fill(0).map(() => new Array(this.numPoints).fill(0));
    const b: number[] = new Array(this.numPoints).fill(0);
    const epsilon = 80 * 8.854e-12;
    const scaleFactor = 1e3;

    for (let i = 0; i < this.numPoints; i++) {
      const spaceCharge = this.F * (cationConcentration[i] - anionConcentration[i]) * scaleFactor;
      
      if (i === 0) {
        A[i][i] = 1;
        b[i] = 0;
      } else if (i === this.numPoints - 1) {
        A[i][i] = 1;
        b[i] = potential[i - 1] + 0.01 * spaceCharge;
      } else {
        A[i][i - 1] = 1;
        A[i][i] = -2;
        A[i][i + 1] = 1;
        b[i] = -spaceCharge * this.dx * this.dx / epsilon;
      }
    }

    for (let i = 1; i < this.numPoints - 1; i++) {
      const factor = A[i][i - 1] / A[i - 1][i - 1];
      A[i][i] -= factor * A[i - 1][i];
      b[i] -= factor * b[i - 1];
      A[i][i - 1] = 0;
    }

    potential[this.numPoints - 1] = b[this.numPoints - 1] / A[this.numPoints - 1][this.numPoints - 1];
    for (let i = this.numPoints - 2; i >= 0; i--) {
      potential[i] = (b[i] - A[i][i + 1] * potential[i + 1]) / A[i][i];
    }

    const meanPot = potential.reduce((a, b) => a + b, 0) / this.numPoints;
    return potential.map(p => p - meanPot + 0.01);
  }

  calculateElectricField(potential: number[]): number[] {
    const electricField: number[] = [];
    for (let i = 0; i < this.numPoints; i++) {
      electricField.push(-this.centralDifference(potential, i));
    }
    return electricField;
  }

  calculateNernstPlanckFlux(
    concentration: number[],
    electricField: number[],
    velocity: number,
    charge: number,
    i: number
  ): number {
    const gradC = this.centralDifference(concentration, i);
    const RT = this.R * this.T;
    const mobility = this.D * this.F / RT;

    const diffusionFlux = -this.D * gradC;
    const migrationFlux = -charge * mobility * concentration[i] * electricField[i];
    const convectionFlux = concentration[i] * velocity;

    return diffusionFlux + migrationFlux + convectionFlux;
  }

  solveTransportEquation(
    velocity: number,
    electricField: number[],
    charge: number,
    boundaryConcentration: { left: number; right: number }
  ): number[] {
    const concentration: number[] = new Array(this.numPoints).fill(100);
    const maxIterations = 1000;
    const tolerance = 1e-6;
    const dt = 0.001;

    concentration[0] = boundaryConcentration.left;
    concentration[this.numPoints - 1] = boundaryConcentration.right;

    for (let iter = 0; iter < maxIterations; iter++) {
      const newConcentration = [...concentration];
      let maxChange = 0;

      for (let i = 1; i < this.numPoints - 1; i++) {
        const gradC = this.centralDifference(concentration, i);
        const laplacianC = this.secondDifference(concentration, i);
        const gradPhi = -electricField[i];
        const RT = this.R * this.T;
        const mobility = this.D * this.F / RT;

        const diffusionTerm = this.D * laplacianC;
        const migrationTerm = charge * mobility * (gradC * gradPhi + concentration[i] * this.secondDifference(electricField.map(p => -p), i));
        const convectionTerm = -this.upwindConvection(concentration, velocity, i);

        const dCdt = diffusionTerm + migrationTerm + convectionTerm;
        newConcentration[i] = concentration[i] + dCdt * dt;
        newConcentration[i] = Math.max(1, Math.min(500, newConcentration[i]));

        maxChange = Math.max(maxChange, Math.abs(newConcentration[i] - concentration[i]));
      }

      for (let i = 0; i < this.numPoints; i++) {
        concentration[i] = newConcentration[i];
      }

      if (maxChange < tolerance) break;
    }

    return concentration;
  }

  applyMembraneBoundaryLayer(
    concentration: number[],
    boundaryLayer: number,
    intensity: number,
    isLeftSide: boolean
  ): number[] {
    const result = [...concentration];
    
    for (let i = 0; i < this.numPoints; i++) {
      const x = i / (this.numPoints - 1);
      const distance = Math.abs(x - this.membranePosition);
      
      if (distance < boundaryLayer) {
        const normalizedDist = distance / boundaryLayer;
        const factor = 1 + intensity * Math.pow(1 - normalizedDist, 2);
        result[i] = isLeftSide ? concentration[i] * factor : concentration[i] / factor;
        result[i] = Math.max(1, result[i]);
      }
    }
    
    return result;
  }

  solveCoupled(params: SimulationParams, time: number): CoupledSolution {
    const position: number[] = [];
    for (let i = 0; i < this.numPoints; i++) {
      position.push(i / (this.numPoints - 1));
    }

    let cationConcentration: number[] = new Array(this.numPoints).fill(100);
    let anionConcentration: number[] = new Array(this.numPoints).fill(100);
    let electricPotential: number[] = new Array(this.numPoints).fill(0);
    let electricField: number[] = new Array(this.numPoints).fill(0.1);

    const velocity = params.flowRate * 0.5;
    const limitingCurrent = this.calculateLimitingCurrent(params.flowRate, params.boundaryLayerThickness);
    const effectiveCurrent = Math.min(params.current, limitingCurrent);
    const polarizationIntensity = effectiveCurrent / Math.max(limitingCurrent, 0.01);

    const maxCoupledIterations = 20;
    for (let iter = 0; iter < maxCoupledIterations; iter++) {
      electricPotential = this.solvePoissonEquation(cationConcentration, anionConcentration);
      electricField = this.calculateElectricField(electricPotential);

      const fieldEnhancement = 1 + Math.abs(effectiveCurrent) * 0.5;
      const scaledField = electricField.map(e => e * fieldEnhancement);

      const cationBoundary = { left: 100, right: 100 };
      const anionBoundary = { left: 100, right: 100 };
      
      cationConcentration = this.solveTransportEquation(velocity, scaledField, 1, cationBoundary);
      anionConcentration = this.solveTransportEquation(velocity, scaledField, -1, anionBoundary);

      if (params.current > 0.001) {
        cationConcentration = this.applyMembraneBoundaryLayer(
          cationConcentration,
          params.boundaryLayerThickness,
          polarizationIntensity * 0.8,
          true
        );
        anionConcentration = this.applyMembraneBoundaryLayer(
          anionConcentration,
          params.boundaryLayerThickness,
          polarizationIntensity * 0.8,
          false
        );
      }
    }

    const cationFlux: number[] = [];
    const anionFlux: number[] = [];
    for (let i = 0; i < this.numPoints; i++) {
      cationFlux.push(this.calculateNernstPlanckFlux(cationConcentration, electricField, velocity, 1, i));
      anionFlux.push(this.calculateNernstPlanckFlux(anionConcentration, electricField, velocity, -1, i));
    }

    const currentDensity = cationFlux.map((jPlus, i) => this.F * (jPlus - anionFlux[i]));
    const spaceCharge = cationConcentration.map((cPlus, i) => this.F * (cPlus - anionConcentration[i]));

    const flowAmplitude = Math.min(2 * params.flowRate, 5);
    for (let i = 0; i < this.numPoints; i++) {
      const flowEffect = Math.sin(position[i] * Math.PI * 2 + params.flowRate * time * 5) * flowAmplitude;
      cationConcentration[i] = Math.max(10, cationConcentration[i] + flowEffect);
      anionConcentration[i] = Math.max(10, anionConcentration[i] - flowEffect);
    }

    return {
      position,
      cationConcentration,
      anionConcentration,
      electricPotential,
      electricField,
      cationFlux,
      anionFlux,
      currentDensity,
      spaceCharge
    };
  }

  calculateLimitingCurrent(flowRate: number, boundaryLayerThickness: number): number {
    const baseCurrent = 1.0;
    const flowFactor = 1 + 1.5 * Math.pow(flowRate + 0.01, 0.5);
    const thicknessFactor = 0.1 / Math.max(boundaryLayerThickness, 0.01);
    return baseCurrent * flowFactor * thicknessFactor;
  }

  calculateMembranePotential(solution: CoupledSolution): number {
    const midIndex = Math.floor(this.numPoints / 2);
    const leftCation = solution.cationConcentration[Math.max(0, midIndex - 20)];
    const rightCation = solution.cationConcentration[Math.min(this.numPoints - 1, midIndex + 20)];

    if (rightCation <= 0.001 || leftCation <= 0.001) return 0;

    const ratio = Math.max(leftCation / rightCation, 0.1);
    return (this.R * this.T / this.F) * Math.log(ratio) * 1000;
  }

  calculateOverpotential(current: number, limitingCurrent: number): number {
    if (current >= limitingCurrent) return 500;
    if (current <= 0) return 0;
    
    const normalizedCurrent = current / limitingCurrent;
    const denominator = Math.pow(Math.max(1 - normalizedCurrent, 0.001), 2);
    const overpotential = 5 * normalizedCurrent / denominator;
    
    return Math.min(overpotential, 200);
  }

  calculateOhmicPotential(current: number): number {
    return current * 10;
  }
}

export const solveCoupledTransport = (
  params: SimulationParams,
  time: number
): CoupledSolution => {
  const solver = new CoupledTransportSolver(200);
  return solver.solveCoupled(params, time);
};

export const generateCoupledIVCurve = (
  flowRate: number,
  boundaryLayerThickness: number
): Array<{
  current: number;
  voltage: number;
  limitingCurrent: number;
  ohmicPotential: number;
  overpotential: number;
  nemstPotential: number;
  maxConcentrationPolarization: number;
}> => {
  const solver = new CoupledTransportSolver(100);
  const limitingCurrent = solver.calculateLimitingCurrent(flowRate, boundaryLayerThickness);
  const points: Array<{
    current: number;
    voltage: number;
    limitingCurrent: number;
    ohmicPotential: number;
    overpotential: number;
    nemstPotential: number;
    maxConcentrationPolarization: number;
  }> = [];

  let prevVoltage = 0;
  for (let i = 0; i <= 50; i++) {
    const current = (i / 50) * limitingCurrent * 1.5;
    const solution = solver.solveCoupled(
      { current, flowRate, boundaryLayerThickness, membranePotential: 0 },
      0
    );
    
    const nemstPotential = solver.calculateMembranePotential(solution);
    const ohmicPotential = solver.calculateOhmicPotential(current);
    const overpotential = solver.calculateOverpotential(current, limitingCurrent);
    const polarizationFactor = Math.max(1, current / Math.max(limitingCurrent * 0.01, 0.001));
    const nemstContribution = Math.abs(nemstPotential) * Math.min(polarizationFactor, 10);
    const totalVoltage = nemstContribution + ohmicPotential + overpotential;
    
    const finalVoltage = Math.max(totalVoltage, prevVoltage + 0.1);
    prevVoltage = finalVoltage;

    const polarizationRatio = 1 + (current / Math.max(limitingCurrent, 0.01)) * 0.8;
    const maxConcentrationPolarization = polarizationRatio * (1 + current * 0.3);

    points.push({
      current,
      voltage: finalVoltage,
      limitingCurrent,
      ohmicPotential,
      overpotential,
      nemstPotential,
      maxConcentrationPolarization,
    });
  }

  return points;
};
