export class Ripple {
  constructor(x, y, strength = 1) {
    this.x = x;
    this.y = y;
    this.radius = 0;
    this.maxRadius = 150 + strength * 100;
    this.strength = strength; 
    this.opacity = 1;
    this.speed = 1.5 + strength * 1.5; // Slower initial speed
    this.active = true;
    
    // Create multiple rings for a wave packet effect
    this.rings = [
      { offset: 0, width: 2 },
      { offset: -15, width: 1 },
      { offset: -35, width: 0.5 }
    ];
  }

  update() {
    this.radius += this.speed;
    this.opacity -= 0.008; // Slower fade
    this.speed *= 0.99; // Very gentle drag

    if (this.opacity <= 0) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    ctx.save();
    
    this.rings.forEach(ring => {
      const r = this.radius + ring.offset;
      if (r > 0) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
        
        // Fade out outer rings faster or based on their own logic if needed
        // Here we just use the master opacity
        const ringOpacity = Math.max(0, this.opacity * (1 - Math.abs(ring.offset) / 50));
        
        ctx.strokeStyle = `rgba(220, 235, 255, ${ringOpacity * 0.4})`;
        ctx.lineWidth = (ring.width + this.strength) * (1 - this.radius / this.maxRadius); // Thin out as it expands
        ctx.stroke();
      }
    });

    ctx.restore();
  }
}
