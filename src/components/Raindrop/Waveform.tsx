
import React, { useEffect, useRef } from 'react';

interface WaveformProps {
  isActive: boolean;
  volume: number; // 0.0 to 1.0
  mode: 'listening' | 'speaking' | 'idle';
  color?: string;
}

const Waveform: React.FC<WaveformProps> = ({ isActive, volume, mode, color = '#00d4ff' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let phase = 0;

    const render = () => {
      // Resize handling
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);

      if (!isActive && mode === 'idle') {
        // Flat line when idle
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(width, centerY);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.stroke();
        return;
      }

      // Dynamic Wave Configuration
      const amplitude = Math.max(volume * height * 0.8, 5); // Min height 5px
      const frequency = mode === 'speaking' ? 0.05 : 0.1;
      const speed = mode === 'speaking' ? 0.2 : 0.1;
      
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';

      for (let x = 0; x < width; x++) {
        // Sine wave math
        const y = centerY + Math.sin(x * frequency + phase) * amplitude * Math.sin(x / width * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Mirror reflection for "audio bar" look (optional, simple sine preferred for AI)
      
      phase += speed;
      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [isActive, volume, mode, color]);

  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-24 rounded-lg bg-black/20"
    />
  );
};

export default Waveform;
