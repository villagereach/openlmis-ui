import { useState } from 'react';
import {
  DEFAULT_HEADER_LOGO_URL,
  DEFAULT_LOGO_URL,
  useAppName,
  useLogoUrl,
} from '@/lib/app-configuration';
import { cn } from '@/lib/utils';

type LogoProps = {
  className?: string;
  src?: string;
  slot?: 'auth' | 'header';
  alt?: string;
};

export function Logo({ className, src, alt, slot = 'header' }: LogoProps) {
  const configuredName = useAppName();
  const configuredUrl = useLogoUrl(slot);
  const appName = alt ?? configuredName;
  const logoUrl = src ?? configuredUrl;
  const fallbackUrl = slot === 'header' ? DEFAULT_HEADER_LOGO_URL : DEFAULT_LOGO_URL;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <img
      alt={appName}
      className={cn('block h-5 w-auto shrink-0', className)}
      onError={() => setFailedUrl(logoUrl)}
      src={failedUrl === logoUrl ? fallbackUrl : logoUrl}
    />
  );
}
