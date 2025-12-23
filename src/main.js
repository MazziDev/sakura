import './style.css';
import { Sakura } from './Sakura.js';
import { Ripple } from './Ripple.js';
import { createPondAudio } from './audio.js';

const canvas = document.getElementById('pond-canvas');
const ctx = canvas.getContext('2d');

let width, height;
let sakuras = [];
let ripples = [];
let chaosLevel = 0; // 0 = calm, 1 = turbulent

// Audio (starts only after user gesture)
const audio = createPondAudio();
const audioToggleBtn = document.getElementById('audio-toggle');

function syncAudioToggleUI() {
  if (!audioToggleBtn) return;
  const isMuted = audio.isMuted();
  audioToggleBtn.setAttribute('aria-pressed', String(!isMuted));
  audioToggleBtn.textContent = isMuted ? 'Sound: off' : 'Sound: on';
}

syncAudioToggleUI();

async function unlockAudioIfNeeded() {
  // Must be called from a user gesture event.
  await audio.ensureStarted();
}

// Mouse state
let lastX = 0;
let lastY = 0;
let lastTime = 0;
let lastRippleTime = 0;
let isInteracting = false;
let mouseState = { x: -1000, y: -1000, speed: 0 };

// Configuration
const SAKURA_COUNT = 80; // More petals
const CHAOS_DECAY = 0.005; // Slower decay for lasting effect
const CHAOS_THRESHOLD = 0.5; 

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  
  // Re-initialize sakuras if needed or just let them be
  if (sakuras.length === 0) {
    for (let i = 0; i < SAKURA_COUNT; i++) {
      sakuras.push(new Sakura(width, height));
    }
  } else {
    sakuras.forEach(s => {
      s.canvasWidth = width;
      s.canvasHeight = height;
    });
  }
}

function handleInteraction(x, y) {
  const now = Date.now();
  const dt = now - lastTime;
  
  if (dt > 0) {
    const dx = x - lastX;
    const dy = y - lastY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const speed = dist / dt; // pixels per ms

    // Normalize speed for game logic (0 to ~5)
    const normalizedSpeed = Math.min(speed * 10, 5);
    
    // Update mouse state for direct interaction
    mouseState.x = x;
    mouseState.y = y;
    mouseState.speed = normalizedSpeed;

    // Add chaos based on speed
    if (normalizedSpeed > 1.5) {
      chaosLevel = Math.min(chaosLevel + 0.05, 1);
    }

    // Create ripple logic
    // We want ripples on:
    // 1. Fast movement (wake)
    // 2. Taps (handled by touchstart/click separately usually, but here movement starts it)
    // 3. Random drops? (Maybe add later)
    
    // Limit ripple frequency to avoid noise, unless moving very fast
    const rippleCooldown = normalizedSpeed > 2 ? 50 : 150;

    if (dist > 10 && (now - lastRippleTime > rippleCooldown)) {
      // If calm, ripples are gentle. If chaotic, they are strong/messy.
      const strength = Math.min(normalizedSpeed / 3, 1.5);
      ripples.push(new Ripple(x, y, strength));
      audio.playRipple(strength, width ? x / width : 0.5);
      lastRippleTime = now;
    }
    
    lastX = x;
    lastY = y;
    lastTime = now;
  } else {
    lastX = x;
    lastY = y;
    lastTime = now;
  }
}

// Event Listeners
window.addEventListener('resize', resize);

// Audio toggle (explicit user control)
if (audioToggleBtn) {
  audioToggleBtn.addEventListener('click', async () => {
    await unlockAudioIfNeeded();
    audio.toggleMuted();
    syncAudioToggleUI();
  });
}

canvas.addEventListener('mousemove', (e) => {
  isInteracting = true;
  // If the user moves (gesture), we can unlock audio context;
  // we do not auto-unmute here (respecting calm + consent).
  unlockAudioIfNeeded();
  handleInteraction(e.clientX, e.clientY);
});

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  isInteracting = true;
  unlockAudioIfNeeded();
  const touch = e.touches[0];
  handleInteraction(touch.clientX, touch.clientY);
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  unlockAudioIfNeeded();
  const touch = e.touches[0];
  lastX = touch.clientX;
  lastY = touch.clientY;
  lastTime = Date.now();
  // Initial ripple on touch
  ripples.push(new Ripple(touch.clientX, touch.clientY, 0.6));
  audio.playRipple(0.6, width ? touch.clientX / width : 0.5);
}, { passive: false });

canvas.addEventListener('touchend', () => {
  isInteracting = false;
});

// Animation Loop
function animate() {
  ctx.clearRect(0, 0, width, height);

  // Audio follows the emotional state of the pond.
  audio.setChaosLevel(chaosLevel);

  // 1. Draw Water Background with Gradient
  // Create a radial gradient to simulate depth/vignette
  const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height));
  
  // Base colors
  const colorCenter = '#2b3a42';
  const colorEdge = '#1a252b';
  
  // If chaotic, mix in some muddy colors
  if (chaosLevel > 0.1) {
     // We can't easily interpolate hex in vanilla JS without a helper, 
     // so we'll overlay a color instead.
  }

  gradient.addColorStop(0, colorCenter);
  gradient.addColorStop(1, colorEdge);
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Chaos Overlay (Turbidity)
  if (chaosLevel > 0.05) {
    ctx.fillStyle = `rgba(100, 110, 100, ${chaosLevel * 0.4})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Update and Draw Ripples
  // Filter out inactive ripples
  ripples = ripples.filter(r => r.active);
  ripples.forEach(r => {
    r.update();
    r.draw(ctx);
  });

  // 3. Update and Draw Sakuras
  sakuras.forEach(s => {
    // If chaos is high, push petals away from center or disperse them
    if (chaosLevel > 0.5) {
      s.x += (Math.random() - 0.5) * chaosLevel * 3;
      s.y += (Math.random() - 0.5) * chaosLevel * 3;
      s.spin += (Math.random() - 0.5) * 0.1;
    }
    
    s.update(ripples, mouseState);
    
    // If chaos is high, petals might fade
    if (chaosLevel > 0.8) {
       ctx.globalAlpha = 1 - (chaosLevel - 0.8) * 4; 
    } else {
       ctx.globalAlpha = 1;
    }
    
    s.draw(ctx);
    ctx.globalAlpha = 1;
  });

  // Decay chaos
  chaosLevel *= (1 - CHAOS_DECAY);
  if (chaosLevel < 0.01) chaosLevel = 0;

  // Decay mouse speed
  mouseState.speed *= 0.9;

  requestAnimationFrame(animate);
}

// Init
resize();
animate();
