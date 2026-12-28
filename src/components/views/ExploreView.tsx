import { useEffect, useState } from 'react';
import { Check, ExternalLink, Minus, RefreshCw } from 'lucide-react';
import type { ProviderInfo } from '../../types/music';
import { GENRE_SHELVES } from '../../utils/starterCatalog';

interface ExploreViewProps {
  onSelectGenre: (genre: string) => void;
  onOpenVideoPlayer: () => void;
}

export function ExploreView({ onSelectGenre, onOpenVideoPlayer }: ExploreViewProps) {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProviders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/providers');
      if (!res.ok) throw new Error('Unable to fetch provider registry.');
      const data = (await res.json()) as { providers: ProviderInfo[] };
      setProviders(data.providers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error loading providers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProviders();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Explore Providers</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9A9AB0]">
            NEXORA MUSIC connects strictly through authorized APIs and user-owned storage. Third-party DRM, subscriptions, and ads are never bypassed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenVideoPlayer}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2C2C3E] bg-[#171722] px-4 py-2 text-xs font-medium text-[#F4F4F7] transition-colors hover:bg-[#222230] whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#22D3EE]" />
            Open Video Player
          </button>
          <button
            type="button"
            onClick={() => void loadProviders()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2C2C3E] bg-[#171722] px-3 py-2 text-xs font-medium text-[#C7C7D6] transition-colors hover:bg-[#222230] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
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

      {/* Provider Capability Matrix */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-[#F4F4F7]">Connected provider adapters</h2>

        {loading && (
          <div className="rounded-xl border border-[#232333] bg-[#14141C] p-6 text-sm text-[#9A9AB0]">
            Checking server provider adapters…
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto rounded-2xl border border-[#232333] bg-[#14141C]">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#252536] text-xs text-[#9A9AB0]">
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-center font-medium">Audio</th>
                  <th className="px-4 py-3 text-center font-medium">Video</th>
                  <th className="px-4 py-3 text-center font-medium">Background</th>
                  <th className="px-4 py-3 text-center font-medium">Web EQ</th>
                  <th className="px-4 py-3 text-center font-medium">Offline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20202F]">
                {providers.map((p) => (
                  <tr key={p.id} className="hover:bg-[#191924]">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#F4F4F7]">{p.name}</div>
                      <div className="mt-0.5 text-xs text-[#9A9AB0]">{p.description}</div>
                      <div className="mt-0.5 text-xs text-[#73738C]">{p.licenseSummary}</div>
                      {p.configHint && (
                        <div className="mt-1 text-xs text-[#22D3EE]/90">{p.configHint}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      <span className={p.configured ? 'text-[#22D3EE]' : 'text-[#9A9AB0]'}>
                        {p.configured ? 'Active' : 'Needs server key'}
                      </span>
                    </td>
                    {[
                      p.supportsAudio,
                      p.supportsVideo,
                      p.supportsBackgroundPlayback,
                      p.supportsEqualizer,
                      p.supportsOfflineDownload,
                    ].map((flag, i) => (
                      <td key={i} className="px-4 py-3.5 text-center">
                        {flag ? (
                          <Check className="mx-auto h-4 w-4 text-[#22D3EE]" aria-label="Supported" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-[#4B4B63]" aria-label="Not supported" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
