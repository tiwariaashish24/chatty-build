import { useEffect, useRef } from 'react';

const DEFAULT_GRADIENT_STOPS = [
  { offset: 0, color: [210, 170, 100, 0] }, // Champagne tail (transparent)
  { offset: 0.4, color: [207, 160, 100, 0.22] }, // Warm amber
  { offset: 0.75, color: [220, 181, 159, 0.6] }, // Soft light pink
  { offset: 1, color: [255, 234, 198, 0.85] }, // Sharp warm white head
];

const DIRECTIONS = [
  { dx: 1, dy: 0 }, // right
  { dx: -1, dy: 0 }, // left
  { dx: 0, dy: 1 }, // down
  { dx: 0, dy: -1 }, // up
];

const randBetween = (min, max) => min + Math.random() * (max - min);

const sampleGradientStops = (stops, t) => {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= stops[0].offset) return stops[0].color;
  const last = stops[stops.length - 1];
  if (clamped >= last.offset) return last.color;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (clamped >= a.offset && clamped <= b.offset) {
      const span = b.offset - a.offset || 1;
      const localT = (clamped - a.offset) / span;
      return [
        Math.round(a.color[0] + (b.color[0] - a.color[0]) * localT),
        Math.round(a.color[1] + (b.color[1] - a.color[1]) * localT),
        Math.round(a.color[2] + (b.color[2] - a.color[2]) * localT),
        +(a.color[3] + (b.color[3] - a.color[3]) * localT).toFixed(3),
      ];
    }
  }

  return last.color;
};

const rgbaString = (color) => `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3]})`;

const polylineLength = (points) => {
  let total = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  return total;
};

const trimTailToLength = (points, maxLen) => {
  let total = polylineLength(points);
  while (points.length > 2 && total > maxLen) {
    const segLen = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
    if (total - segLen >= maxLen) {
      points.shift();
      total -= segLen;
    } else {
      break;
    }
  }

  if (points.length >= 2 && total > maxLen) {
    const overshoot = total - maxLen;
    const dx = points[1].x - points[0].x;
    const dy = points[1].y - points[0].y;
    const segLen = Math.hypot(dx, dy);
    if (segLen > 0) {
      const ratio = overshoot / segLen;
      points[0] = {
        x: points[0].x + dx * ratio,
        y: points[0].y + dy * ratio,
      };
    }
  }
};

const createBeam = (width, height, config) => {
  const { gridSize, minSpeed, maxSpeed, minLength, maxLength } = config;
  const cols = Math.max(1, Math.floor(width / gridSize));
  const rows = Math.max(1, Math.floor(height / gridSize));

  const col = Math.floor(Math.random() * (cols + 1));
  const row = Math.floor(Math.random() * (rows + 1));
  const dir = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];

  const startX = col * gridSize;
  const startY = row * gridSize;
  const length = randBetween(minLength, maxLength);
  const speed = randBetween(minSpeed, maxSpeed);

  return {
    dx: dir.dx,
    dy: dir.dy,
    speed,
    length,
    points: [
      { x: startX - dir.dx * Math.min(length * 0.25, 8), y: startY - dir.dy * Math.min(length * 0.25, 8) },
      { x: startX, y: startY },
    ],
    nextX: startX + dir.dx * gridSize,
    nextY: startY + dir.dy * gridSize,
  };
};

const chooseNextDirection = (x, y, dx, dy, width, height, gridSize) => {
  // Never reverse 180 degrees; offer straight, left turn, right turn
  const forward = { dx, dy, weight: 0.52 };
  const left = { dx: -dy, dy: dx, weight: 0.24 };
  const right = { dx: dy, dy: -dx, weight: 0.24 };

  const isInBounds = (cand) => {
    const nx = x + cand.dx * gridSize;
    const ny = y + cand.dy * gridSize;
    return nx >= -gridSize && nx <= width + gridSize && ny >= -gridSize && ny <= height + gridSize;
  };

  const candidates = [forward, left, right].filter(isInBounds);
  if (candidates.length === 0) return { dx, dy };

  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let pick = Math.random() * totalWeight;
  for (let i = 0; i < candidates.length; i += 1) {
    pick -= candidates[i].weight;
    if (pick <= 0) return { dx: candidates[i].dx, dy: candidates[i].dy };
  }
  return { dx: candidates[0].dx, dy: candidates[0].dy };
};

const advanceBeam = (beam, dt, width, height, config) => {
  const { gridSize } = config;
  let remaining = beam.speed * dt;
  let guard = 0;

  while (remaining > 0 && guard < 6) {
    guard += 1;
    const head = beam.points[beam.points.length - 1];
    const distToNext = Math.hypot(beam.nextX - head.x, beam.nextY - head.y);

    if (remaining < distToNext) {
      head.x += beam.dx * remaining;
      head.y += beam.dy * remaining;
      remaining = 0;
    } else {
      head.x = beam.nextX;
      head.y = beam.nextY;
      remaining -= distToNext;

      const nextDir = chooseNextDirection(
        head.x,
        head.y,
        beam.dx,
        beam.dy,
        width,
        height,
        gridSize,
      );

      if (nextDir.dx !== beam.dx || nextDir.dy !== beam.dy) {
        beam.dx = nextDir.dx;
        beam.dy = nextDir.dy;
        // Duplicate corner vertex so the turning trail stays strictly 90° orthogonal
        beam.points.push({ x: head.x, y: head.y });
      }

      beam.nextX = head.x + beam.dx * gridSize;
      beam.nextY = head.y + beam.dy * gridSize;
    }
  }

  trimTailToLength(beam.points, beam.length);

  const margin = beam.length + gridSize;
  const tail = beam.points[0];
  const head = beam.points[beam.points.length - 1];
  const completelyOutside =
    (head.x < -margin && tail.x < -margin) ||
    (head.x > width + margin && tail.x > width + margin) ||
    (head.y < -margin && tail.y < -margin) ||
    (head.y > height + margin && tail.y > height + margin);

  return !completelyOutside;
};

