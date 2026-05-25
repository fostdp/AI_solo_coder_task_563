import { useEffect, useRef } from 'react';
import { CanvasRenderer } from '../utils/canvasRenderer';
import { SimulationParams, ConcentrationData, IonParticle, CoupledSolution } from '../types';

interface CanvasSimulatorProps {
  params: SimulationParams;
  concentrationData: ConcentrationData;
  particles: IonParticle[];
  coupledSolution?: CoupledSolution | null;
}

export function CanvasSimulator({ params, concentrationData, particles, coupledSolution }: CanvasSimulatorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);

  useEffect(() => {
    if (canvasRef.current) {
      rendererRef.current = new CanvasRenderer(canvasRef.current);
      const resizeCanvas = () => {
        if (canvasRef.current && rendererRef.current) {
          const container = canvasRef.current.parentElement;
          if (container) {
            rendererRef.current.resize(container.clientWidth, container.clientHeight);
          }
        }
      };
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      return () => window.removeEventListener('resize', resizeCanvas);
    }
  }, []);

  useEffect(() => {
    if (rendererRef.current) {
      if (coupledSolution) {
        rendererRef.current.renderCoupled(params, coupledSolution, particles);
      } else {
        rendererRef.current.render(params, concentrationData, particles);
      }
    }
  }, [params, concentrationData, particles, coupledSolution]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full rounded-lg shadow-2xl"
      style={{ minHeight: '500px' }}
    />
  );
}
