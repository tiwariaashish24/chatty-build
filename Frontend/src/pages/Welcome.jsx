import { Link } from 'react-router-dom';
import { ArrowRight, Check, LogIn } from 'lucide-react';

const Welcome = () => (
  <main className="mx-auto flex w-full max-w-2xl flex-col items-center text-center">
    <h1 className="text-[clamp(2.4rem,6vw,4.5rem)] font-bold tracking-[-0.045em] leading-[1.06] text-[#F5F5F5]">
      Your people.
      <br />
      <span className="text-[#E8C98A]">Your conversations.</span>
    </h1>

    <p className="mt-5 max-w-xl text-[clamp(0.98rem,1.4vw,1.1rem)] leading-relaxed text-[#A1A1AA]">
      Thoughtful conversations, all in one place. Catch up with your people and pick up right where you left off.
    </p>

    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <Link to="/signup" className="auth-cta-primary">
        <span>Get Started</span>
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <Link to="/login" className="auth-cta-secondary">
        <LogIn className="size-4" aria-hidden="true" />
        <span>Log In</span>
      </Link>
    </div>

    <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-[13px] text-[#A1A1AA]">
      <span className="inline-flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-full border border-[rgba(212,175,103,0.32)] bg-[rgba(212,175,103,0.1)] text-[#E8C98A]">
          <Check className="size-3" aria-hidden="true" />
        </span>
        Private, secure conversations
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-full border border-[rgba(212,175,103,0.32)] bg-[rgba(212,175,103,0.1)] text-[#E8C98A]">
          <Check className="size-3" aria-hidden="true" />
        </span>
        Spaces for every group
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-full border border-[rgba(212,175,103,0.32)] bg-[rgba(212,175,103,0.1)] text-[#E8C98A]">
          <Check className="size-3" aria-hidden="true" />
        </span>
        Stay close, wherever you are
      </span>
    </div>
  </main>
);

export default Welcome;
