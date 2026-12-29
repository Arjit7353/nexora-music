import { useEffect, useState } from 'react';
import { getSingerInitials } from '../utils/languageCatalog';

const AVATAR_CACHE_KEY = 'nexora_singer_avatars_v2';

function readAvatarCache(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(AVATAR_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAvatarCache(map: Record<string, string>): void {
  try {
    window.localStorage.setItem(AVATAR_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Batch-load real singer photos from /api/artists/avatars with instant localStorage caching.
 */
export function useSingerAvatars(names: string[]): Record<string, string> {
  const [avatars, setAvatars] = useState<Record<string, string>>(() => readAvatarCache());
  const key = names.join('|');

  useEffect(() => {
    const missing = names.filter((n) => !avatars[n]);
    if (missing.length === 0) return;

    let active = true;
    fetch(`/api/artists/avatars?names=${encodeURIComponent(missing.join(','))}`)
      .then((res) => (res.ok ? res.json() : { avatars: {} }))
      .then((data: { avatars?: Record<string, string> }) => {
        if (!active || !data.avatars) return;
        const incoming = data.avatars;
        if (Object.keys(incoming).length === 0) return;
        setAvatars((prev) => {
          const merged = { ...prev, ...incoming };
          writeAvatarCache(merged);
          return merged;
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return avatars;
}

interface SingerAvatarProps {
  name: string;
  imageUrl?: string;
  gradient: string;
  sizeClass?: string;
}

export function SingerAvatar({
  name,
  imageUrl,
  gradient,
  sizeClass = 'h-16 w-16',
}: SingerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden rounded-full border border-white/15 bg-gradient-to-br ${gradient} shadow-lg transition-transform group-hover:scale-105 group-hover:border-[#22D3EE]/70 ${sizeClass}`}
      >
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-full border border-white/10 bg-gradient-to-br ${gradient} text-sm font-bold text-white shadow-lg transition-transform group-hover:scale-105 group-hover:border-[#22D3EE]/70 ${sizeClass}`}
    >
      {getSingerInitials(name)}
    </div>
  );
}
