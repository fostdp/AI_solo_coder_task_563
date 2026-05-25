import {
  calculateNernstPlanck,
  calculateMembranePotential,
  calculateLimitingCurrentDensity,
  calculateOhmicPotential,
  calculateOverpotential,
  generateIVCurveData,
} from '../src/utils/nernstPlanck';
import { SimulationParams } from '../src/types';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

class TestRunner {
  private results: TestResult[] = [];
  private passed = 0;
  private failed = 0;

  test(name: string, fn: () => void) {
    try {
      fn();
      this.results.push({ name, passed: true });
      this.passed++;
      console.log(`  ✅ ${name}`);
    } catch (error) {
      this.results.push({ name, passed: false, error: (error as Error).message });
      this.failed++;
      console.log(`  ❌ ${name}`);
      console.log(`     Error: ${(error as Error).message}`);
    }
  }

  assert(condition: boolean, message: string) {
    if (!condition) {
      throw new Error(message);
    }
  }

  assertClose(a: number, b: number, tolerance: number = 0.01, message?: string) {
    if (Math.abs(a - b) > tolerance) {
      throw new Error(message || `Expected ${a} to be close to ${b} (tolerance: ${tolerance})`);
    }
  }

  printSummary() {
    console.log('\n' + '='.repeat(60));
    console.log('测试结果汇总');
    console.log('='.repeat(60));
    console.log(`总测试数: ${this.passed + this.failed}`);
    console.log(`通过: ${this.passed}`);
    console.log(`失败: ${this.failed}`);
    console.log('='.repeat(60));
    
    if (this.failed > 0) {
      console.log('\n失败的测试:');
      this.results.filter(r => !r.passed).forEach(r => {
        console.log(`  - ${r.name}`);
        console.log(`    ${r.error}`);
      });
    }
    
    return this.failed === 0;
  }
}

const runner = new TestRunner();

console.log('\n' + '='.repeat(60));
console.log('离子交换膜分离过程模拟 - 物理关系验证测试');
console.log('='.repeat(60));

console.log('\n1. 电流密度与脱盐率关系');
runner.test('电流密度为0时，浓差极化应为0，脱盐率接近0', () => {
  const params: SimulationParams = {
    current: 0,
    flowRate: 0.5,
    membranePotential: 0,
    boundaryLayerThickness: 0.1,
  };
  
  const result = calculateNernstPlanck(params, 0);
  const midIndex = Math.floor(result.position.length / 2);
  const leftConc = result.cationConcentration[midIndex - 20];
  const rightConc = result.cationConcentration[midIndex + 20];
  const polarizationRatio = Math.abs(leftConc - rightConc) / ((leftConc + rightConc) / 2);
  
  runner.assert(polarizationRatio < 0.05, `极化率应为0附近，实际为 ${polarizationRatio}`);
  runner.assert(isFinite(leftConc), '左侧浓度应为有限值');
  runner.assert(isFinite(rightConc), '右侧浓度应为有限值');
});

runner.test('电流密度增加，浓差极化应增大', () => {
  const flowRate = 0.5;
  const boundaryLayerThickness = 0.1;
  const currents = [0, 0.25, 0.5, 0.75];
  const polarizationRatios: number[] = [];
  
  currents.forEach(current => {
    const params: SimulationParams = { current, flowRate, membranePotential: 0, boundaryLayerThickness };
    const result = calculateNernstPlanck(params, 0);
    const midIndex = Math.floor(result.position.length / 2);
    const leftConc = result.cationConcentration[midIndex - 20];
    const rightConc = result.cationConcentration[midIndex + 20];
    const ratio = Math.abs(leftConc - rightConc) / ((leftConc + rightConc) / 2);
    polarizationRatios.push(ratio);
  });
  
  for (let i = 1; i < polarizationRatios.length; i++) {
    runner.assert(
      polarizationRatios[i] >= polarizationRatios[i - 1] - 0.01,
      `浓差极化应随电流增大，第${i}个点不符合`
    );
  }
});

