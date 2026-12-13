import { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';

export const HERO_IMAGE_PATH = '/src/assets/images/maqam_sanctum_hero_1797119225953.jpg';
export const AGENT_EMBLEM_PATH = '/src/assets/images/soloagent_emblem_1797119225577.jpg';

export function MaqamLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14181f" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="34.5"
        height="34.5"
        rx="9.25"
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="1.5"
      />
      <path
        d="M11.5 28.5V17.5C11.5 12.8056 15.3056 9 20 9C24.6944 9 28.5 12.8056 28.5 17.5V28.5"
        stroke="#f6f6f4"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M15.75 28.5V19.75L20 15.5L24.25 19.75V28.5"
        stroke="#34d399"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 11.2L21.75 12.95L20 14.7L18.25 12.95Z" fill="#34d399" />
      <path
        d="M13 28.5H27"
        stroke="#f6f6f4"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AgentEmblem({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-9 h-9 rounded-xl';

  if (failed) {
    return (
      <div
        className={`${sizeClass} bg-gradient-to-br from-stone-800 to-emerald-900 text-white flex items-center justify-center shrink-0 border border-stone-200 dark:border-white/10`}
      >
        <Sparkles className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </div>
    );
  }

  return (
    <img
      src={AGENT_EMBLEM_PATH}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} object-cover shrink-0 border border-stone-200/80 dark:border-white/10`}
    />
  );
}
