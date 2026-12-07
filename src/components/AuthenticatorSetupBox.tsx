import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ShieldCheck } from 'lucide-react';

interface AuthenticatorSetupBoxProps {
  gmail: string;
  otpauthUri: string;
  secretGrouped: string;
  code: string;
  onCodeChange: (value: string) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmLabel?: string;
  submitting?: boolean;
}

export function AuthenticatorSetupBox({
  gmail,
  otpauthUri,
  secretGrouped,
  code,
  onCodeChange,
  onConfirm,
  onCancel,
  confirmLabel = 'Verify & Activate Authenticator',
  submitting = false,
}: AuthenticatorSetupBoxProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(otpauthUri, {
      width: 176,
      margin: 1,
      color: { dark: '#07080D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [otpauthUri]);

  const handleCopySecret = async () => {
    try {
      await navigator.clipboard.writeText(secretGrouped.replace(/\s+/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-3.5">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <p className="font-semibold text-white">Scan with Google Authenticator or Authy</p>
          <p className="text-slate-400 mt-0.5">
            Account: <span className="text-sky-300">{gmail}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="w-36 h-36 rounded-xl bg-white p-2 flex items-center justify-center shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Authenticator QR code for ${gmail}`}
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-[11px] text-slate-600 text-center">Loading QR...</span>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <p className="text-[11px] text-slate-400">
            Can&apos;t scan the QR code? Enter this setup key manually in your authenticator app:
          </p>
          <div className="flex items-center gap-2 rounded-lg bg-[#0D101B] border border-white/10 px-2.5 py-2">
            <code
              data-testid="authenticator-manual-key"
              className="text-[11px] font-mono-tabular text-sky-300 break-all flex-1"
            >
              {secretGrouped}
            </code>
            <button
              type="button"
              onClick={handleCopySecret}
              aria-label="Copy authenticator setup key"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="totp-setup-code" className="block text-xs font-medium text-slate-300 mb-1">
          Enter 6-digit code from your authenticator app
        </label>
        <input
          id="totp-setup-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => onCodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D101B] border border-white/15 text-center text-base tracking-[0.35em] font-mono-tabular text-white placeholder:text-slate-600 focus:outline-none focus:border-violet-500"
        />
      </div>

      {(onConfirm || onCancel) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {onConfirm && (
            <button
              type="button"
              disabled={submitting || code.trim().length !== 6}
              onClick={onConfirm}
              className="flex-1 py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white disabled:opacity-50"
            >
              {submitting ? 'Verifying...' : confirmLabel}
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              disabled={submitting}
              onClick={onCancel}
              className="py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300"
            >
              Back
            </button>
          )}
        </div>
      )}
    </div>
  );
}