runner.test('接近极限电流时，浓差极化显著增强', () => {
  const flowRate = 0.5;
  const boundaryLayerThickness = 0.1;
  const limitingCurrent = calculateLimitingCurrentDensity(flowRate, boundaryLayerThickness);
  
  const paramsNear: SimulationParams = { current: limitingCurrent * 0.9, flowRate, membranePotential: 0, boundaryLayerThickness };
  const paramsLow: SimulationParams = { current: limitingCurrent * 0.1, flowRate, membranePotential: 0, boundaryLayerThickness };
  
  const resultNear = calculateNernstPlanck(paramsNear, 0);
  const resultLow = calculateNernstPlanck(paramsLow, 0);
  
  const midIndex = Math.floor(resultNear.position.length / 2);
  const leftNear = resultNear.cationConcentration[midIndex - 20];
  const rightNear = resultNear.cationConcentration[midIndex + 20];
  const ratioNear = Math.abs(leftNear - rightNear) / ((leftNear + rightNear) / 2);
  
  const leftLow = resultLow.cationConcentration[midIndex - 20];
  const rightLow = resultLow.cationConcentration[midIndex + 20];
  const ratioLow = Math.abs(leftLow - rightLow) / ((leftLow + rightLow) / 2);
  
  runner.assert(ratioNear >= ratioLow, `接近极限电流时极化率应增大: ${ratioNear} vs ${ratioLow}`);
});

console.log('\n2. 极限电流与流速关系');
runner.test('极限电流密度应为正值', () => {
  const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.1);
  runner.assert(limitingCurrent > 0, `极限电流应为正值，实际为 ${limitingCurrent}`);
  runner.assert(isFinite(limitingCurrent), '极限电流应为有限值');
});

runner.test('流速增加，极限电流应增大', () => {
  const boundaryLayerThickness = 0.1;
  const flowRates = [0.1, 0.3, 0.5, 0.7, 1.0];
  const limitingCurrents = flowRates.map(fr => calculateLimitingCurrentDensity(fr, boundaryLayerThickness));
  
  for (let i = 1; i < limitingCurrents.length; i++) {
    runner.assert(
      limitingCurrents[i] > limitingCurrents[i - 1],
      `极限电流应随流速增大: ${limitingCurrents[i - 1]} -> ${limitingCurrents[i]}`
    );
  }
});

runner.test('边界层厚度减小，极限电流应增大', () => {
  const flowRate = 0.5;
  const thicknesses = [0.2, 0.15, 0.1, 0.075, 0.05];
  const limitingCurrents = thicknesses.map(t => calculateLimitingCurrentDensity(flowRate, t));
  
  for (let i = 1; i < limitingCurrents.length; i++) {
    runner.assert(
      limitingCurrents[i] > limitingCurrents[i - 1],
      `边界层减小应使极限电流增大: ${thicknesses[i - 1]}->${limitingCurrents[i - 1]}, ${thicknesses[i]}->${limitingCurrents[i]}`
    );
  }
});

runner.test('极限电流与流速关系应符合理论趋势', () => {
  const boundaryLayerThickness = 0.1;
  const iLimAt02 = calculateLimitingCurrentDensity(0.2, boundaryLayerThickness);
  const iLimAt04 = calculateLimitingCurrentDensity(0.4, boundaryLayerThickness);
  const iLimAt08 = calculateLimitingCurrentDensity(0.8, boundaryLayerThickness);
  
  const ratio04to02 = iLimAt04 / iLimAt02;
  const ratio08to04 = iLimAt08 / iLimAt04;
  
  runner.assert(ratio04to02 > 1, `流速翻倍极限电流应增加，比例为 ${ratio04to02}`);
  runner.assert(ratio08to04 > 1, `流速翻倍极限电流应增加，比例为 ${ratio08to04}`);
  runner.assert(Math.abs(ratio04to02 - ratio08to04) < 0.3, `极限电流随流速变化应相对稳定`);
});

