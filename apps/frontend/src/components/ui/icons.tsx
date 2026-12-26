import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  LockKeyhole,
  type LucideIcon,
  Phone,
  UserRound,
  Video,
} from 'lucide-react';

export type IconName =
  | 'back'
  | 'next'
  | 'calendar'
  | 'check'
  | 'chevron-down'
  | 'help'
  | 'card'
  | 'lock'
  | 'phone'
  | 'user'
  | 'video'
  | 'national-id';

const iconMap: Record<Exclude<IconName, 'national-id'>, LucideIcon> = {
  back: ChevronRight,
  next: ArrowLeft,
  calendar: CalendarDays,
  check: Check,
  'chevron-down': ChevronDown,
  help: CircleHelp,
  card: CreditCard,
  lock: LockKeyhole,
  phone: Phone,
  user: UserRound,
  video: Video,
};

export interface IconProps {
  name: IconName;
  className?: string;
  decorative?: boolean;
}

export function Icon({ name, className, decorative = true }: IconProps) {
  if (name === 'national-id') {
    return <NationalIdIcon className={className} decorative={decorative} />;
  }
  const Component = iconMap[name];
  return <Component aria-hidden={decorative} className={className} />;
}

export function NationalIdIcon({
  className,
  decorative = true,
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <svg
      aria-hidden={decorative}
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect height="16" rx="3" stroke="currentColor" strokeWidth="1.7" width="20" x="2" y="4" />
      <circle cx="8" cy="10" r="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 16c.7-1.4 1.7-2 3-2s2.3.6 3 2M14 9h5M14 13h5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}
