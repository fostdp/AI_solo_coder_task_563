import { getDatabase } from '../db/init.js';
import { Snapshot, SimulationParams, ConcentrationData, IVCurvePoint, CoupledSolution, CoupledSnapshotData } from '../../src/types/index.js';

export interface DBSnapshot {
  id: number;
  name: string;
  current: number;
  flow_rate: number;
  membrane_potential: number;
  boundary_layer_thickness: number;
  concentration_data: string;
  iv_curve_data: string | null;
  limiting_current: number | null;
  coupled_solution: string | null;
  max_concentration_polarization: number | null;
  membrane_potential_mv: number | null;
  ohmic_potential: number | null;
  overpotential: number | null;
  total_voltage: number | null;
  created_at: string;
}

const mapDBSnapshotToSnapshot = (dbSnapshot: DBSnapshot): Snapshot => {
  const coupledData: CoupledSnapshotData | undefined = dbSnapshot.max_concentration_polarization !== null ? {
    maxConcentrationPolarization: dbSnapshot.max_concentration_polarization,
    membranePotentialMV: dbSnapshot.membrane_potential_mv ?? 0,
    ohmicPotential: dbSnapshot.ohmic_potential ?? 0,
    overpotential: dbSnapshot.overpotential ?? 0,
    totalVoltage: dbSnapshot.total_voltage ?? 0,
  } : undefined;

  return {
    id: dbSnapshot.id,
    name: dbSnapshot.name,
    timestamp: dbSnapshot.created_at,
    params: {
      current: dbSnapshot.current,
      flowRate: dbSnapshot.flow_rate,
      membranePotential: dbSnapshot.membrane_potential,
      boundaryLayerThickness: dbSnapshot.boundary_layer_thickness,
    },
    concentrationData: JSON.parse(dbSnapshot.concentration_data) as ConcentrationData,
    ivCurveData: dbSnapshot.iv_curve_data ? JSON.parse(dbSnapshot.iv_curve_data) as IVCurvePoint[] : undefined,
    limitingCurrent: dbSnapshot.limiting_current ?? undefined,
    coupledSolution: dbSnapshot.coupled_solution ? JSON.parse(dbSnapshot.coupled_solution) as CoupledSolution : undefined,
    coupledData,
  };
};

export const getAllSnapshots = (): Promise<Snapshot[]> => {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    db.all<DBSnapshot>(
      'SELECT * FROM snapshots ORDER BY created_at DESC',
      (err, rows) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(rows.map(mapDBSnapshotToSnapshot));
      }
    );
  });
};

export const getSnapshotById = (id: number): Promise<Snapshot | null> => {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    db.get<DBSnapshot>(
      'SELECT * FROM snapshots WHERE id = ?',
      [id],
      (err, row) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(row ? mapDBSnapshotToSnapshot(row) : null);
      }
    );
  });
};

export interface CreateSnapshotOptions {
  name: string;
  params: SimulationParams;
  concentrationData: ConcentrationData;
  ivCurveData?: IVCurvePoint[];
  limitingCurrent?: number;
  coupledSolution?: CoupledSolution;
  coupledData?: CoupledSnapshotData;
}

export const createSnapshot = (
  options: CreateSnapshotOptions
): Promise<number> => {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    db.run(
      `INSERT INTO snapshots (
        name, current, flow_rate, membrane_potential,
        boundary_layer_thickness, concentration_data,
        iv_curve_data, limiting_current, coupled_solution,
        max_concentration_polarization, membrane_potential_mv,
        ohmic_potential, overpotential, total_voltage
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        options.name,
        options.params.current,
        options.params.flowRate,
        options.params.membranePotential,
        options.params.boundaryLayerThickness,
        JSON.stringify(options.concentrationData),
        options.ivCurveData ? JSON.stringify(options.ivCurveData) : null,
        options.limitingCurrent ?? null,
        options.coupledSolution ? JSON.stringify(options.coupledSolution) : null,
        options.coupledData?.maxConcentrationPolarization ?? null,
        options.coupledData?.membranePotentialMV ?? null,
        options.coupledData?.ohmicPotential ?? null,
        options.coupledData?.overpotential ?? null,
        options.coupledData?.totalVoltage ?? null,
      ],
      function (err) {
        if (err) {
          reject(err);
          return;
        }
        resolve(this.lastID);
      }
    );
  });
};

export const deleteSnapshot = (id: number): Promise<void> => {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    db.run('DELETE FROM snapshots WHERE id = ?', [id], (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
};
