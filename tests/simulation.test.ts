import {
  calculateNernstPlanck,
  calculateMembranePotential,
  calculateLimitingCurrentDensity,
  calculateOhmicPotential,
  calculateOverpotential,
  generateIVCurveData,
} from '../src/utils/nernstPlanck';
import { CONSTANTS, SimulationParams } from '../src/types';

describe('离子交换膜分离过程模拟 - 物理关系验证', () => {
  describe('1. 电流密度与脱盐率关系', () => {
    test('电流密度为0时，浓差极化应为0，脱盐率接近0', () => {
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
      
      expect(polarizationRatio).toBeLessThan(0.01);
      expect(isFinite(leftConc)).toBe(true);
      expect(isFinite(rightConc)).toBe(true);
    });

    test('电流密度增加，浓差极化应增大', () => {
      const flowRate = 0.5;
      const boundaryLayerThickness = 0.1;
      
      const currents = [0, 0.25, 0.5, 0.75, 1.0];
      const polarizationRatios: number[] = [];
      
      currents.forEach(current => {
        const params: SimulationParams = {
          current,
          flowRate,
          membranePotential: 0,
          boundaryLayerThickness,
        };
        
        const result = calculateNernstPlanck(params, 0);
        const midIndex = Math.floor(result.position.length / 2);
        const leftConc = result.cationConcentration[midIndex - 20];
        const rightConc = result.cationConcentration[midIndex + 20];
        const ratio = Math.abs(leftConc - rightConc) / ((leftConc + rightConc) / 2);
        polarizationRatios.push(ratio);
      });
      
      for (let i = 1; i < polarizationRatios.length; i++) {
        expect(polarizationRatios[i]).toBeGreaterThanOrEqual(polarizationRatios[i - 1] - 0.01);
      }
    });

    test('接近极限电流时，浓差极化显著增强', () => {
      const flowRate = 0.5;
      const boundaryLayerThickness = 0.1;
      const limitingCurrent = calculateLimitingCurrentDensity(flowRate, boundaryLayerThickness);
      
      const paramsNearLimiting: SimulationParams = {
        current: limitingCurrent * 0.9,
        flowRate,
        membranePotential: 0,
        boundaryLayerThickness,
      };
      
      const paramsLow: SimulationParams = {
        current: limitingCurrent * 0.1,
        flowRate,
        membranePotential: 0,
        boundaryLayerThickness,
      };
      
      const resultNear = calculateNernstPlanck(paramsNearLimiting, 0);
      const resultLow = calculateNernstPlanck(paramsLow, 0);
      
      const midIndex = Math.floor(resultNear.position.length / 2);
      const leftConcNear = resultNear.cationConcentration[midIndex - 20];
      const rightConcNear = resultNear.cationConcentration[midIndex + 20];
      const ratioNear = Math.abs(leftConcNear - rightConcNear) / ((leftConcNear + rightConcNear) / 2);
      
      const leftConcLow = resultLow.cationConcentration[midIndex - 20];
      const rightConcLow = resultLow.cationConcentration[midIndex + 20];
      const ratioLow = Math.abs(leftConcLow - rightConcLow) / ((leftConcLow + rightConcLow) / 2);
      
      expect(ratioNear).toBeGreaterThan(ratioLow * 1.5);
    });
  });

  describe('2. 极限电流与流速关系', () => {
    test('极限电流密度应为正值', () => {
      const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.1);
      expect(limitingCurrent).toBeGreaterThan(0);
      expect(isFinite(limitingCurrent)).toBe(true);
    });

    test('流速增加，极限电流应增大', () => {
      const boundaryLayerThickness = 0.1;
      const flowRates = [0.1, 0.3, 0.5, 0.7, 1.0];
      const limitingCurrents: number[] = [];
      
      flowRates.forEach(flowRate => {
        const limitingCurrent = calculateLimitingCurrentDensity(flowRate, boundaryLayerThickness);
        limitingCurrents.push(limitingCurrent);
      });
      
      for (let i = 1; i < limitingCurrents.length; i++) {
        expect(limitingCurrents[i]).toBeGreaterThan(limitingCurrents[i - 1]);
      }
    });

    test('边界层厚度减小，极限电流应增大', () => {
      const flowRate = 0.5;
      const thicknesses = [0.2, 0.15, 0.1, 0.075, 0.05];
      const limitingCurrents: number[] = [];
      
      thicknesses.forEach(thickness => {
        const limitingCurrent = calculateLimitingCurrentDensity(flowRate, thickness);
        limitingCurrents.push(limitingCurrent);
      });
      
      for (let i = 1; i < limitingCurrents.length; i++) {
        expect(limitingCurrents[i]).toBeGreaterThan(limitingCurrents[i - 1]);
      }
    });

    test('极限电流与流速关系应符合理论趋势', () => {
      const boundaryLayerThickness = 0.1;
      const flowRates = [0.2, 0.4, 0.6, 0.8];
      
      const iLimAt02 = calculateLimitingCurrentDensity(0.2, boundaryLayerThickness);
      const iLimAt04 = calculateLimitingCurrentDensity(0.4, boundaryLayerThickness);
      const iLimAt08 = calculateLimitingCurrentDensity(0.8, boundaryLayerThickness);
      
      const ratio04to02 = iLimAt04 / iLimAt02;
      const ratio08to04 = iLimAt08 / iLimAt04;
      
      expect(ratio04to02).toBeGreaterThan(1);
      expect(ratio08to04).toBeGreaterThan(1);
      expect(Math.abs(ratio04to02 - ratio08to04)).toBeLessThan(0.3);
    });
  });

  describe('3. 膜选择性与电位计算', () => {
    test('膜电位计算应返回有限值', () => {
      const params: SimulationParams = {
        current: 0.5,
        flowRate: 0.5,
        membranePotential: 0,
        boundaryLayerThickness: 0.1,
      };
      
      const concData = calculateNernstPlanck(params, 0);
      const membranePotential = calculateMembranePotential(concData);
      
      expect(isFinite(membranePotential)).toBe(true);
    });

    test('浓差增大时膜电位绝对值应增大', () => {
      const flowRate = 0.5;
      const boundaryLayerThickness = 0.1;
      
      const potentials: number[] = [];
      const currents = [0.1, 0.3, 0.5, 0.7];
      
      currents.forEach(current => {
        const params: SimulationParams = {
          current,
          flowRate,
          membranePotential: 0,
          boundaryLayerThickness,
        };
        
        const concData = calculateNernstPlanck(params, 0);
        const potential = calculateMembranePotential(concData);
        potentials.push(Math.abs(potential));
      });
      
      for (let i = 1; i < potentials.length; i++) {
        expect(potentials[i]).toBeGreaterThanOrEqual(potentials[i - 1] - 1);
      }
    });

    test('欧姆电位与电流应呈线性关系', () => {
      const currents = [0.1, 0.2, 0.3, 0.4, 0.5];
      const potentials = currents.map(i => calculateOhmicPotential(i));
      
      for (let i = 1; i < potentials.length; i++) {
        const slope1 = potentials[i] / currents[i];
        const slope2 = potentials[i - 1] / currents[i - 1];
        expect(Math.abs(slope1 - slope2)).toBeLessThan(0.001);
      }
    });

    test('过电位在接近极限电流时应急剧增大', () => {
      const limitingCurrent = 1.0;
      const currents = [0.1, 0.5, 0.8, 0.9, 0.95];
      const overpotentials = currents.map(i => calculateOverpotential(i, limitingCurrent));
      
      const diff1 = overpotentials[1] - overpotentials[0];
      const diff2 = overpotentials[3] - overpotentials[2];
      const diff3 = overpotentials[4] - overpotentials[3];
      
      expect(diff3).toBeGreaterThan(diff2);
      expect(diff2).toBeGreaterThan(diff1);
    });
  });

  describe('4. I-V极化曲线数据生成', () => {
    test('应生成有效的I-V曲线数据点', () => {
      const ivData = generateIVCurveData(0.5, 0.1);
      
      expect(ivData.length).toBeGreaterThan(0);
      expect(Array.isArray(ivData)).toBe(true);
    });

    test('每个数据点应包含有效的电流和电压', () => {
      const ivData = generateIVCurveData(0.5, 0.1);
      
      ivData.forEach((point, index) => {
        expect(isFinite(point.current)).toBe(true);
        expect(isFinite(point.voltage)).toBe(true);
        expect(point.current).toBeGreaterThanOrEqual(0);
        expect(point.limitingCurrent).toBeGreaterThan(0);
      });
    });

    test('I-V曲线电压应随电流增加而增加', () => {
      const ivData = generateIVCurveData(0.5, 0.1);
      
      for (let i = 1; i < ivData.length; i++) {
        expect(ivData[i].voltage).toBeGreaterThanOrEqual(ivData[i - 1].voltage - 1);
      }
    });

    test('I-V曲线应显示极限电流附近的非线性特征', () => {
      const ivData = generateIVCurveData(0.5, 0.1);
      const limitingCurrent = ivData[0].limitingCurrent;
      
      const lowCurrentRegion = ivData.filter(p => p.current < limitingCurrent * 0.5);
      const nearLimitingRegion = ivData.filter(p => p.current >= limitingCurrent * 0.8);
      
      const lowResistance = lowCurrentRegion.reduce((sum, p, i, arr) => {
        if (i === 0) return 0;
        return sum + (p.voltage - arr[i - 1].voltage) / (p.current - arr[i - 1].current);
      }, 0) / (lowCurrentRegion.length - 1);
      
      const highResistance = nearLimitingRegion.reduce((sum, p, i, arr) => {
        if (i === 0) return 0;
        const dI = p.current - arr[i - 1].current;
        if (dI === 0) return sum;
        return sum + (p.voltage - arr[i - 1].voltage) / dI;
      }, 0) / (nearLimitingRegion.length - 1);
      
      expect(highResistance).toBeGreaterThan(lowResistance);
    });

    test('不同流速下的I-V曲线极限电流应不同', () => {
      const ivDataLowFlow = generateIVCurveData(0.2, 0.1);
      const ivDataHighFlow = generateIVCurveData(0.8, 0.1);
      
      expect(ivDataHighFlow[0].limitingCurrent).toBeGreaterThan(ivDataLowFlow[0].limitingCurrent);
    });
  });

  describe('5. 数据完整性和边界条件', () => {
    test('零流速下应能计算极限电流', () => {
      const limitingCurrent = calculateLimitingCurrentDensity(0.001, 0.1);
      expect(limitingCurrent).toBeGreaterThan(0);
      expect(isFinite(limitingCurrent)).toBe(true);
    });

    test('极小边界层厚度下应能计算', () => {
      const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.01);
      expect(limitingCurrent).toBeGreaterThan(0);
      expect(isFinite(limitingCurrent)).toBe(true);
    });

    test('极大边界层厚度下应能计算', () => {
      const limitingCurrent = calculateLimitingCurrentDensity(0.5, 0.5);
      expect(limitingCurrent).toBeGreaterThan(0);
      expect(isFinite(limitingCurrent)).toBe(true);
    });

    test('浓度数据不应出现NaN或无穷大值', () => {
      const params: SimulationParams = {
        current: 0.5,
        flowRate: 0.5,
        membranePotential: 0,
        boundaryLayerThickness: 0.1,
      };
      
      const result = calculateNernstPlanck(params, 0);
      
      result.position.forEach(x => expect(isFinite(x)).toBe(true));
      result.cationConcentration.forEach(c => {
        expect(isFinite(c)).toBe(true);
        expect(c).toBeGreaterThan(0);
      });
      result.anionConcentration.forEach(c => {
        expect(isFinite(c)).toBe(true);
        expect(c).toBeGreaterThan(0);
      });
    });

    test('电流超过极限电流时过电位计算应稳定', () => {
      const limitingCurrent = 1.0;
      const overpotential = calculateOverpotential(limitingCurrent * 2, limitingCurrent);
      expect(isFinite(overpotential)).toBe(true);
      expect(overpotential).toBeGreaterThan(0);
    });
  });
});

console.log('测试定义完成，准备运行测试...');
