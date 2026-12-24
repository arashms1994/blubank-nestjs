import { CircleHelp } from 'lucide-react';

import { Button } from './button';
import { Icon } from './icons';

export interface AppHeaderProps {
  title?: string;
  onBack?: () => void;
  onSupport?: () => void;
}

export function AppHeader({ title, onBack, onSupport }: AppHeaderProps) {
  return (
    <header className="app-header-grid grid min-h-14 items-center gap-2">
      <Button
        aria-label="بازگشت"
        className="size-11"
        onClick={onBack}
        size="fab"
        variant="quiet"
      >
        <Icon className="size-5" name="back" />
      </Button>
      <h1 className="text-center text-base font-semibold">{title}</h1>
      <Button
        aria-label="پشتیبانی"
        className="size-11"
        onClick={onSupport}
        size="fab"
        variant="quiet"
      >
        <CircleHelp aria-hidden="true" className="size-5" />
      </Button>
    </header>
  );
}
