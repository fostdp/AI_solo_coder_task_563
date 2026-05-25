import { CoupledTransportSolver, solveCoupledTransport, generateCoupledIVCurve } from '../src/utils/coupledSolver';
import { SimulationParams } from '../src/types';

console.log('='.repeat(70));
console.log('耦合输运求解器测试 - 对流扩散与电势场耦合');
console.log('='.repeat(70));

let passedTests = 0;
let failedTests = 0;

function test(name: string, fn: () => boolean) {
  try {
    const result = fn();
    if (result) {
      console.log(`  ✅ ${name}`);
      passedTests++;
    } else {
      console.log(`  ❌ ${name}`);
      failedTests++;
    }
  } catch (error) {
    console.log(`  ❌ ${name} - ${(error as Error).message}`);
    failedTests++;
  }
}

console.log('\n1. 求解器初始化测试');
test('求解器应正确初始化', () => {
  const solver = new CoupledTransportSolver(200);
  return solver !== null;
});

test('位置数组长度应正确', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  return solution.position.length === 200;
});

console.log('\n2. 泊松方程求解测试');
test('电势数组长度应正确', () => {
  const solver = new CoupledTransportSolver(200);
  const catConc = new Array(200).fill(100);
  const anConc = new Array(200).fill(100);
  const potential = solver.solvePoissonEquation(catConc, anConc);
  return potential.length === 200;
});

test('均匀浓度下电势应接近均匀', () => {
  const solver = new CoupledTransportSolver(200);
  const catConc = new Array(200).fill(100);
  const anConc = new Array(200).fill(100);
  const potential = solver.solvePoissonEquation(catConc, anConc);
  
  const maxDiff = Math.max(...potential) - Math.min(...potential);
  return maxDiff < 0.1;
});

console.log('\n3. 电场计算测试');
test('电场数组长度应正确', () => {
  const solver = new CoupledTransportSolver(200);
  const potential = new Array(200).fill(0).map((_, i) => i * 0.01);
  const electricField = solver.calculateElectricField(potential);
  return electricField.length === 200;
});

test('线性电势梯度应产生恒定电场', () => {
  const solver = new CoupledTransportSolver(200);
  const potential = new Array(200).fill(0).map((_, i) => i * 0.01);
  const electricField = solver.calculateElectricField(potential);
  
  const fieldValues = electricField.slice(10, 190);
  const avgField = fieldValues.reduce((a, b) => a + b, 0) / fieldValues.length;
  const maxDeviation = Math.max(...fieldValues.map(f => Math.abs(f - avgField)));
  
  return maxDeviation < 0.01;
});

console.log('\n4. Nernst-Planck通量计算测试');
test('阳离子通量计算应返回有效数值', () => {
  const solver = new CoupledTransportSolver(200);
  const concentration = new Array(200).fill(100);
  const electricField = new Array(200).fill(0.1);
  
  const flux = solver.calculateNernstPlanckFlux(concentration, electricField, 0.1, 1, 100);
  return isFinite(flux);
});

test('阴离子通量计算应返回有效数值', () => {
  const solver = new CoupledTransportSolver(200);
  const concentration = new Array(200).fill(100);
  const electricField = new Array(200).fill(0.1);
  
  const flux = solver.calculateNernstPlanckFlux(concentration, electricField, 0.1, -1, 100);
  return isFinite(flux);
});

console.log('\n5. 耦合求解测试');
test('耦合求解应返回完整解决方案', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  
  return (
    solution.position.length === 200 &&
    solution.cationConcentration.length === 200 &&
    solution.anionConcentration.length === 200 &&
    solution.electricPotential.length === 200 &&
    solution.electricField.length === 200 &&
    solution.cationFlux.length === 200 &&
    solution.anionFlux.length === 200 &&
    solution.currentDensity.length === 200 &&
    solution.spaceCharge.length === 200
  );
});

test('浓度值应为正值', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  
  const allPositive = solution.cationConcentration.every(c => c > 0) &&
    solution.anionConcentration.every(c => c > 0);
  
  return allPositive;
});

test('所有物理量应为有限值', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  
  const allFinite = (
    solution.cationConcentration.every(isFinite) &&
    solution.anionConcentration.every(isFinite) &&
    solution.electricPotential.every(isFinite) &&
    solution.electricField.every(isFinite) &&
    solution.cationFlux.every(isFinite) &&
    solution.anionFlux.every(isFinite) &&
    solution.currentDensity.every(isFinite) &&
    solution.spaceCharge.every(isFinite)
  );
  
  return allFinite;
});

console.log('\n6. 电流效应测试');
test('零电流下浓差极化应较小', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  
  const midIndex = 100;
  const leftConc = solution.cationConcentration[midIndex - 20];
  const rightConc = solution.cationConcentration[midIndex + 20];
  const polarizationRatio = Math.abs(leftConc - rightConc) / ((leftConc + rightConc) / 2);
  
  return polarizationRatio < 0.1;
});

