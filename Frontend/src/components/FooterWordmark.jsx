import { useCallback, useEffect, useId, useRef } from 'react';

/**
 * Actual optically kerned SVG vector glyph paths for "CHATTY"
 * extracted from real TrueType outlines (including inner counter for "A").
 */
const VIEWBOX_WIDTH = 1046;
const VIEWBOX_HEIGHT = 228;
const SPOTLIGHT_RADIUS = 148;
const GLOW_RADIUS = 165;
const TOTAL_SETTLE_FADE_MS = 220;

const WORDMARK_PATHS = [
  // C
  {
    id: 'C-0',
    letter: 'C',
    d: 'M164.3 197.6Q144.6 207.1 112.9 207.1Q71.4 207.1 47.7 182.8Q24 158.4 24 117.9Q24 74.7 50.7 47.8Q77.3 21 119.9 21Q146.3 21 164.3 27.6V66.7Q146.3 55.9 123.2 55.9Q97.8 55.9 82.2 71.8Q66.7 87.8 66.7 115Q66.7 141.1 81.4 156.6Q96.1 172.1 120.9 172.1Q144.6 172.1 164.3 160.6Z',
    delay: 0,
    duration: 1120,
  },
  // H
  {
    id: 'H-0',
    letter: 'H',
    d: 'M348.1 204H307.4V130.7H232.9V204H192.3V24H232.9V95.8H307.4V24H348.1Z',
    delay: 45,
    duration: 1120,
  },
  // A (outer contour)
  {
    id: 'A-0',
    letter: 'A',
    d: 'M543.7 204H499.5L486.7 164H422.7L410 204H366.1L431.6 24H479.7Z',
    delay: 90,
    duration: 1120,
  },
  // A (inner counter)
  {
    id: 'A-1',
    letter: 'A',
    d: 'M477.4 132.8 458.1 72.3Q456 65.5 455.1 56.1H454.1Q453.5 64 451 71.8L431.4 132.8Z',
    delay: 130,
    duration: 980,
  },
  // T (first)
  {
    id: 'T1-0',
    letter: 'T',
    d: 'M694.8 57H643.5V204H602.8V57H551.7V24H694.8Z',
    delay: 150,
    duration: 1080,
  },
  // T (second)
  {
    id: 'T2-0',
    letter: 'T',
    d: 'M859.9 57H808.6V204H767.9V57H716.8V24H859.9Z',
    delay: 195,
    duration: 1080,
  },
  // Y
  {
    id: 'Y-0',
    letter: 'Y',
    d: 'M1022.2 24 963.6 140V204H923V140.7L865.9 24H912.2L941.2 91.2Q942 93 945.4 105.8H945.9Q947.5 96.8 949.8 91.7L979.3 24Z',
    delay: 240,
    duration: 1080,
  },
];