const AnimatedGridBackground = ({
  gridSize = 72,
  beamCount = 8,
  beamThickness = 0.65,
  minSpeed = 140,
  maxSpeed = 240,
  minLength = 22,
  maxLength = 51,
  gridOpacity = 0.085,
  gridLineWidth = 0.5,
  dotRadius = 1,
  dotColor = '#303030',
  backgroundColor = '#000000',
  gradientStops = DEFAULT_GRADIENT_STOPS,
  className = '',
}) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const cacheCanvas = document.createElement('canvas');
    const cacheCtx = cacheCanvas.getContext('2d');
    if (!cacheCtx) return undefined;

    const config = { gridSize, minSpeed, maxSpeed, minLength, maxLength };
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let width = 0;
    let height = 0;
    let dpr = 1;
    let beams = [];
    let rafId = null;
    let lastTimestamp = 0;
    let isTabHidden = document.hidden;
    let reducedMotion = mediaQuery.matches;

    const renderStaticGridCache = () => {
      cacheCanvas.width = Math.max(1, Math.round(width * dpr));
      cacheCanvas.height = Math.max(1, Math.round(height * dpr));
      cacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Pure black background
      cacheCtx.fillStyle = backgroundColor;
      cacheCtx.fillRect(0, 0, width, height);

      // Subtle 72x72px grid lines (0.5px thickness)
      cacheCtx.strokeStyle = `rgba(180, 180, 180, ${gridOpacity})`;
      cacheCtx.lineWidth = gridLineWidth;
      cacheCtx.beginPath();

      for (let x = 0; x <= width; x += gridSize) {
        cacheCtx.moveTo(x, 0);
        cacheCtx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += gridSize) {
        cacheCtx.moveTo(0, y);
        cacheCtx.lineTo(width, y);
      }
      cacheCtx.stroke();

      // Tiny intersection dots (1px radius, #303030)
      cacheCtx.fillStyle = dotColor;
      for (let x = 0; x <= width; x += gridSize) {
        for (let y = 0; y <= height; y += gridSize) {
          cacheCtx.beginPath();
          cacheCtx.arc(x, y, dotRadius, 0, Math.PI * 2);
          cacheCtx.fill();
        }
      }
    };

    const drawFrame = () => {
      if (!width || !height) return;

      // Blit pre-rendered static grid
      ctx.drawImage(cacheCanvas, 0, 0, width, height);

      if (reducedMotion) return;

      ctx.lineWidth = beamThickness;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';

      for (let b = 0; b < beams.length; b += 1) {
        const beam = beams[b];
        const pts = beam.points;
        const totalLen = polylineLength(pts);
        if (totalLen < 0.5) continue;

        let distFromTail = 0;

        for (let i = 0; i < pts.length - 1; i += 1) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (segLen < 0.1) continue;

          const u0 = distFromTail / totalLen;
          const u1 = (distFromTail + segLen) / totalLen;

          const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
          grad.addColorStop(0, rgbaString(sampleGradientStops(gradientStops, u0)));

          for (let s = 0; s < gradientStops.length; s += 1) {
            const stop = gradientStops[s];
            if (stop.offset > u0 && stop.offset < u1) {
              const localOffset = (stop.offset - u0) / (u1 - u0);
              grad.addColorStop(localOffset, rgbaString(stop.color));
            }
          }

          grad.addColorStop(1, rgbaString(sampleGradientStops(gradientStops, u1)));

          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          distFromTail += segLen;
        }
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimestamp = 0;
    };

    const tick = (timestamp) => {
      if (isTabHidden || reducedMotion) {
        stopLoop();
        return;
      }

      if (!lastTimestamp) {
        lastTimestamp = timestamp;
      }

      // Clamp delta time so long pauses never teleport beams
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
      lastTimestamp = timestamp;

      for (let i = 0; i < beams.length; i += 1) {
        const alive = advanceBeam(beams[i], dt, width, height, config);
        if (!alive) {
          beams[i] = createBeam(width, height, config);
        }
      }

      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (isTabHidden || reducedMotion || rafId !== null || !width || !height) return;
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const nextWidth = Math.max(0, Math.round(rect.width));
      const nextHeight = Math.max(0, Math.round(rect.height));
      if (!nextWidth || !nextHeight) {
        width = 0;
        height = 0;
        stopLoop();
        return;
      }

      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;

      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderStaticGridCache();

      if (beams.length !== beamCount) {
        beams = Array.from({ length: beamCount }, () => createBeam(width, height, config));
      } else {
        for (let i = 0; i < beams.length; i += 1) {
          const head = beams[i].points[beams[i].points.length - 1];
          if (head.x > width + gridSize || head.y > height + gridSize) {
            beams[i] = createBeam(width, height, config);
          }
        }
      }

      drawFrame();
      startLoop();
    };

    const handleVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        stopLoop();
      } else {
        drawFrame();
        startLoop();
      }
    };

    const handleMotionChange = () => {
      reducedMotion = mediaQuery.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame();
      } else {
        startLoop();
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    mediaQuery.addEventListener('change', handleMotionChange);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      mediaQuery.removeEventListener('change', handleMotionChange);
    };
  }, [
    gridSize,
    beamCount,
    beamThickness,
    minSpeed,
    maxSpeed,
    minLength,
    maxLength,
    gridOpacity,
    gridLineWidth,
    dotRadius,
    dotColor,
    backgroundColor,
    gradientStops,
  ]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};

export default AnimatedGridBackground;
