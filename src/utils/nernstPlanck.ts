import { CONSTANTS, SimulationParams, ConcentrationData, IonParticle, IVCurvePoint } from '../types';

export const calculateLimitingCurrentDensity = (
  flowRate: number,
  boundaryLayerThickness: number,
  bulkConcentration: number = 100
): number => {
  const baseCurrent = 1.0;
  const flowFactor = 1 + 1.5 * Math.pow(flowRate + 0.01, 0.5);
  const thicknessFactor = 0.1 / Math.max(boundaryLayerThickness, 0.01);
  
  return baseCurrent * flowFactor * thicknessFactor;
};

export const calculateNernstPlanck = (
  params: SimulationParams,
  time: number
): ConcentrationData => {
  const numPoints = 200;
  const position: number[] = [];
  const cationConcentration: number[] = [];
  const anionConcentration: number[] = [];

  const baseConcentration = 100;
  const boundaryLayer = params.boundaryLayerThickness;
  const membranePosition = CONSTANTS.MEMBRANE_POSITION;

  const limitingCurrent = calculateLimitingCurrentDensity(params.flowRate, boundaryLayer);
  const effectiveCurrent = Math.min(params.current, limitingCurrent);

  for (let i = 0; i < numPoints; i++) {
    const x = i / numPoints;
    position.push(x);

    const distanceFromMembrane = Math.abs(x - membranePosition);

    let cCation = baseConcentration;
    let cAnion = baseConcentration;

    if (params.current > 0.001 && distanceFromMembrane < boundaryLayer) {
      const normalizedDist = distanceFromMembrane / boundaryLayer;

      const polarizationIntensity = effectiveCurrent / Math.max(limitingCurrent, 0.001);
      const polarizationFactor = 1 + polarizationIntensity * 1.5 * Math.pow(1 - normalizedDist, 2);

      if (x < membranePosition) {
        cCation = baseConcentration * polarizationFactor;
        cAnion = baseConcentration / polarizationFactor;
      } else {
        cCation = baseConcentration / polarizationFactor;
        cAnion = baseConcentration * polarizationFactor;
      }
    }

    const flowAmplitude = Math.min(2 * params.flowRate, 5);
    const flowEffect = Math.sin(x * Math.PI * 2 + params.flowRate * time * 5) * flowAmplitude;

    cCation = Math.max(10, cCation + flowEffect);
    cAnion = Math.max(10, cAnion - flowEffect);

    cationConcentration.push(cCation);
    anionConcentration.push(cAnion);
  }

  return { position, cationConcentration, anionConcentration };
};

export const calculateMembranePotential = (concentrationData: ConcentrationData): number => {
  const midIndex = Math.floor(concentrationData.position.length / 2);
  const leftCation = concentrationData.cationConcentration[midIndex - 20] || 1;
  const rightCation = concentrationData.cationConcentration[midIndex + 20] || 1;

  if (rightCation <= 0.001 || leftCation <= 0.001) return 0;

  const ratio = Math.max(leftCation / rightCation, 0.1);
  return (CONSTANTS.GAS_CONSTANT * CONSTANTS.TEMPERATURE / CONSTANTS.FARADAY) * Math.log(ratio) * 1000;
};

export const calculateOhmicPotential = (current: number, membraneResistance: number = 10): number => {
  return current * membraneResistance;
};

export const calculateOverpotential = (current: number, limitingCurrent: number): number => {
  if (current >= limitingCurrent) return 500;
  if (current <= 0) return 0;
  
  const normalizedCurrent = current / limitingCurrent;
  const denominator = Math.pow(Math.max(1 - normalizedCurrent, 0.001), 2);
  const overpotential = 5 * normalizedCurrent / denominator;
  
  return Math.min(overpotential, 200);
};

