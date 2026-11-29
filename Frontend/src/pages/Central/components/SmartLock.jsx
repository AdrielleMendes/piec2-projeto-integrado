import { useEffect, useState } from 'react';
import { Delete, Fingerprint, LoaderCircle, LockKeyhole } from 'lucide-react';
import { verifyAccessPin } from '../../../services/api';

export default function SmartLock({ adminToken, onVerified }) {
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const addDigit = (digit) => {
    if (verifying) return;
    setPin((current) => current.length < 8 ? `${current}${digit}` : current);
    setError('');
  };

  const removeDigit = () => {
    if (verifying) return;
    setPin((current) => current.slice(0, -1));
    setError('');
  };

  const clearPin = () => {
    if (verifying) return;
    setPin('');
    setError('');
  };

  const validatePin = async () => {
    if (pin.length < 4 || verifying) return;
    setVerifying(true);
    setError('');
    try {
      const response = await verifyAccessPin(pin, adminToken);
      if (!response.verified) {
        setPin('');
        setError(response.message);
        return;
      }
      setPin('');
      onVerified(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        addDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        removeDigit();
      } else if (event.key === 'Escape') {
        clearPin();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-[var(--nx-panel)] p-5 sm:p-6" aria-labelledby="smart-lock-title">
      <div className="text-center">
        <h3 id="smart-lock-title" className="text-base font-bold text-white">Fechadura da entrada</h3>
        <p className="mt-1 text-sm text-slate-400">Digite o PIN e toque no leitor para continuar.</p>
      </div>

      <div className="relative mx-auto mt-6 w-full max-w-[290px] rounded-[2.4rem] border border-slate-600/70 bg-gradient-to-b from-zinc-800 via-black to-zinc-950 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)]">
        <div className="absolute inset-x-12 top-0 h-px bg-blue-400/80 shadow-[0_0_18px_3px_rgba(59,130,246,0.65)]" aria-hidden="true" />
        <div className="rounded-[1.8rem] border border-white/[0.06] bg-black/70 px-4 pb-5 pt-4">
          <div className="flex items-center justify-center gap-2 text-blue-300">
            <LockKeyhole className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em]">NexGuard</span>
          </div>

          <div className="mx-auto mt-4 flex h-8 items-center justify-center gap-2" role="status" aria-label={`${pin.length} dígitos informados`}>
            {Array.from({ length: Math.max(4, pin.length) }).map((_, index) => (
              <span key={index} className={`h-2.5 w-2.5 rounded-full border transition ${index < pin.length ? 'border-blue-300 bg-blue-400 shadow-[0_0_9px_rgba(96,165,250,0.8)]' : 'border-slate-600 bg-slate-900'}`} />
            ))}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Teclado da fechadura">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
              <button key={digit} type="button" onClick={() => addDigit(String(digit))} disabled={verifying} className="min-h-11 rounded-lg border border-white/[0.07] bg-zinc-900/80 text-lg font-medium text-slate-100 shadow-inner transition hover:border-blue-400/40 hover:bg-zinc-800 active:bg-blue-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">{digit}</button>
            ))}
            <button type="button" onClick={clearPin} disabled={verifying} className="min-h-11 rounded-lg text-[10px] font-semibold uppercase tracking-wide text-slate-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Limpar</button>
            <button type="button" onClick={() => addDigit('0')} disabled={verifying} className="min-h-11 rounded-lg border border-white/[0.07] bg-zinc-900/80 text-lg font-medium text-slate-100 transition hover:border-blue-400/40 hover:bg-zinc-800 active:bg-blue-950 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">0</button>
            <button type="button" onClick={removeDigit} disabled={verifying} className="flex min-h-11 items-center justify-center rounded-lg text-slate-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer" aria-label="Apagar último dígito"><Delete className="h-4 w-4" /></button>
          </div>

          <div className="relative mt-5 flex h-28 items-center justify-center" aria-hidden="true">
            <div className="absolute left-1/2 top-8 h-5 w-40 -translate-x-1/2 rounded-full border border-slate-600 bg-gradient-to-b from-zinc-600 to-zinc-900 shadow-[0_8px_15px_rgba(0,0,0,0.7)]" />
            <div className="absolute left-[calc(50%+54px)] top-8 h-16 w-5 rounded-b-full bg-gradient-to-b from-zinc-800 to-black" />
          </div>

          <button type="button" onClick={validatePin} disabled={pin.length < 4 || verifying} aria-label="Confirmar PIN no leitor biométrico" className="group relative mx-auto -mt-12 flex h-20 w-20 items-center justify-center rounded-full border border-blue-400/50 bg-zinc-950 text-blue-300 shadow-[0_0_25px_rgba(37,99,235,0.25),inset_0_0_18px_rgba(37,99,235,0.15)] transition hover:border-blue-300 hover:bg-blue-950/50 hover:shadow-[0_0_32px_rgba(59,130,246,0.45)] disabled:cursor-not-allowed disabled:border-slate-700 disabled:text-slate-600 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 cursor-pointer">
            {verifying ? <LoaderCircle className="h-9 w-9 animate-spin" /> : <Fingerprint className="h-10 w-10" strokeWidth={1.4} />}
            <span className="absolute -bottom-7 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500 group-hover:text-blue-300">{verifying ? 'Validando PIN' : 'Toque no leitor'}</span>
          </button>
        </div>
      </div>

      <div className="mt-8 min-h-6 text-center" aria-live="polite">
        {error && <p className="text-sm font-medium text-red-300" role="alert">{error}</p>}
      </div>
      <p className="text-center text-xs leading-relaxed text-slate-500">O PIN é verificado somente ao tocar no leitor. A câmera será solicitada depois da confirmação.</p>
    </section>
  );
}
