import { ConcentrationData, IonParticle, CONSTANTS, SimulationParams, CoupledSolution } from '../types';

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.width = canvas.width;
    this.height = canvas.height;
  }

  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
    this.width = width;
    this.height = height;
  }

  clear(): void {
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawGrid(): void {
    this.ctx.strokeStyle = '#1e293b';
    this.ctx.lineWidth = 1;

    const gridSize = 40;
    for (let x = 0; x < this.width; x += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
      this.ctx.stroke();
    }
    for (let y = 0; y < this.height; y += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.width, y);
      this.ctx.stroke();
    }
  }

  drawMembrane(params: SimulationParams): void {
    const membraneX = CONSTANTS.MEMBRANE_POSITION * this.width;
    const gradient = this.ctx.createLinearGradient(membraneX - 10, 0, membraneX + 10, 0);

    const intensity = Math.min(params.current * 0.5, 1);
    gradient.addColorStop(0, `rgba(59, 130, 246, ${0.1 + intensity * 0.2})`);
    gradient.addColorStop(0.5, `rgba(59, 130, 246, ${0.8 + intensity * 0.2})`);
    gradient.addColorStop(1, `rgba(59, 130, 246, ${0.1 + intensity * 0.2})`);

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(membraneX - 15, 0, 30, this.height);

    this.ctx.fillStyle = '#3b82f6';
    for (let i = 0; i < 8; i++) {
      const y = (this.height / 8) * i + this.height / 16;
      this.ctx.beginPath();
      this.ctx.arc(membraneX, y, 8, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.shadowColor = '#3b82f6';
    this.ctx.shadowBlur = 20 * intensity;
    this.ctx.fillStyle = '#60a5fa';
    this.ctx.fillRect(membraneX - 2, 0, 4, this.height);
    this.ctx.shadowBlur = 0;
  }

  drawConcentrationProfile(concentrationData: ConcentrationData): void {
    const chartHeight = this.height * 0.3;
    const chartY = this.height - chartHeight - 20;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    this.ctx.fillRect(20, chartY, this.width - 40, chartHeight);

    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(20, chartY, this.width - 40, chartHeight);

    const maxConcentration = Math.max(
      ...concentrationData.cationConcentration,
      ...concentrationData.anionConcentration
    );

    this.ctx.strokeStyle = '#ef4444';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    concentrationData.cationConcentration.forEach((conc, i) => {
      const x = 20 + (i / concentrationData.position.length) * (this.width - 40);
      const y = chartY + chartHeight - (conc / maxConcentration) * chartHeight;
      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    });
    this.ctx.stroke();

    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    concentrationData.anionConcentration.forEach((conc, i) => {
      const x = 20 + (i / concentrationData.position.length) * (this.width - 40);
      const y = chartY + chartHeight - (conc / maxConcentration) * chartHeight;
      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    });
    this.ctx.stroke();

    this.ctx.font = '12px monospace';
    this.ctx.fillStyle = '#ef4444';
    this.ctx.fillText('Cation (+)', 30, chartY + 20);
    this.ctx.fillStyle = '#3b82f6';
    this.ctx.fillText('Anion (-)', 110, chartY + 20);
  }

  drawBoundaryLayer(params: SimulationParams): void {
    const membraneX = CONSTANTS.MEMBRANE_POSITION * this.width;
    const layerWidth = params.boundaryLayerThickness * this.width * 0.5;

    const leftGradient = this.ctx.createLinearGradient(membraneX - layerWidth - 20, 0, membraneX - 20, 0);
    leftGradient.addColorStop(0, 'rgba(239, 68, 68, 0)');
    leftGradient.addColorStop(1, 'rgba(239, 68, 68, 0.3)');
    this.ctx.fillStyle = leftGradient;
    this.ctx.fillRect(membraneX - layerWidth - 20, 0, layerWidth, this.height * 0.6);

    const rightGradient = this.ctx.createLinearGradient(membraneX + 20, 0, membraneX + layerWidth + 20, 0);
    rightGradient.addColorStop(0, 'rgba(59, 130, 246, 0.3)');
    rightGradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
    this.ctx.fillStyle = rightGradient;
    this.ctx.fillRect(membraneX + 20, 0, layerWidth, this.height * 0.6);
  }

  drawParticles(particles: IonParticle[]): void {
    particles.forEach(particle => {
      const x = particle.x * this.width;
      const y = particle.y * this.height * 0.6;

      this.ctx.beginPath();
      this.ctx.arc(x, y, particle.radius + 3, 0, Math.PI * 2);
      this.ctx.fillStyle = particle.charge > 0
        ? 'rgba(239, 68, 68, 0.3)'
        : 'rgba(59, 130, 246, 0.3)';
      this.ctx.fill();

      this.ctx.beginPath();
      this.ctx.arc(x, y, particle.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = particle.charge > 0 ? '#ef4444' : '#3b82f6';
      this.ctx.fill();

      this.ctx.fillStyle = '#ffffff';
      this.ctx.font = `${particle.radius * 1.5}px monospace`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(particle.charge > 0 ? '+' : '−', x, y);
    });
  }

  drawElectricField(params: SimulationParams): void {
    const intensity = Math.min(params.current, 1);
    if (intensity < 0.1) return;

    this.ctx.strokeStyle = `rgba(250, 204, 21, ${intensity * 0.5})`;
    this.ctx.lineWidth = 1;

    const numLines = Math.floor(intensity * 10);
    for (let i = 0; i < numLines; i++) {
      const y = (this.height * 0.6 / numLines) * i + this.height * 0.6 / (numLines * 2);

      this.ctx.beginPath();
      for (let x = 0; x < this.width; x += 20) {
        const wobble = Math.sin(x * 0.05 + Date.now() * 0.002 + i) * 5;
        if (x === 0) {
          this.ctx.moveTo(x, y + wobble);
        } else {
          this.ctx.lineTo(x, y + wobble);
        }
      }
      this.ctx.stroke();
    }
  }

  drawLabels(): void {
    this.ctx.font = '14px monospace';
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('Anode Compartment', this.width * 0.25, 30);
    this.ctx.fillText('Cathode Compartment', this.width * 0.75, 30);

    this.ctx.font = '12px monospace';
    this.ctx.fillText('Ion Exchange Membrane', this.width * 0.5, this.height * 0.6 - 10);
  }

  drawPotentialDistribution(coupledSolution: CoupledSolution): void {
    const chartHeight = this.height * 0.15;
    const chartY = this.height - chartHeight - 20 - this.height * 0.3;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    this.ctx.fillRect(20, chartY, this.width - 40, chartHeight);

    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(20, chartY, this.width - 40, chartHeight);

    const maxPotential = Math.max(...coupledSolution.electricPotential.map(Math.abs));
    const normalizedPot = maxPotential > 0 
      ? coupledSolution.electricPotential.map(p => p / maxPotential)
      : coupledSolution.electricPotential.map(() => 0);

    const gradient = this.ctx.createLinearGradient(20, 0, this.width - 20, 0);
    gradient.addColorStop(0, '#ef4444');
    gradient.addColorStop(0.5, '#f59e0b');
    gradient.addColorStop(1, '#3b82f6');

    this.ctx.strokeStyle = gradient;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    normalizedPot.forEach((p, i) => {
      const x = 20 + (i / coupledSolution.position.length) * (this.width - 40);
      const y = chartY + chartHeight / 2 - p * chartHeight * 0.4;
      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    });
    this.ctx.stroke();

    this.ctx.font = '10px monospace';
    this.ctx.fillStyle = '#f59e0b';
    this.ctx.fillText('Electric Potential', 30, chartY + 15);
  }

  drawSpaceChargeDensity(coupledSolution: CoupledSolution): void {
    const chartHeight = this.height * 0.12;
    const chartY = this.height - chartHeight - 20;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    this.ctx.fillRect(20, chartY, this.width - 40, chartHeight);

    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(20, chartY, this.width - 40, chartHeight);

    const maxCharge = Math.max(...coupledSolution.spaceCharge.map(Math.abs), 1);
    const normalizedCharge = coupledSolution.spaceCharge.map(c => c / maxCharge);

    this.ctx.strokeStyle = '#a855f7';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    normalizedCharge.forEach((c, i) => {
      const x = 20 + (i / coupledSolution.position.length) * (this.width - 40);
      const y = chartY + chartHeight / 2 - c * chartHeight * 0.4;
      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    });
    this.ctx.stroke();

    this.ctx.strokeStyle = '#64748b';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(20, chartY + chartHeight / 2);
    this.ctx.lineTo(this.width - 20, chartY + chartHeight / 2);
    this.ctx.stroke();

    this.ctx.font = '10px monospace';
    this.ctx.fillStyle = '#a855f7';
    this.ctx.fillText('Space Charge Density', 30, chartY + 15);
  }

  drawCurrentDensityHeatmap(coupledSolution: CoupledSolution): void {
    const heatmapHeight = 30;
    const heatmapY = this.height * 0.6 + 5;

    const maxCurrent = Math.max(...coupledSolution.currentDensity.map(Math.abs), 1);
    
    for (let i = 0; i < coupledSolution.position.length - 1; i++) {
      const x1 = 20 + (i / coupledSolution.position.length) * (this.width - 40);
      const x2 = 20 + ((i + 1) / coupledSolution.position.length) * (this.width - 40);
      
      const normalizedCurrent = Math.abs(coupledSolution.currentDensity[i]) / maxCurrent;
      const hue = 60 - normalizedCurrent * 60;
      
      this.ctx.fillStyle = `hsla(${hue}, 80%, 50%, ${0.3 + normalizedCurrent * 0.5})`;
      this.ctx.fillRect(x1, heatmapY, x2 - x1, heatmapHeight);
    }

    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(20, heatmapY, this.width - 40, heatmapHeight);

    this.ctx.font = '10px monospace';
    this.ctx.fillStyle = '#eab308';
    this.ctx.fillText('Current Density', 30, heatmapY - 5);
  }

  render(
    params: SimulationParams,
    concentrationData: ConcentrationData,
    particles: IonParticle[]
  ): void {
    this.clear();
    this.drawGrid();
    this.drawElectricField(params);
    this.drawBoundaryLayer(params);
    this.drawMembrane(params);
    this.drawParticles(particles);
    this.drawLabels();
    this.drawConcentrationProfile(concentrationData);
  }

  renderCoupled(
    params: SimulationParams,
    coupledSolution: CoupledSolution,
    particles: IonParticle[]
  ): void {
    this.clear();
    this.drawGrid();
    this.drawElectricField(params);
    this.drawBoundaryLayer(params);
    this.drawMembrane(params);
    this.drawParticles(particles);
    this.drawLabels();
    
    const concentrationData: ConcentrationData = {
      position: coupledSolution.position,
      cationConcentration: coupledSolution.cationConcentration,
      anionConcentration: coupledSolution.anionConcentration,
    };
    this.drawConcentrationProfile(concentrationData);
    this.drawPotentialDistribution(coupledSolution);
    this.drawSpaceChargeDensity(coupledSolution);
    this.drawCurrentDensityHeatmap(coupledSolution);
  }
}
