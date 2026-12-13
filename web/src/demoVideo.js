/**
 * Synthetic moving-furrow generator so the user can immediately test the PDI engine
 * without even uploading a video first.
 */
export class SyntheticFurrowStream {
  constructor(width = 480, height = 640) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    this.offsetY = 0;
    this.speedPxPerSec = 135;
    this.groundTruthCount = 0;
    this.plants = [];
    this.soilDots = [];
    this.initScene();
  }

  initScene() {
    this.offsetY = 0;
    this.groundTruthCount = 0;
    this.plants = [];
    this.soilDots = [];

    // Generate deterministic soil texture dots
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 650; i++) {
      this.soilDots.push({
        x: rand() * this.width,
        y: rand() * this.height,
        r: 1 + rand() * 3.5,
        shade: Math.floor(42 + rand() * 38),
        isResidue: rand() > 0.85,
      });
    }

    // Two crop furrows positioned symmetrically around center (distance ~ 240px)
    const furrowXs = [this.width * 0.25, this.width * 0.75];
    for (const fx of furrowXs) {
      let y = -40;
      for (let i = 0; i < 30; i++) {
        const jitterX = (rand() - 0.5) * 18;
        const radius = 16 + rand() * 8;
        const leafCount = 4 + Math.floor(rand() * 3);
        const angleOffset = rand() * Math.PI * 2;
        this.plants.push({
          x: fx + jitterX,
          y,
          radius,
          leafCount,
          angleOffset,
          crossed: false,
        });
        y -= 105 + rand() * 45;
      }
    }
  }

  step(dtSec) {
    const dy = this.speedPxPerSec * dtSec;
    this.offsetY = (this.offsetY + dy) % this.height;

    const yLine = Math.trunc(this.height * 0.75);
    let minY = Infinity;
    for (const p of this.plants) {
      p.y += dy;
      if (!p.crossed && p.y >= yLine) {
        p.crossed = true;
        this.groundTruthCount++;
      }
      if (p.y < minY) minY = p.y;
    }

    // Recycle plants that leave the bottom so demo runs endlessly
    for (const p of this.plants) {
      if (p.y > this.height + 60) {
        p.y = Math.min(-50, minY - 110);
        p.crossed = false;
        minY = p.y;
      }
    }
  }

  render() {
    const { ctx, width, height } = this;

    // Dark agricultural soil base
    ctx.fillStyle = '#3d2f24';
    ctx.fillRect(0, 0, width, height);

    // Subtle furrow shadows
    ctx.fillStyle = 'rgba(22, 16, 11, 0.28)';
    ctx.fillRect(width * 0.25 - 48, 0, 96, height);
    ctx.fillRect(width * 0.75 - 48, 0, 96, height);

    // Scrolling soil clods & dry stubble (brown/tan - should NOT trigger green HSV mask)
    for (const d of this.soilDots) {
      const sy = (d.y + this.offsetY) % height;
      if (d.isResidue) {
        ctx.fillStyle = '#9c865b';
        ctx.fillRect(d.x, sy, d.r * 3.5, 2);
      } else {
        ctx.fillStyle = `rgb(${d.shade + 22}, ${d.shade + 12}, ${d.shade})`;
        ctx.beginPath();
        ctx.arc(d.x, sy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw green seedlings (bright natural green around H=55..65 in OpenCV HSV)
    for (const p of this.plants) {
      if (p.y < -50 || p.y > height + 50) continue;

      ctx.save();
      ctx.translate(p.x, p.y);

      for (let k = 0; k < p.leafCount; k++) {
        const ang = p.angleOffset + (k * Math.PI * 2) / p.leafCount;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = k % 2 === 0 ? '#3aa832' : '#4ec23d';
        ctx.beginPath();
        ctx.ellipse(p.radius * 0.65, 0, p.radius * 0.75, p.radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Center crown
      ctx.fillStyle = '#2d8f28';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    return this.canvas;
  }
}
