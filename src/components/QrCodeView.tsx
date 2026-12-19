import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, Copy, Check } from 'lucide-react';

interface QrCodeViewProps {
  payload: string;
  label: string;
  sublabel?: string;
  upiId?: string;
  size?: number;
  showActions?: boolean;
  onNotify?: (msg: string) => void;
}

export function QrCodeView({
  payload,
  label,
  sublabel,
  upiId,
  size = 216,
  showActions = true,
  onNotify,
}: QrCodeViewProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload || 'upi://pay?pa=demo@paypulse', {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#071B42',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [payload, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
    link.click();
    onNotify?.('QR code image downloaded.');
  };

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      onNotify?.(`Copied ${upiId}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('Could not copy automatically — select the UPI ID manually.');
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-5 shadow-sm">
        <div className="mb-3 text-center">
          <div className="font-display text-sm font-bold text-[#071B42]">PayPulse AI</div>
          <div className="mt-0.5 text-xs font-medium text-slate-500">{label}</div>
        </div>
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`PayPulse QR code for ${label}`}
            width={size}
            height={size}
            className="mx-auto block rounded-lg"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500"
          >
            Generating QR…
          </div>
        )}
        {sublabel && <div className="mt-3 text-center font-mono text-[11px] text-slate-500">{sublabel}</div>}
        {upiId && (
          <div className="mt-1 text-center font-mono text-xs font-medium text-[#1769FF]">{upiId}</div>
        )}
      </div>

      {showActions && (
        <div className="no-print mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download QR
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          {upiId && (
            <button
              type="button"
              onClick={handleCopyUpi}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1769FF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0E56DB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy UPI ID'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
