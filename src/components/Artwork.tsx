import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: string;
}

export function Artwork({
  src,
  alt,
  className = 'h-12 w-12',
  rounded = 'rounded-lg',
}: ArtworkProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${className} ${rounded} flex shrink-0 items-center justify-center bg-gradient-to-br from-[#231F36] via-[#181822] to-[#111921] text-[#9A9AB0]`}
        aria-label={alt}
      >
        <Disc3 className="h-1/3 w-1/3 opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${rounded} shrink-0 object-cover bg-[#181822]`}
      loading="lazy"
    />
  );
}
