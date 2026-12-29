interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
  showWordmark?: boolean;
  name?: string;
}

export function BrandLogo({
  size = 'md',
  tone = 'dark',
  showWordmark = true,
  name = 'Klicko',
}: BrandLogoProps) {
  const iconSize =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm'
      ? 'text-xl'
      : size === 'lg'
        ? 'text-3xl'
        : 'text-2xl sm:text-[1.7rem]';
  const textColor = tone === 'light' ? 'text-white' : 'text-ink';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/klicko-logo.svg"
        alt={`${name} logo`}
        className={`${iconSize} rounded-lg shrink-0 shadow-xs`}
      />
      {showWordmark && (
        <span
          className={`font-display font-semibold tracking-tight leading-none ${textSize} ${textColor}`}
        >
          {name}
        </span>
      )}
    </span>
  );
}
