import {
  Avatar as ShadcnAvatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar.tsx';

/* Harmonious charcoal / warm stone / champagne gold fallback tones */
const AVATAR_TONES = [
  'bg-[#2A261E] text-[#E8C98A] light:bg-[#F3E9D2] light:text-[#7A5D24]',
  'bg-[#262629] text-[#E4E4E7] light:bg-[#E7E5DF] light:text-[#27272A]',
  'bg-[#2A241C] text-[#D4AF67] light:bg-[#EFE6D4] light:text-[#6B5020]',
  'bg-[#222624] text-[#A7D3C0] light:bg-[#E2EFEA] light:text-[#1D5E46]',
  'bg-[#292422] text-[#DEC7B6] light:bg-[#EFE6DF] light:text-[#634A38]',
];

const getToneIndex = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return Math.abs(hash) % AVATAR_TONES.length;
};

const Avatar = ({
  src,
  alt = 'User',
  size = 'md',
  className = '',
  online = false,
  ringClassName = 'ring-sidebar',
}) => {
  const sizeStyles = {
    xs: 'size-7',
    sm: 'size-8',
    md: 'size-9',
    lg: 'size-10',
    xl: 'size-16',
  };
  const textStyles = {
    xs: 'text-[10px]',
    sm: 'text-xs',
    md: 'text-xs',
    lg: 'text-[13px]',
    xl: 'text-lg',
  };
  const badgeStyles = {
    xs: 'size-2',
    sm: 'size-2',
    md: 'size-2.5',
    lg: 'size-2.5',
    xl: 'size-3.5',
  };

  const initials = (alt || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const tone = AVATAR_TONES[getToneIndex(alt)];

  return (
    <ShadcnAvatar
      size={size === 'sm' || size === 'xs' ? 'sm' : size === 'lg' ? 'lg' : 'default'}
      className={`${sizeStyles[size] || sizeStyles.md} shrink-0 after:border-border/70 ${className}`}
    >
      {src && <AvatarImage src={src} alt={alt} />}
      <AvatarFallback
        aria-label={alt}
        className={`font-semibold tracking-tight ${tone} ${textStyles[size] || textStyles.md}`}
      >
        {initials || 'U'}
      </AvatarFallback>
      {online && (
        <AvatarBadge
          className={`${badgeStyles[size] || badgeStyles.md} bg-[#10B981] ring-2 ${ringClassName}`}
        />
      )}
    </ShadcnAvatar>
  );
};

export default Avatar;
