import {
  DatabaseIcon,
  KeyIcon,
  ShieldCheckIcon,
  SignInIcon,
  UserIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { LogoTraceLoader } from "@/components/LogoTraceLoader";
import { TactileButton } from "@/components/TactileButton";
import { rentdeskApi } from "@/services/rentdeskApi";
import type { AuthUser, TriggerNotice } from "@/types/rentdesk";

interface LoginScreenProps {
  onSuccess: (user: AuthUser, notices: TriggerNotice[]) => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(userInput: string, passInput: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await rentdeskApi.login(userInput, passInput);
      onSuccess(res.data.user, res.notices);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sunucuya bağlanılamadı. Backend'in çalıştığından emin olun.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitCredentials(username, password);
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#f3f2ee] px-4 py-10 text-[#181816]">
      <div className="w-full max-w-md space-y-5">
        {/* Marka Başlığı */}
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-[16px] border border-[#d4d1c8] bg-white shadow-[inset_0_1px_0_#fff,0_2px_6px_rgb(24_24_22/7%)]">
            <LogoTraceLoader
              ariaLabel="RentDesk"
              isComplete
              loading={false}
              size={34}
              strokeWidth={2.6}
            />
          </div>
          <h1 className="mt-4 font-semibold text-xl tracking-[-0.03em]">RentDesk Konsol</h1>
          <p className="mt-1 font-mono text-[11px] text-[#68665f] uppercase tracking-[0.14em]">
            Veritabanı Lab 2627 · PostgreSQL Oturumu
          </p>
        </div>

        {/* Giriş Paneli */}
        <form
          className="hardware-panel space-y-4 rounded-[20px] p-6"
          onSubmit={handleSubmit}
        >
          <div className="flex items-center justify-between border-[#e7e4dc] border-b pb-3">
            <div>
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #13 · Rol Bazlı Giriş
              </span>
              <h2 className="font-semibold text-base tracking-[-0.02em]">
                Kullanıcı Doğrulama
              </h2>
            </div>
            <DatabaseIcon className="text-[#68665f]" size={18} />
          </div>

          {error ? (
            <div
              className="flex items-start gap-2 rounded-[11px] border border-[#e2b4b0] bg-[#fcf2f1] px-3.5 py-2.5 font-mono text-xs text-[#8f211b]"
              role="alert"
            >
              <WarningCircleIcon className="mt-0.5 shrink-0" size={15} weight="fill" />
              <span>{error}</span>
            </div>
          ) : null}

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] text-[#68665f] uppercase tracking-[0.12em]">
              Kullanıcı Adı
            </span>
            <input
              autoComplete="username"
              className="h-11 w-full rounded-[11px] border border-[#d4d1c8] bg-[#faf9f6] px-3.5 font-mono text-sm outline-none focus:border-[#181816]"
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin veya user"
              required
              type="text"
              value={username}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] text-[#68665f] uppercase tracking-[0.12em]">
              Şifre
            </span>
            <input
              autoComplete="current-password"
              className="h-11 w-full rounded-[11px] border border-[#d4d1c8] bg-[#faf9f6] px-3.5 font-mono text-sm outline-none focus:border-[#181816]"
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              type="password"
              value={password}
            />
          </label>

          <TactileButton
            className="w-full justify-center"
            disabled={loading}
            size="md"
            type="submit"
            variant="dark"
          >
            <SignInIcon size={15} weight="bold" />
            {loading ? "Doğrulanıyor..." : "Sisteme Giriş Yap"}
          </TactileButton>

          {/* Sunum için Hızlı Demo Girişi */}
          <div className="border-[#e7e4dc] border-t pt-4">
            <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.12em]">
              <KeyIcon size={12} weight="bold" />
              Sunum İçin Hızlı Demo Girişi
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                className="flex cursor-pointer items-center justify-between rounded-[11px] border border-[#d4d1c8] bg-[#faf9f6] px-3 py-2.5 text-left transition-colors hover:border-[#eb4f17] hover:bg-white disabled:opacity-50"
                disabled={loading}
                onClick={() => {
                  setUsername("admin");
                  setPassword("admin123");
                  submitCredentials("admin", "admin123");
                }}
                type="button"
              >
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-xs">
                    <ShieldCheckIcon className="text-[#eb4f17]" size={14} weight="bold" />
                    Yönetici (admin)
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#68665f]">
                    admin / admin123
                  </p>
                </div>
              </button>

              <button
                className="flex cursor-pointer items-center justify-between rounded-[11px] border border-[#d4d1c8] bg-[#faf9f6] px-3 py-2.5 text-left transition-colors hover:border-[#181816] hover:bg-white disabled:opacity-50"
                disabled={loading}
                onClick={() => {
                  setUsername("user");
                  setPassword("user123");
                  submitCredentials("user", "user123");
                }}
                type="button"
              >
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-xs">
                    <UserIcon className="text-[#4d4b45]" size={14} weight="bold" />
                    Kullanıcı (user)
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#68665f]">
                    user / user123
                  </p>
                </div>
              </button>
            </div>
          </div>
        </form>

        <p className="text-center font-mono text-[10px] text-[#68665f]">
          Yönetici: Tam CRUD + Trigger + SQL Lab · Kullanıcı: Görüntüleme + Arama + SQL Lab
        </p>
      </div>
    </div>
  );
}