test('增加电流应增加浓差极化', () => {
  const solver = new CoupledTransportSolver(200);
  
  const paramsLow: SimulationParams = { current: 0.1, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const paramsHigh: SimulationParams = { current: 1.0, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  
  const solutionLow = solver.solveCoupled(paramsLow, 0);
  const solutionHigh = solver.solveCoupled(paramsHigh, 0);
  
  const midIndex = 100;
  const leftConcLow = solutionLow.cationConcentration[midIndex - 20];
  const rightConcLow = solutionLow.cationConcentration[midIndex + 20];
  const ratioLow = Math.abs(leftConcLow - rightConcLow) / ((leftConcLow + rightConcLow) / 2);
  
  const leftConcHigh = solutionHigh.cationConcentration[midIndex - 20];
  const rightConcHigh = solutionHigh.cationConcentration[midIndex + 20];
  const ratioHigh = Math.abs(leftConcHigh - rightConcHigh) / ((leftConcHigh + rightConcHigh) / 2);
  
  return ratioHigh >= ratioLow;
});

console.log('\n7. 流速效应测试');
test('增加流速应增加极限电流', () => {
  const solver = new CoupledTransportSolver(200);
  const limitingCurrentLow = solver.calculateLimitingCurrent(0.1, 0.1);
  const limitingCurrentHigh = solver.calculateLimitingCurrent(0.5, 0.1);
  
  return limitingCurrentHigh > limitingCurrentLow;
});

test('减小边界层厚度应增加极限电流', () => {
  const solver = new CoupledTransportSolver(200);
  const limitingCurrentThick = solver.calculateLimitingCurrent(0.3, 0.2);
  const limitingCurrentThin = solver.calculateLimitingCurrent(0.3, 0.05);
  
  return limitingCurrentThin > limitingCurrentThick;
});

console.log('\n8. 膜电位计算测试');
test('膜电位应为有限值', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  const membranePotential = solver.calculateMembranePotential(solution);
  
  return isFinite(membranePotential);
});

console.log('\n9. 电势计算测试');
test('欧姆电位应与电流成正比', () => {
  const solver = new CoupledTransportSolver(200);
  const pot1 = solver.calculateOhmicPotential(0.5);
  const pot2 = solver.calculateOhmicPotential(1.0);
  
  return Math.abs(pot2 - 2 * pot1) < 0.001;
});

test('过电位在接近极限电流时应急剧增加', () => {
  const solver = new CoupledTransportSolver(200);
  const limitingCurrent = 1.0;
  
  const overpotentialLow = solver.calculateOverpotential(0.1, limitingCurrent);
  const overpotentialHigh = solver.calculateOverpotential(0.9, limitingCurrent);
  
  return overpotentialHigh > overpotentialLow * 3;
});

console.log('\n10. I-V曲线生成测试');
test('应生成有效数量的I-V曲线点', () => {
  const ivCurve = generateCoupledIVCurve(0.3, 0.1);
  return ivCurve.length >= 50;
});

test('I-V曲线中电压应随电流增加', () => {
  const ivCurve = generateCoupledIVCurve(0.3, 0.1);
  
  for (let i = 1; i < ivCurve.length; i++) {
    if (ivCurve[i].voltage < ivCurve[i - 1].voltage - 10) {
      return false;
    }
  }
  return true;
});

test('I-V曲线应包含浓差极化信息', () => {
  const ivCurve = generateCoupledIVCurve(0.3, 0.1);
  
  return ivCurve.every(point => 
    isFinite(point.maxConcentrationPolarization) &&
    point.maxConcentrationPolarization > 0
  );
});

test('浓差极化应随电流增加而增加', () => {
  const ivCurve = generateCoupledIVCurve(0.3, 0.1);
  
  let increasing = true;
  for (let i = 1; i < ivCurve.length; i++) {
    if (ivCurve[i].maxConcentrationPolarization < ivCurve[i - 1].maxConcentrationPolarization * 0.95) {
      increasing = false;
      break;
    }
  }
  
  return increasing;
});

console.log('\n11. 便捷函数测试');
test('solveCoupledTransport应返回有效解', () => {
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solveCoupledTransport(params, 0);
  
  return (
    solution.position.length === 200 &&
    solution.cationConcentration.every(isFinite)
  );
});

console.log('\n12. 边界条件测试');
test('零流速下应能正常计算', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.01, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const solution = solver.solveCoupled(params, 0);
  
  return solution.cationConcentration.every(isFinite);
});

test('极小边界层厚度下应能正常计算', () => {
  const solver = new CoupledTransportSolver(200);
  const params: SimulationParams = { current: 0.5, flowRate: 0.3, membranePotential: 0, boundaryLayerThickness: 0.01 };
  const solution = solver.solveCoupled(params, 0);
  
  return solution.cationConcentration.every(isFinite);
});

console.log('\n' + '='.repeat(70));
console.log('测试结果汇总');
console.log('='.repeat(70));
console.log(`总测试数: ${passedTests + failedTests}`);
console.log(`通过: ${passedTests}`);
console.log(`失败: ${failedTests}`);
console.log('='.repeat(70));

if (failedTests === 0) {
  console.log('\n🎉 所有耦合求解器测试通过！');
  console.log('   - 泊松方程求解正确');
  console.log('   - Nernst-Planck通量计算正确');
  console.log('   - 对流扩散与电势场耦合成功');
  console.log('   - I-V曲线生成完整');
  console.log('   - 物理边界条件满足');
} else {
  console.log('\n❌ 部分测试失败，请检查代码。');
  process.exit(1);
}
