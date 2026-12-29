/**
 * Shared button style primitives for NEXORA MUSIC.
 * Uses explicit dark-mode hex tokens so Light Mode (`html.theme-light`)
 * attribute selectors in src/index.css continue to match automatically.
 */
export const BTN = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap shrink-0',
  secondary:
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#272739] bg-[#161621] px-3 py-1.5 text-xs font-medium text-[#F4F4F7] transition-colors hover:border-[#22D3EE]/50 hover:text-[#22D3EE] whitespace-nowrap shrink-0',
  ghost:
    'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-[#191924] hover:text-[#F4F4F7] whitespace-nowrap shrink-0',
  icon:
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#272739] bg-[#161621] text-[#94A3B8] transition-colors hover:border-[#3A3A54] hover:text-[#F4F4F7]',
  chip:
    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0',
} as const;
