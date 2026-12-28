import { ExternalLink } from 'lucide-react';
import { BROWSE_CATEGORIES } from '../../utils/languageCatalog';
import { GENRE_SHELVES } from '../../utils/starterCatalog';

interface ExploreViewProps {
  onSelectGenre: (genre: string) => void;
  onOpenVideoPlayer: () => void;
}

export function ExploreView({ onSelectGenre, onOpenVideoPlayer }: ExploreViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Explore</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9A9AB0]">
            Discover genres, languages, moods, and music videos in one place.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenVideoPlayer}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2C2C3E] bg-[#171722] px-4 py-2 text-xs font-medium text-[#F4F4F7] transition-colors hover:bg-[#222230] whitespace-nowrap shrink-0"
        >
          <ExternalLink className="h-3.5 w-3.5 text-[#22D3EE]" />
          Open Video Player
        </button>
      </div>

      {/* Genres */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-[#F4F4F7]">Explore genres</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {GENRE_SHELVES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGenre(g.id)}
              className={`flex h-20 items-end rounded-xl border border-white/5 bg-gradient-to-br ${g.tone} p-3.5 text-left text-sm font-medium text-[#F4F4F7] transition-transform hover:-translate-y-0.5`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </section>

      {/* Languages & Moods */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-[#F4F4F7]">Languages & moods</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {BROWSE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectGenre(cat.query)}
              className={`flex h-24 flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br ${cat.tone} p-4 text-left transition-all hover:-translate-y-0.5 hover:border-white/25 hover:shadow-xl`}
            >
              <span className="text-sm font-semibold text-white">{cat.label}</span>
              <span className="text-[11px] text-white/75">{cat.subtitle}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
