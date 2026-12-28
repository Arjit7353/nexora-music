import type { EqualizerPresetId } from '../types/music';
import { EQ_BANDS, EQ_PRESETS } from '../utils/audioLogic';

interface EqualizerPanelProps {
  enabled: boolean;
  preset: EqualizerPresetId;
  bands: number[];
  activeStatus: 'active' | 'bypassed-source' | 'off';
  onToggleEnabled: (enabled: boolean) => void;
  onSelectPreset: (preset: EqualizerPresetId) => void;
  onChangeBand: (index: number, gain: number) => void;
}

const PRESET_LIST: Array<{ id: Exclude<EqualizerPresetId, 'custom'>; label: string }> = [
  { id: 'flat', label: 'Flat' },
  { id: 'bass-boost', label: 'Bass Boost' },
  { id: 'pop', label: 'Pop' },
  { id: 'rock', label: 'Rock' },
  { id: 'classical', label: 'Classical' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'vocal', label: 'Vocal' },
];

export function EqualizerPanel({
  enabled,
  preset,
  bands,
  activeStatus,
  onToggleEnabled,
  onSelectPreset,
  onChangeBand,
}: EqualizerPanelProps) {
  // Build SVG polyline for frequency curve visualization
  const width = 420;
  const height = 96;
  const points = EQ_BANDS.map((_, i) => {
    const x = 24 + (i / (EQ_BANDS.length - 1)) * (width - 48);
    const g = enabled ? bands[i] ?? 0 : 0;
    const y = height / 2 - (g / 12) * (height / 2 - 14);
    return `${x},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#F4F4F7]">5-Band Studio Equalizer</h3>
          <p className="mt-0.5 text-xs text-[#9A9AB0]">
            {activeStatus === 'bypassed-source'
              ? 'Bypassed for current source — Web Audio EQ only processes local and CORS-permitted audio.'
              : activeStatus === 'active'
              ? 'Active via Web Audio API BiquadFilter pipeline.'
              : 'Equalizer is currently off (unity pass-through).'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleEnabled(!enabled)}
          aria-pressed={enabled}
          className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            enabled
              ? 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED]'
              : 'border border-[#2D2D3E] bg-[#1C1C26] text-[#C7C7D6] hover:bg-[#242434]'
          }`}
        >
          {enabled ? 'EQ Enabled' : 'Enable EQ'}
        </button>
      </div>

      {/* Response Curve SVG */}
      <div className="overflow-hidden rounded-xl border border-[#252536] bg-[#12121A] p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" aria-label="Equalizer frequency curve">
          <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#262638" strokeDasharray="3 4" />
          <polyline
            fill="none"
            stroke={enabled && activeStatus !== 'bypassed-source' ? '#22D3EE' : '#6E6E85'}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points}
          />
          {EQ_BANDS.map((band, i) => {
            const x = 24 + (i / (EQ_BANDS.length - 1)) * (width - 48);
            const g = enabled ? bands[i] ?? 0 : 0;
            const y = height / 2 - (g / 12) * (height / 2 - 14);
            return (
              <circle
                key={band.frequency}
                cx={x}
                cy={y}
                r="4"
                fill="#0E0E13"
                stroke={enabled && activeStatus !== 'bypassed-source' ? '#8B5CF6' : '#6E6E85'}
                strokeWidth="2"
              />
            );
          })}
        </svg>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Equalizer presets">
        {PRESET_LIST.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPreset(item.id)}
              title={EQ_PRESETS[item.id].name}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] ring-1 ring-[#8B5CF6]/60'
                  : 'bg-[#191924] text-[#9A9AB0] hover:bg-[#232333] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
        {preset === 'custom' && (
          <span className="inline-flex items-center px-2 py-1 text-xs text-[#22D3EE]">
            Custom
          </span>
        )}
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
        {EQ_BANDS.map((band, i) => {
          const value = bands[i] ?? 0;
          return (
            <div
              key={band.frequency}
              className="flex flex-col gap-2 rounded-xl border border-[#232333] bg-[#16161F] p-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#C7C7D6]">{band.label}</span>
                <span className="font-mono text-[#22D3EE] tabular-nums">
                  {value > 0 ? `+${value}` : value} dB
                </span>
              </div>
              <input
                type="range"
                aria-label={`${band.label} gain`}
                min={-12}
                max={12}
                step={0.5}
                value={value}
                onChange={(e) => onChangeBand(i, Number(e.target.value))}
                className="nexora-range w-full"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
