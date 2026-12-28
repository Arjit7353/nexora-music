import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Laptop,
  LogIn,
  LogOut,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  DeviceInfo,
  EqualizerPresetId,
  UserSettings,
} from '../../types/music';
import { EqualizerPanel } from '../EqualizerPanel';
import { PWAInstallButton } from '../PWAInstallButton';

interface SettingsViewProps {
  user: User | null;
  authBusy: boolean;
  authError: string | null;
  settings: UserSettings;
  devices: DeviceInfo[];
  currentDeviceId: string;
  activeEqStatus: 'active' | 'bypassed-source' | 'off';
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onToggleEq: (enabled: boolean) => void;
  onSelectEqPreset: (preset: EqualizerPresetId) => void;
  onChangeEqBand: (index: number, gain: number) => void;
  onRemoveDevice: (deviceId: string) => void;
  onClearLocalData: () => void;
  onDeleteAccountData: () => void;
}

export function SettingsView({
  user,
  authBusy,
  authError,
  settings,
  devices,
  currentDeviceId,
  activeEqStatus,
  theme = 'dark',
  onToggleTheme,
  onSignIn,
  onSignOut,
  onUpdateSettings,
  onToggleEq,
  onSelectEqPreset,
  onChangeEqBand,
  onRemoveDevice,
  onClearLocalData,
  onDeleteAccountData,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAcct, setConfirmDeleteAcct] = useState(false);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Settings &amp; Account</h1>
        <p className="mt-1 text-sm text-[#9A9AB0]">
          Manage Firebase cloud sync, appearance theme, audio equalizer preferences, privacy controls, and connected devices.
        </p>
      </div>

      {onToggleTheme && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#232333] bg-[#15151C] p-6">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F7]">Appearance Theme</h2>
            <p className="mt-0.5 text-xs text-[#9A9AB0]">
              Switch between AMOLED Dark Studio and Crisp Light Studio across every page.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[#2B2B40] bg-[#101017] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => theme === 'light' && onToggleTheme()}
              className={`rounded-lg px-4 py-1.5 transition-colors ${
                theme === 'dark' ? 'bg-[#8B5CF6] text-white' : 'text-[#9A9AB0] hover:text-white'
              }`}
            >
              Dark Mode
            </button>
            <button
              type="button"
              onClick={() => theme === 'dark' && onToggleTheme()}
              className={`rounded-lg px-4 py-1.5 transition-colors ${
                theme === 'light' ? 'bg-[#8B5CF6] text-white' : 'text-[#9A9AB0] hover:text-white'
              }`}
            >
              Light Mode
            </button>
          </div>
        </section>
      )}

      {/* Account & Sync */}
      <section className="rounded-2xl border border-[#232333] bg-[#15151C] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Profile'}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#24203B] text-base font-semibold text-[#DDD6FE]">
                {(user?.displayName || 'N').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F7]">
                {user ? user.displayName || 'Nexora Listener' : 'Not signed in'}
              </h2>
              <p className="text-xs text-[#9A9AB0]">
                {user
                  ? `${user.email ?? 'Google Account'} · Cross-device Firestore sync enabled`
                  : 'Sign in with Google to sync playlists, favorites, history, and EQ settings across web and Android.'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-[#2D2D40] bg-[#1C1C27] px-4 py-2 text-xs font-medium text-[#F4F4F7] hover:bg-[#252536] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4" />
              {authBusy ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
        </div>
        {authError && <p className="mt-3 text-xs text-red-300">{authError}</p>}
      </section>

      {/* Install App */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#232333] bg-[#15151C] p-6">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F7]">Install NEXORA MUSIC</h2>
          <p className="mt-1 text-xs text-[#9A9AB0]">
            Install as a standalone PWA on Windows, macOS, Linux, Android, or iOS. Native Android Kotlin (Media3) source and Tauri Windows guide are included in the repository.
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton compact />
        </div>
      </section>

      {/* Audio & Equalizer */}
      <section className="rounded-2xl border border-[#232333] bg-[#15151C] p-6">
        <div className="mb-6 grid grid-cols-1 gap-4 border-b border-[#242434] pb-6 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-[#C7C7D6]">Preferred streaming quality</span>
            <select
              value={settings.audioQuality}
              onChange={(e) =>
                onUpdateSettings({
                  audioQuality: e.target.value as UserSettings['audioQuality'],
                })
              }
              className="w-full rounded-lg border border-[#2C2C3F] bg-[#0F0F16] px-3 py-2 text-sm text-[#F4F4F7]"
            >
              <option value="auto">Auto (adaptive)</option>
              <option value="high">High (when source permits)</option>
              <option value="standard">Standard (data saver)</option>
            </select>
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#242434] bg-[#12121A] px-4 py-3 text-xs">
            <span>
              <span className="block font-medium text-[#F4F4F7]">Resume last track</span>
              <span className="text-[#9A9AB0]">Restore playback position on startup</span>
            </span>
            <input
              type="checkbox"
              checked={settings.resumeOnStartup}
              onChange={(e) => onUpdateSettings({ resumeOnStartup: e.target.checked })}
              className="h-4 w-4 accent-[#8B5CF6]"
            />
          </label>
        </div>

        <EqualizerPanel
          enabled={settings.equalizerEnabled}
          preset={settings.equalizerPreset}
          bands={settings.equalizerBands}
          activeStatus={activeEqStatus}
          onToggleEnabled={onToggleEq}
          onSelectPreset={onSelectEqPreset}
          onChangeBand={onChangeEqBand}
        />
      </section>

      {/* Connected Devices */}
      {user && (
        <section className="rounded-2xl border border-[#232333] bg-[#15151C] p-6">
          <h2 className="text-base font-semibold text-[#F4F4F7]">Connected devices</h2>
          <p className="mt-0.5 text-xs text-[#9A9AB0]">
            Manage browsers and mobile devices linked to your Nexora account.
          </p>
          <div className="mt-4 divide-y divide-[#222232]">
            {devices.length === 0 ? (
              <p className="py-3 text-xs text-[#7E7E96]">No synced devices registered yet.</p>
            ) : (
              devices.map((dev) => (
                <div key={dev.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    {dev.platform === 'android' ? (
                      <Smartphone className="h-4 w-4 text-[#22D3EE]" />
                    ) : (
                      <Laptop className="h-4 w-4 text-[#8B5CF6]" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-[#F4F4F7]">
                        {dev.name}
                        {dev.id === currentDeviceId && (
                          <span className="ml-2 text-xs font-normal text-[#22D3EE]">This device</span>
                        )}
                      </div>
                      <div className="text-xs text-[#7E7E96] capitalize">{dev.platform}</div>
                    </div>
                  </div>
                  {dev.id !== currentDeviceId && (
                    <button
                      type="button"
                      onClick={() => onRemoveDevice(dev.id)}
                      className="text-xs text-red-300 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Privacy & Data Management */}
      <section className="space-y-4 rounded-2xl border border-[#232333] bg-[#15151C] p-6">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#22D3EE]" />
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F7]">Privacy & Security</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#9A9AB0]">
              NEXORA MUSIC contains zero advertisements, zero hidden trackers, and no DRM bypass features. Provider API keys remain strictly on the server. Local audio files stay inside your browser IndexedDB and are never uploaded to cloud servers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#242434] pt-4">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#303044] bg-[#1B1B26] px-4 py-2 text-xs font-medium text-[#E4E4EC] hover:bg-[#252536]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear local library
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearLocalData();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                Confirm clear local data
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-[#303044] px-3 py-2 text-xs text-[#9A9AB0]"
              >
                Cancel
              </button>
            </div>
          )}

          {user &&
            (!confirmDeleteAcct ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteAcct(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-950/25 px-4 py-2 text-xs font-medium text-red-200 hover:bg-red-950/45"
              >
                Delete cloud account data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAccountData();
                    setConfirmDeleteAcct(false);
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
                >
                  Confirm account deletion
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAcct(false)}
                  className="rounded-lg border border-[#303044] px-3 py-2 text-xs text-[#9A9AB0]"
                >
                  Cancel
                </button>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