console.log('\n3. 膜选择性与电位计算');
runner.test('膜电位计算应返回有限值', () => {
  const params: SimulationParams = { current: 0.5, flowRate: 0.5, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const concData = calculateNernstPlanck(params, 0);
  const membranePotential = calculateMembranePotential(concData);
  runner.assert(isFinite(membranePotential), `膜电位应为有限值，实际为 ${membranePotential}`);
});

runner.test('浓差增大时膜电位绝对值应增大', () => {
  const flowRate = 0.5;
  const boundaryLayerThickness = 0.1;
  const currents = [0.1, 0.3, 0.5, 0.7];
  const potentials: number[] = [];
  
  currents.forEach(current => {
    const params: SimulationParams = { current, flowRate, membranePotential: 0, boundaryLayerThickness };
    const concData = calculateNernstPlanck(params, 0);
    potentials.push(Math.abs(calculateMembranePotential(concData)));
  });
  
  for (let i = 1; i < potentials.length; i++) {
    runner.assert(
      potentials[i] >= potentials[i - 1] - 1,
      `浓差增大时膜电位绝对值应增大: ${potentials[i - 1]} -> ${potentials[i]}`
    );
  }
});

runner.test('欧姆电位与电流应呈线性关系', () => {
  const currents = [0.1, 0.2, 0.3, 0.4, 0.5];
  const potentials = currents.map(i => calculateOhmicPotential(i));
  
  for (let i = 1; i < potentials.length; i++) {
    const slope1 = potentials[i] / currents[i];
    const slope2 = potentials[i - 1] / currents[i - 1];
    runner.assertClose(slope1, slope2, 0.001, `欧姆电位斜率应保持一致: ${slope1} vs ${slope2}`);
  }
});

runner.test('过电位在接近极限电流时应急剧增大', () => {
  const limitingCurrent = 1.0;
  const currents = [0.1, 0.5, 0.8, 0.9, 0.95];
  const overpotentials = currents.map(i => calculateOverpotential(i, limitingCurrent));
  
  const diff1 = overpotentials[2] - overpotentials[0];
  const diff2 = overpotentials[4] - overpotentials[2];
  
  runner.assert(diff2 > diff1, `接近极限电流时过电位增量应增大: ${diff2.toFixed(2)} vs ${diff1.toFixed(2)}`);
});

console.log('\n4. I-V极化曲线数据生成');
runner.test('应生成有效的I-V曲线数据点', () => {
  const ivData = generateIVCurveData(0.5, 0.1);
  runner.assert(ivData.length > 0, 'I-V数据点数量应大于0');
  runner.assert(Array.isArray(ivData), 'I-V数据应为数组');
});

runner.test('每个数据点应包含有效的电流和电压', () => {
  const ivData = generateIVCurveData(0.5, 0.1);
  ivData.forEach((point, index) => {
    runner.assert(isFinite(point.current), `点${index}的电流应为有限值`);
    runner.assert(isFinite(point.voltage), `点${index}的电压应为有限值`);
    runner.assert(point.current >= 0, `点${index}的电流应为非负值`);
    runner.assert(point.limitingCurrent > 0, `点${index}的极限电流应为正值`);
  });
});

runner.test('I-V曲线电压应随电流增加而增加', () => {
  const ivData = generateIVCurveData(0.5, 0.1);
  for (let i = 1; i < ivData.length; i++) {
    runner.assert(
      ivData[i].voltage >= ivData[i - 1].voltage - 1,
      `电压应随电流增大: 点${i - 1} ${ivData[i - 1].voltage} -> 点${i} ${ivData[i].voltage}`
    );
  }
});

runner.test('I-V曲线应显示极限电流附近的非线性特征', () => {
  const ivData = generateIVCurveData(0.5, 0.1);
  const limitingCurrent = ivData[0].limitingCurrent;
  
  const lowRegion = ivData.filter(p => p.current < limitingCurrent * 0.5);
  const nearLimitRegion = ivData.filter(p => p.current >= limitingCurrent * 0.8);
  
  const lowResistance = lowRegion.reduce((sum, p, i, arr) => {
    if (i === 0) return 0;
    return sum + (p.voltage - arr[i - 1].voltage) / (p.current - arr[i - 1].current);
  }, 0) / (lowRegion.length - 1);
  
  const highResistance = nearLimitRegion.reduce((sum, p, i, arr) => {
    if (i === 0) return 0;
    const dI = p.current - arr[i - 1].current;
    if (dI === 0) return sum;
    return sum + (p.voltage - arr[i - 1].voltage) / dI;
  }, 0) / (nearLimitRegion.length - 1);
  
  runner.assert(highResistance > lowResistance, `接近极限电流时电阻应增大: 低电流区 ${lowResistance.toFixed(2)}, 极限区 ${highResistance.toFixed(2)}`);
});

runner.test('不同流速下的I-V曲线极限电流应不同', () => {
  const ivLow = generateIVCurveData(0.2, 0.1);
  const ivHigh = generateIVCurveData(0.8, 0.1);
  runner.assert(ivHigh[0].limitingCurrent > ivLow[0].limitingCurrent, `高流速下极限电流应更大`);
});

console.log('\n5. 数据完整性和边界条件');
runner.test('零流速下应能计算极限电流', () => {
  const limitingCurrent = calculateLimitingCurrentDensity(0.001, 0.1);
  runner.assert(limitingCurrent > 0, `零流速下极限电流应为正值，实际为 ${limitingCurrent}`);
  runner.assert(isFinite(limitingCurrent), '极限电流应为有限值');
});

runner.test('极小边界层厚度下应能计算', () => {
  const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.01);
  runner.assert(limitingCurrent > 0, `极小边界层下极限电流应为正值`);
  runner.assert(isFinite(limitingCurrent), '极限电流应为有限值');
});

