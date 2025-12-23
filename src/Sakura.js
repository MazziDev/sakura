export class Sakura {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.reset();
  }

  reset() {
    this.x = Math.random() * this.canvasWidth;
    this.y = -Math.random() * this.canvasHeight * 0.5; // Start above screen
    this.size = Math.random() * 6 + 8; // Slightly larger: 8-14px
    this.vx = Math.random() * 0.5 - 0.25; // Gentle drift
    this.vy = Math.random() * 0.8 + 0.4; // Slower fall
    this.angle = Math.random() * Math.PI * 2;
    this.spin = Math.random() * 0.01 - 0.005; // Slower spin
    
    // 3D Flip simulation
    this.flip = Math.random() * Math.PI * 2;
    this.flipSpeed = Math.random() * 0.03 + 0.01;

    this.opacity = Math.random() * 0.4 + 0.6;
    this.color = `rgba(255, 225, 230, ${this.opacity})`; // Lighter, more pastel
    
    // Phase for swaying
    this.swayPhase = Math.random() * Math.PI * 2;
    this.swaySpeed = Math.random() * 0.02 + 0.01;
  }

  update(ripples, mouseState) {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;
    this.flip += this.flipSpeed;

    // Organic swaying motion (Compound Sine Waves)
    this.swayPhase += this.swaySpeed;
    this.x += Math.sin(this.swayPhase) * 0.3 + Math.sin(this.swayPhase * 0.5) * 0.1;

    // Direct Mouse Repulsion (High speed only)
    if (mouseState && mouseState.speed > 3.5) { // High threshold for "fast"
      const dx = this.x - mouseState.x;
      const dy = this.y - mouseState.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      // Only affect if close enough
      if (dist < 120) {
        const force = (120 - dist) / 120; // 0 to 1
        const angle = Math.atan2(dy, dx);
        
        // Strong push away
        const push = force * mouseState.speed * 0.8;
        this.vx += Math.cos(angle) * push;
        this.vy += Math.sin(angle) * push;
        
        // Add some spin
        this.spin += (Math.random() - 0.5) * 0.1;
      }
    }

    // Interaction with ripples
    // Ripples is an array of {x, y, strength, radius}
    if (ripples) {
      ripples.forEach(ripple => {
        const dx = this.x - ripple.x;
        const dy = this.y - ripple.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // If within ripple influence (wavefront)
        // We want the petal to ride the wave, not just be pushed
        if (dist < ripple.radius + 30 && dist > ripple.radius - 30) {
          const force = ripple.strength * (1 - (dist / ripple.maxRadius)); // Fade force with distance
          const angle = Math.atan2(dy, dx);
          
          // Gentle push
          this.vx += Math.cos(angle) * force * 0.02;
          this.vy += Math.sin(angle) * force * 0.02;
          
          // Ripple causes rotation/flip disturbance
          this.spin += (Math.random() - 0.5) * force * 0.01;
          this.flipSpeed += force * 0.001;
        }
      });
    }

    // Damping (Water resistance)
    this.vx *= 0.98;
    this.spin *= 0.99;
    
    // Normalize flip speed back to base
    if (this.flipSpeed > 0.04) this.flipSpeed *= 0.99;

    // Keep falling but terminal velocity is low
    if (this.vy < 0.4) this.vy += 0.005;

    // Reset if out of bounds
    if (this.y > this.canvasHeight + 20 || this.x < -20 || this.x > this.canvasWidth + 20) {
      this.reset();
      this.y = -20; // Force to top
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    
    // 3D Flip effect using scaling
    // We scale Y to simulate the petal rotating around X axis
    const scaleY = Math.abs(Math.cos(this.flip));
    // Slight X scaling to preserve area feel
    const scaleX = 1 - (1 - scaleY) * 0.2; 
    
    ctx.scale(scaleX, scaleY);
    ctx.rotate(this.angle);
    
    // Draw a simple petal shape
    ctx.fillStyle = this.color;
    ctx.beginPath();
    // Bezier curve for petal shape
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(this.size / 2, -this.size / 2, this.size, -this.size / 2, 0, -this.size);
    ctx.bezierCurveTo(-this.size, -this.size / 2, -this.size / 2, -this.size / 2, 0, 0);
    ctx.fill();
    
    ctx.restore();
  }
}