export const generateIVCurveData = (
  flowRate: number,
  boundaryLayerThickness: number
): IVCurvePoint[] => {
  const points: IVCurvePoint[] = [];
  const limitingCurrent = calculateLimitingCurrentDensity(flowRate, boundaryLayerThickness);

  for (let i = 0; i <= 50; i++) {
    const current = (i / 50) * limitingCurrent * 1.5;
    const concData = calculateNernstPlanck(
      { current, flowRate, boundaryLayerThickness, membranePotential: 0 },
      0
    );
    const nemstPotential = calculateMembranePotential(concData);
    const ohmicPotential = calculateOhmicPotential(current);
    const overpotential = calculateOverpotential(current, limitingCurrent);
    const totalVoltage = nemstPotential + ohmicPotential + overpotential;

    points.push({
      current,
      voltage: totalVoltage,
      limitingCurrent,
      ohmicPotential,
      overpotential,
      nemstPotential
    });
  }

  return points;
};

export const updateParticles = (
  particles: IonParticle[],
  params: SimulationParams,
  dt: number
): IonParticle[] => {
  const limitingCurrent = calculateLimitingCurrentDensity(
    params.flowRate,
    params.boundaryLayerThickness
  );
  const effectiveCurrent = Math.min(params.current, limitingCurrent);

  const electricFieldStrength = effectiveCurrent * 2;
  const flowVelocity = params.flowRate * 0.5;

  return particles.map(particle => {
    let { x, y, vx, vy, charge } = particle;

    const electricForce = charge * electricFieldStrength * 0.1;
    vx += electricForce * dt;
    vx += flowVelocity * dt;

    const diffusionCoeff = 0.01;
    vx += (Math.random() - 0.5) * diffusionCoeff;
    vy += (Math.random() - 0.5) * diffusionCoeff;

    const friction = 0.98;
    vx *= friction;
    vy *= friction;

    x += vx * dt;
    y += vy * dt;

    if (x < 0) {
      x = 0;
      vx = Math.abs(vx) * 0.5;
    }
    if (x > 1) {
      x = 1;
      vx = -Math.abs(vx) * 0.5;
    }
    if (y < 0.1) {
      y = 0.1;
      vy = Math.abs(vy) * 0.5;
    }
    if (y > 0.9) {
      y = 0.9;
      vy = -Math.abs(vy) * 0.5;
    }

    const membraneX = CONSTANTS.MEMBRANE_POSITION;
    if (Math.abs(x - membraneX) < 0.01) {
      if (charge > 0 && x > membraneX) {
        x = membraneX + 0.01;
        vx = -Math.abs(vx) * 0.3;
      } else if (charge < 0 && x < membraneX) {
        x = membraneX - 0.01;
        vx = Math.abs(vx) * 0.3;
      }
    }

    return { ...particle, x, y, vx, vy };
  });
};

export const initializeParticles = (count: number): IonParticle[] => {
  const particles: IonParticle[] = [];
  for (let i = 0; i < count; i++) {
    const isCation = i < count / 2;
    particles.push({
      x: Math.random(),
      y: 0.2 + Math.random() * 0.6,
      vx: (Math.random() - 0.5) * 0.1,
      vy: (Math.random() - 0.5) * 0.1,
      charge: isCation ? 1 : -1,
      radius: isCation ? 4 : 3,
    });
  }
  return particles;
};

export const calculateFlux = (
  concentration: number,
  concentrationGradient: number,
  potentialGradient: number,
  flowVelocity: number,
  charge: number
): number => {
  const diffusionTerm = -CONSTANTS.DIFFUSION_COEFFICIENT * concentrationGradient;
  const migrationCoeff = charge * CONSTANTS.FARADAY / (CONSTANTS.GAS_CONSTANT * CONSTANTS.TEMPERATURE);
  const migrationTerm = -migrationCoeff * CONSTANTS.DIFFUSION_COEFFICIENT * concentration * potentialGradient;
  const convectionTerm = concentration * flowVelocity;

  return diffusionTerm + migrationTerm + convectionTerm;
};
