const API_BASE_URL = 'http://localhost:3001/api';

interface Snapshot {
  id: number;
  name: string;
  current: number;
  flow_rate: number;
  membrane_potential: number;
  boundary_layer_thickness: number;
  concentration_data: string;
  iv_curve_data: string;
  limiting_current: number;
  created_at: string;
}

describe('后端API - 极化曲线存储验证', () => {
  let createdSnapshotId: number;

  beforeAll(async () => {
    console.log('开始后端API测试...');
  });

  test('1. 创建快照 - 应成功保存I-V曲线数据', async () => {
    const testParams = {
      name: `API测试快照 - ${new Date().toISOString()}`,
      current: 0.5,
      flowRate: 0.5,
      membranePotential: 10,
      boundaryLayerThickness: 0.1,
    };

    const mockConcentrationData = {
      position: Array.from({ length: 100 }, (_, i) => i / 100),
      cationConcentration: Array.from({ length: 100 }, () => 100 + Math.random() * 10),
      anionConcentration: Array.from({ length: 100 }, () => 100 + Math.random() * 10),
    };

    const mockIvCurveData = Array.from({ length: 51 }, (_, i) => ({
      current: (i / 50) * 2,
      voltage: (i / 50) * 100 + Math.random() * 5,
      limitingCurrent: 1.5,
      ohmicPotential: (i / 50) * 50,
      overpotential: Math.random() * 30,
      nemstPotential: Math.random() * 20,
    }));

    const response = await fetch(`${API_BASE_URL}/snapshots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: testParams.name,
        params: testParams,
        concentrationData: mockConcentrationData,
        ivCurveData: mockIvCurveData,
        limitingCurrent: 1.5,
      }),
    });

    expect(response.ok).toBe(true);
    const result = await response.json();
    expect(result.success).toBe(true);
    expect(result.data.id).toBeDefined();
    createdSnapshotId = result.data.id;
  });

  test('2. 获取所有快照 - 应包含I-V曲线字段', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots`);
    expect(response.ok).toBe(true);
    
    const result = await response.json();
    expect(result.success).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    
    if (result.data.length > 0) {
      const snapshot = result.data[0];
      expect(snapshot.iv_curve_data).toBeDefined();
      expect(snapshot.limiting_current).toBeDefined();
    }
  });

  test('3. 获取单个快照 - I-V曲线数据应完整', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots/${createdSnapshotId}`);
    expect(response.ok).toBe(true);
    
    const result = await response.json();
    expect(result.success).toBe(true);
    
    const snapshot = result.data;
    expect(snapshot.iv_curve_data).toBeDefined();
    expect(snapshot.limiting_current).toBeDefined();
    expect(snapshot.limiting_current).toBeGreaterThan(0);
    
    const ivCurveData = JSON.parse(snapshot.iv_curve_data);
    expect(Array.isArray(ivCurveData)).toBe(true);
    expect(ivCurveData.length).toBeGreaterThan(0);
    
    ivCurveData.forEach((point: any) => {
      expect(point.current).toBeDefined();
      expect(point.voltage).toBeDefined();
      expect(point.limitingCurrent).toBeDefined();
    });
  });

  test('4. 验证I-V曲线数据完整性', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots/${createdSnapshotId}`);
    const result = await response.json();
    const snapshot = result.data;
    
    const ivCurveData = JSON.parse(snapshot.iv_curve_data);
    const concentrationData = JSON.parse(snapshot.concentration_data);
    
    expect(ivCurveData.length).toBeGreaterThan(0);
    expect(concentrationData.position.length).toBeGreaterThan(0);
    expect(concentrationData.cationConcentration.length).toBe(concentrationData.position.length);
    expect(concentrationData.anionConcentration.length).toBe(concentrationData.position.length);
    
    const firstPoint = ivCurveData[0];
    const lastPoint = ivCurveData[ivCurveData.length - 1];
    expect(lastPoint.current).toBeGreaterThan(firstPoint.current);
    expect(lastPoint.voltage).toBeGreaterThan(firstPoint.voltage);
  });

  test('5. 验证极限电流数据一致性', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots/${createdSnapshotId}`);
    const result = await response.json();
    const snapshot = result.data;
    
    const ivCurveData = JSON.parse(snapshot.iv_curve_data);
    const limitingCurrentFromTable = snapshot.limiting_current;
    const limitingCurrentFromIvData = ivCurveData[0].limitingCurrent;
    
    expect(Math.abs(limitingCurrentFromTable - limitingCurrentFromIvData)).toBeLessThan(0.001);
  });

  test('6. 删除快照 - 应成功删除', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots/${createdSnapshotId}`, {
      method: 'DELETE',
    });
    
    expect(response.ok).toBe(true);
    const result = await response.json();
    expect(result.success).toBe(true);
  });

  test('7. 验证删除后快照不存在', async () => {
    const response = await fetch(`${API_BASE_URL}/snapshots/${createdSnapshotId}`);
    const result = await response.json();
    expect(result.success).toBe(false);
  });
});

console.log('API测试定义完成');