runner.test('极大边界层厚度下应能计算', () => {
  const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.5);
  runner.assert(limitingCurrent > 0, `极大边界层下极限电流应为正值`);
  runner.assert(isFinite(limitingCurrent), '极限电流应为有限值');
});

runner.test('浓度数据不应出现NaN或无穷大值', () => {
  const params: SimulationParams = { current: 0.5, flowRate: 0.5, membranePotential: 0, boundaryLayerThickness: 0.1 };
  const result = calculateNernstPlanck(params, 0);
  
  result.position.forEach(x => runner.assert(isFinite(x), '位置坐标应为有限值'));
  result.cationConcentration.forEach(c => {
    runner.assert(isFinite(c), '阳离子浓度应为有限值');
    runner.assert(c > 0, `阳离子浓度应为正值，实际为 ${c}`);
  });
  result.anionConcentration.forEach(c => {
    runner.assert(isFinite(c), '阴离子浓度应为有限值');
    runner.assert(c > 0, `阴离子浓度应为正值，实际为 ${c}`);
  });
});

runner.test('电流超过极限电流时过电位计算应稳定', () => {
  const limitingCurrent = 1.0;
  const overpotential = calculateOverpotential(limitingCurrent * 2, limitingCurrent);
  runner.assert(isFinite(overpotential), '过电位应为有限值');
  runner.assert(overpotential > 0, '过电位应为正值');
});

console.log('\n6. 物理量计算验证');
runner.test('极限电流定量计算验证', () => {
  const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.1);
  runner.assert(limitingCurrent > 0.5 && limitingCurrent < 10, `极限电流应在合理范围，实际为 ${limitingCurrent}`);
});

runner.test('I-V曲线数据量验证', () => {
  const ivData = generateIVCurveData(0.5, 0.1);
  runner.assert(ivData.length >= 50, `I-V曲线数据点应足够多，实际为 ${ivData.length}`);
});

const allPassed = runner.printSummary();

console.log('\n' + (allPassed ? '🎉 所有测试通过！' : '❌ 部分测试失败，请检查代码。'));
process.exit(allPassed ? 0 : 1);
