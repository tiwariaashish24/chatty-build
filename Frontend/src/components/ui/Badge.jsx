import { Badge as ShadcnBadge } from '@/components/ui/badge.tsx';

const Badge = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'border-border bg-secondary text-muted-foreground',
    primary: 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary',
    gold: 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary',
    success: 'border-emerald-500/25 bg-emerald-500/12 text-emerald-500 dark:text-[#10B981]',
    danger: 'border-destructive/25 bg-destructive/12 text-destructive',
    warning: 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-gold-light light:text-primary',
  };

  return (
    <ShadcnBadge
      variant="outline"
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${variants[variant] || variants.default} ${className}`}
    >
      {children}
    </ShadcnBadge>
  );
};

export default Badge;
