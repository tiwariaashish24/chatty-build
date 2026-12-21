/**
 * Static, ultra-subtle champagne-gold wave accent anchored to the lower portion
 * of the chat canvas. Purely decorative and non-animated so it never distracts
 * from message readability or uses unnecessary GPU compositing.
 */
const ChatWaveBackground = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-56 overflow-hidden select-none"
  >
    <svg
      viewBox="0 0 1440 280"
      preserveAspectRatio="none"
      className="h-full w-full"
    >
      <path
        d="M0,190 C260,120 520,250 820,175 C1080,110 1280,155 1440,120 L1440,280 L0,280 Z"
        fill="var(--wave-fill)"
      />
      <path
        d="M0,210 C280,145 560,255 860,190 C1120,135 1300,175 1440,145"
        fill="none"
        stroke="var(--wave-stroke)"
        strokeWidth="1.2"
      />
      <path
        d="M0,235 C310,175 590,265 920,208 C1170,165 1320,195 1440,175"
        fill="none"
        stroke="var(--wave-stroke)"
        strokeWidth="0.9"
        opacity="0.7"
      />
      <path
        d="M0,258 C340,215 620,275 960,230 C1200,198 1340,220 1440,205"
        fill="none"
        stroke="var(--wave-stroke)"
        strokeWidth="0.7"
        opacity="0.45"
      />
    </svg>
  </div>
);

export default ChatWaveBackground;