const LAST_PATH_END =
  Math.max(...WORDMARK_PATHS.map((p) => p.delay + p.duration)) + TOTAL_SETTLE_FADE_MS;

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const FooterWordmark = ({
  className = '',
  compact = false,
  bare = false,
  showMeta = true,
  spotlightVariant = 'gold',
  metaText = 'Made for the conversations that matter.',
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, '');
  const strokeGradientId = `fw-spot-${safeId}`;
  const glowGradientId = `fw-glow-${safeId}`;
  const blurFilterId = `fw-blur-${safeId}`;

  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const basePathRefs = useRef([]);
  const drawPathRefs = useRef([]);
  const strokeGradRef = useRef(null);
  const glowGradRef = useRef(null);
  const spotlightGroupRef = useRef(null);
  const glowGroupRef = useRef(null);

  const stateRef = useRef({
    drawStarted: false,
    drawComplete: false,
    drawRafId: null,
    spotRafId: null,
    targetX: VIEWBOX_WIDTH / 2,
    targetY: VIEWBOX_HEIGHT / 2,
    currentX: VIEWBOX_WIDTH / 2,
    currentY: VIEWBOX_HEIGHT / 2,
    targetOpacity: 0,
    currentOpacity: 0,
    pointerInside: false,
    hasPointerMoved: false,
    reducedMotion: false,
    lengths: [],
  });

  const applySpotlightFrame = useCallback(() => {
    const state = stateRef.current;
    const strokeGrad = strokeGradRef.current;
    const glowGrad = glowGradRef.current;
    const spotGroup = spotlightGroupRef.current;
    const glowGroup = glowGroupRef.current;
    if (!strokeGrad || !glowGrad || !spotGroup || !glowGroup) return;

    const cx = state.currentX.toFixed(2);
    const cy = state.currentY.toFixed(2);
    strokeGrad.setAttribute('cx', cx);
    strokeGrad.setAttribute('cy', cy);
    glowGrad.setAttribute('cx', cx);
    glowGrad.setAttribute('cy', cy);

    const opacityStr = state.currentOpacity.toFixed(3);
    spotGroup.style.opacity = opacityStr;
    glowGroup.style.opacity = opacityStr;
  }, []);

  const scheduleSpotlight = useCallback(() => {
    const state = stateRef.current;
    if (!state.drawComplete || state.spotRafId !== null) return;

    const tick = () => {
      if (state.reducedMotion) {
        state.currentX = state.targetX;
        state.currentY = state.targetY;
        state.currentOpacity = state.targetOpacity;
        applySpotlightFrame();
        state.spotRafId = null;
        return;
      }

      const posEase = 0.24;
      const opacityEase = state.targetOpacity > state.currentOpacity ? 0.18 : 0.1;

      state.currentX += (state.targetX - state.currentX) * posEase;
      state.currentY += (state.targetY - state.currentY) * posEase;
      state.currentOpacity += (state.targetOpacity - state.currentOpacity) * opacityEase;

      const settledPos =
        Math.abs(state.targetX - state.currentX) < 0.15 &&
        Math.abs(state.targetY - state.currentY) < 0.15;
      const settledOpacity = Math.abs(state.targetOpacity - state.currentOpacity) < 0.004;

      if (settledPos) {
        state.currentX = state.targetX;
        state.currentY = state.targetY;
      }
      if (settledOpacity) {
        state.currentOpacity = state.targetOpacity;
      }

      applySpotlightFrame();

      if (settledPos && settledOpacity) {
        state.spotRafId = null;
        return;
      }

      state.spotRafId = window.requestAnimationFrame(tick);
    };

    state.spotRafId = window.requestAnimationFrame(tick);
  }, [applySpotlightFrame]);

  const mapPointerToSvg = useCallback((event) => {
    const svg = svgRef.current;
    if (!svg) return null;

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const local = point.matrixTransform(ctm.inverse());
      return { x: local.x, y: local.y };
    }

    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEWBOX_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEWBOX_HEIGHT,
    };
  }, []);

  const handlePointerEnter = useCallback(
    (event) => {
      if (event.pointerType === 'touch') return;
      const coords = mapPointerToSvg(event);
      if (!coords) return;
      const state = stateRef.current;
      state.pointerInside = true;
      state.targetX = coords.x;
      state.targetY = coords.y;
      if (!state.hasPointerMoved || state.currentOpacity < 0.02) {
        state.currentX = coords.x;
        state.currentY = coords.y;
        state.hasPointerMoved = true;
      }
      state.targetOpacity = 1;
      scheduleSpotlight();
    },
    [mapPointerToSvg, scheduleSpotlight],
  );

  const handlePointerMove = useCallback(
    (event) => {
      if (event.pointerType === 'touch') return;
      const coords = mapPointerToSvg(event);
      if (!coords) return;
      const state = stateRef.current;
      state.pointerInside = true;
      state.targetX = coords.x;
      state.targetY = coords.y;
      if (!state.hasPointerMoved) {
        state.currentX = coords.x;
        state.currentY = coords.y;
        state.hasPointerMoved = true;
      }
      state.targetOpacity = 1;
      scheduleSpotlight();
    },
    [mapPointerToSvg, scheduleSpotlight],
  );

  const handlePointerLeave = useCallback((event) => {
    if (event.pointerType === 'touch') return;
    const state = stateRef.current;
    state.pointerInside = false;
    state.targetOpacity = 0;
    scheduleSpotlight();
  }, [scheduleSpotlight]);

  const finishDrawingImmediately = useCallback(() => {
    const state = stateRef.current;
    WORDMARK_PATHS.forEach((_, idx) => {
      const baseEl = basePathRefs.current[idx];
      const drawEl = drawPathRefs.current[idx];
      if (baseEl) {
        baseEl.style.opacity = '1';
      }
      if (drawEl) {
        drawEl.style.strokeDashoffset = '0';
        drawEl.style.opacity = '0';
      }
    });
    state.drawComplete = true;
    if (state.pointerInside) {
      state.currentX = state.targetX;
      state.currentY = state.targetY;
      state.targetOpacity = 1;
      scheduleSpotlight();
    }
  }, [scheduleSpotlight]);

  const startPencilDraw = useCallback(() => {
    const state = stateRef.current;
    if (state.drawStarted) return;
    state.drawStarted = true;

    if (state.reducedMotion) {
      finishDrawingImmediately();
      return;
    }

    const startTime = performance.now();

    const frame = (now) => {
      const elapsed = now - startTime;

      WORDMARK_PATHS.forEach((item, idx) => {
        const drawEl = drawPathRefs.current[idx];
        const baseEl = basePathRefs.current[idx];
        const totalLength = state.lengths[idx] || 0;
        if (!drawEl || !baseEl || !totalLength) return;

        if (elapsed < item.delay) {
          drawEl.style.strokeDashoffset = `${totalLength}`;
          drawEl.style.opacity = '0';
          baseEl.style.opacity = '0';
          return;
        }

        const drawElapsed = elapsed - item.delay;
        const drawProgress = Math.min(drawElapsed / item.duration, 1);
        const eased = easeInOutCubic(drawProgress);
        drawEl.style.strokeDashoffset = `${(totalLength * (1 - eased)).toFixed(2)}`;

        if (drawProgress < 1) {
          // Active pencil stroke in subtle gray; base outline stays hidden
          drawEl.style.opacity = '1';
          baseEl.style.opacity = '0';
        } else {
          // Smooth hand-off from pencil trace to resting subtle outline
          const fadeProgress = Math.min(
            (drawElapsed - item.duration) / TOTAL_SETTLE_FADE_MS,
            1,
          );
          drawEl.style.opacity = `${(1 - fadeProgress).toFixed(3)}`;
          baseEl.style.opacity = `${fadeProgress.toFixed(3)}`;
        }
      });

      if (elapsed < LAST_PATH_END) {
        state.drawRafId = window.requestAnimationFrame(frame);
        return;
      }

      state.drawRafId = null;
      state.drawComplete = true;

      // Unlock spotlight smoothly if cursor is already over the wordmark
      if (state.pointerInside) {
        state.currentX = state.targetX;
        state.currentY = state.targetY;
        state.targetOpacity = 1;
        scheduleSpotlight();
      }
    };

    state.drawRafId = window.requestAnimationFrame(frame);
  }, [finishDrawingImmediately, scheduleSpotlight]);

  useEffect(() => {
    const state = stateRef.current;

    // Measure actual SVG path lengths and initialize hidden drawing state
    state.lengths = WORDMARK_PATHS.map((_, idx) => {
      const drawEl = drawPathRefs.current[idx];
      const baseEl = basePathRefs.current[idx];
      const len = drawEl ? drawEl.getTotalLength() : 0;
      if (drawEl && len) {
        drawEl.style.strokeDasharray = `${len}`;
        drawEl.style.strokeDashoffset = `${len}`;
        drawEl.style.opacity = '0';
      }
      if (baseEl) {
        baseEl.style.opacity = '0';
      }
      return len;
    });

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      state.reducedMotion = mediaQuery.matches;
      if (state.reducedMotion && state.drawStarted && !state.drawComplete) {
        if (state.drawRafId !== null) {
          window.cancelAnimationFrame(state.drawRafId);
          state.drawRafId = null;
        }
        finishDrawingImmediately();
      }
    };
    syncMotion();
    mediaQuery.addEventListener('change', syncMotion);

    // Trigger drawing animation once when footer enters viewport
    let observer;
    const container = containerRef.current;
    if (container && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            startPencilDraw();
            observer.disconnect();
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(container);
    } else {
      startPencilDraw();
    }

    return () => {
      observer?.disconnect();
      mediaQuery.removeEventListener('change', syncMotion);
      if (state.drawRafId !== null) {
        window.cancelAnimationFrame(state.drawRafId);
        state.drawRafId = null;
      }
      if (state.spotRafId !== null) {
        window.cancelAnimationFrame(state.spotRafId);
        state.spotRafId = null;
      }
    };
  }, [finishDrawingImmediately, startPencilDraw]);

  const Wrapper = bare ? 'div' : 'footer';

  return (
    <Wrapper
      ref={containerRef}
      className={`w-full overflow-hidden ${
        bare ? '' : compact ? 'pt-3' : 'border-t border-border/70 pt-8 pb-3'
      } ${className}`}
    >
      {showMeta && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{metaText}</span>
          <span className="text-muted-foreground/75">© {new Date().getFullYear()} Chatty</span>
        </div>
      )}

      <div
        className="relative w-full py-2 select-none"
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label="CHATTY"
          className="block h-auto w-full max-w-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {spotlightVariant === 'champagne-pink' ? (
              <>
                <radialGradient
                  ref={strokeGradRef}
                  id={strokeGradientId}
                  gradientUnits="userSpaceOnUse"
                  cx={VIEWBOX_WIDTH / 2}
                  cy={VIEWBOX_HEIGHT / 2}
                  r={SPOTLIGHT_RADIUS}
                >
                  <stop offset="0%" stopColor="#FCE7F3" stopOpacity="1" />
                  <stop offset="22%" stopColor="#F59E0B" stopOpacity="0.98" />
                  <stop offset="50%" stopColor="#D6B46D" stopOpacity="0.88" />
                  <stop offset="80%" stopColor="#A88B52" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#D6B46D" stopOpacity="0" />
                </radialGradient>

                <radialGradient
                  ref={glowGradRef}
                  id={glowGradientId}
                  gradientUnits="userSpaceOnUse"
                  cx={VIEWBOX_WIDTH / 2}
                  cy={VIEWBOX_HEIGHT / 2}
                  r={GLOW_RADIUS}
                >
                  <stop offset="0%" stopColor="#FBCFE8" stopOpacity="0.34" />
                  <stop offset="35%" stopColor="#F59E0B" stopOpacity="0.24" />
                  <stop offset="70%" stopColor="#D6B46D" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#D6B46D" stopOpacity="0" />
                </radialGradient>

                <filter id={blurFilterId} x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="1.8" />
                </filter>
              </>
            ) : (
              <>
                <radialGradient
                  ref={strokeGradRef}
                  id={strokeGradientId}
                  gradientUnits="userSpaceOnUse"
                  cx={VIEWBOX_WIDTH / 2}
                  cy={VIEWBOX_HEIGHT / 2}
                  r={SPOTLIGHT_RADIUS}
                >
                  <stop offset="0%" style={{ stopColor: 'var(--wordmark-spot-core, #FFE7AC)' }} stopOpacity="1" />
                  <stop offset="22%" style={{ stopColor: 'var(--wordmark-spot-accent, #D6B46D)' }} stopOpacity="0.96" />
                  <stop offset="56%" style={{ stopColor: 'var(--wordmark-spot-mid, #A88B52)' }} stopOpacity="0.48" />
                  <stop offset="84%" style={{ stopColor: 'var(--wordmark-spot-accent, #D6B46D)' }} stopOpacity="0.12" />
                  <stop offset="100%" style={{ stopColor: 'var(--wordmark-spot-accent, #D6B46D)' }} stopOpacity="0" />
                </radialGradient>

                <radialGradient
                  ref={glowGradRef}
                  id={glowGradientId}
                  gradientUnits="userSpaceOnUse"
                  cx={VIEWBOX_WIDTH / 2}
                  cy={VIEWBOX_HEIGHT / 2}
                  r={GLOW_RADIUS}
                >
                  <stop offset="0%" style={{ stopColor: 'var(--wordmark-spot-accent, #D6B46D)' }} stopOpacity="0.42" />
                  <stop offset="52%" style={{ stopColor: 'var(--wordmark-spot-mid, #A88B52)' }} stopOpacity="0.16" />
                  <stop offset="100%" style={{ stopColor: 'var(--wordmark-spot-accent, #D6B46D)' }} stopOpacity="0" />
                </radialGradient>

                <filter id={blurFilterId} x="-12%" y="-25%" width="124%" height="150%">
                  <feGaussianBlur stdDeviation="2.6" />
                </filter>
              </>
            )}
          </defs>

          {/* Layer 1: Default subtle dark-gray outline (revealed as each letter finishes drawing) */}
          <g data-layer="base-outline" aria-hidden="true">
            {WORDMARK_PATHS.map((item, idx) => (
              <path
                key={item.id}
                ref={(el) => {
                  basePathRefs.current[idx] = el;
                }}
                d={item.d}
                fill="transparent"
                stroke="var(--wordmark-base-stroke, #2c3342)"
                strokeWidth="1.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ opacity: 0 }}
              />
            ))}
          </g>

          {/* Layer 2: Pencil-drawing animation layer (near-simultaneous subtle gray vector stroke) */}
          <g data-layer="pencil-draw" aria-hidden="true" style={{ pointerEvents: 'none' }}>
            {WORDMARK_PATHS.map((item, idx) => (
              <path
                key={item.id}
                ref={(el) => {
                  drawPathRefs.current[idx] = el;
                }}
                d={item.d}
                fill="transparent"
                stroke="var(--wordmark-draw-stroke, #525b6e)"
                strokeWidth="1.65"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ opacity: 0 }}
              />
            ))}
          </g>

          {/* Layer 3a: Subtle, refined champagne-gold bloom following cursor */}
          <g
            ref={glowGroupRef}
            data-layer="spotlight-glow"
            aria-hidden="true"
            filter={`url(#${blurFilterId})`}
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            {WORDMARK_PATHS.map((item) => (
              <path
                key={item.id}
                d={item.d}
                fill="transparent"
                stroke={`url(#${glowGradientId})`}
                strokeWidth="3.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>

          {/* Layer 3b: Thin, sharp champagne-gold outline spotlight following cursor */}
          <g
            ref={spotlightGroupRef}
            data-layer="spotlight-stroke"
            aria-hidden="true"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            {WORDMARK_PATHS.map((item) => (
              <path
                key={item.id}
                d={item.d}
                fill="transparent"
                stroke={`url(#${strokeGradientId})`}
                strokeWidth="1.9"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        </svg>
      </div>
    </Wrapper>
  );
};

export default FooterWordmark;
