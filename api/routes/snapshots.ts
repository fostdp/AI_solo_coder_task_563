import { Router, Request, Response } from 'express';
import {
  getAllSnapshots,
  getSnapshotById,
  createSnapshot,
  deleteSnapshot,
} from '../services/snapshotService.js';
import { CoupledTransportSolver, generateCoupledIVCurve } from '../src/utils/coupledSolver.js';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const snapshots = await getAllSnapshots();
    res.json({
      success: true,
      data: snapshots,
    });
  } catch (error) {
    console.error('Error getting snapshots:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get snapshots',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const snapshot = await getSnapshotById(id);

    if (!snapshot) {
      res.status(404).json({
        success: false,
        message: 'Snapshot not found',
      });
      return;
    }

    res.json({
      success: true,
      data: snapshot,
    });
  } catch (error) {
    console.error('Error getting snapshot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get snapshot',
    });
  }
});

router.post('/limiting-current', async (req: Request, res: Response) => {
  try {
    const { flowRate, boundaryLayerThickness } = req.body;

    if (flowRate === undefined || boundaryLayerThickness === undefined) {
      res.status(400).json({
        success: false,
        message: 'Missing flowRate or boundaryLayerThickness',
      });
      return;
    }

    const solver = new CoupledTransportSolver();
    const limitingCurrent = solver.calculateLimitingCurrent(flowRate, boundaryLayerThickness);

    res.json({
      success: true,
      data: {
        limitingCurrent,
        flowRate,
        boundaryLayerThickness,
      },
    });
  } catch (error) {
    console.error('Error calculating limiting current:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate limiting current',
    });
  }
});

router.post('/iv-curve', async (req: Request, res: Response) => {
  try {
    const { flowRate, boundaryLayerThickness } = req.body;

    if (flowRate === undefined || boundaryLayerThickness === undefined) {
      res.status(400).json({
        success: false,
        message: 'Missing flowRate or boundaryLayerThickness',
      });
      return;
    }

    const ivCurve = generateCoupledIVCurve(flowRate, boundaryLayerThickness);

    res.json({
      success: true,
      data: ivCurve,
    });
  } catch (error) {
    console.error('Error generating IV curve:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate IV curve',
    });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, params, concentrationData, ivCurveData, limitingCurrent, coupledSolution, coupledData } = req.body;

    if (!name || !params || !concentrationData) {
      res.status(400).json({
        success: false,
        message: 'Missing required fields',
      });
      return;
    }

    const id = await createSnapshot({
      name,
      params,
      concentrationData,
      ivCurveData,
      limitingCurrent,
      coupledSolution,
      coupledData,
    });

    res.status(201).json({
      success: true,
      data: { id },
      message: 'Snapshot created successfully',
    });
  } catch (error) {
    console.error('Error creating snapshot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create snapshot',
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    await deleteSnapshot(id);

    res.json({
      success: true,
      message: 'Snapshot deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting snapshot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete snapshot',
    });
  }
});

export default router;
