import { useState } from 'react';
import { ArrowLeft, CheckCircle2, LoaderCircle, ScanFace, ShieldX } from 'lucide-react';
import { recognizeAccess } from '../../../services/api';
import FaceCapture from './FaceCapture';

export default function FaceVerification({ adminToken, challenge, onReset, onResult }) {
  const [capturedImage, setCapturedImage] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const analyze = async () => {
    if (!capturedImage) {
      setError('Capture seu rosto antes de iniciar a verificação.');
      return;
    }
    setProcessing(true);
    setError('');
    try {
      const response = await recognizeAccess({
        image_base64: capturedImage,
        challenge_token: challenge.challenge_token,
      }, adminToken);
      setResult(response);
      onResult?.(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessing(false);
    }
  };

  if (result) {
    const authorized = result.authorized === true;
    return (
      <section className="py-4 text-center" aria-live="polite" aria-labelledby="face-result-title">
        <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${authorized ? 'bg-emerald-400/10 text-emerald-300' : 'bg-red-400/10 text-red-300'}`}>
          {authorized ? <CheckCircle2 className="h-11 w-11" /> : <ShieldX className="h-11 w-11" />}
        </span>
        <p className={`mt-5 text-xs font-semibold uppercase tracking-[0.16em] ${authorized ? 'text-emerald-300' : 'text-red-300'}`}>
          {authorized ? 'Acesso autorizado' : 'Acesso não autorizado'}
        </p>
        <h3 id="face-result-title" className="mt-2 text-2xl font-bold text-white">
          {authorized ? `Identidade confirmada${result.person?.name ? `, ${result.person.name.split(' ')[0]}` : ''}` : 'A porta permanece trancada'}
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-300">{result.message}</p>
        <div className={`mx-auto mt-5 max-w-md rounded-xl border p-4 text-sm ${result.door_opened ? 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200' : 'border-slate-700 bg-slate-950/50 text-slate-400'}`}>
          {result.door_opened
            ? 'O controlador confirmou o acionamento da fechadura física.'
            : 'Nenhuma fechadura física foi acionada. A autorização de identidade não significa abertura física.'}
        </div>
        <button type="button" onClick={onReset} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
          Concluir
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="face-verification-title">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><ScanFace className="h-5 w-5" /></span>
        <div>
          <h3 id="face-verification-title" className="text-base font-bold text-white">Reconhecimento facial</h3>
          <p className="mt-1 text-sm text-emerald-300">PIN confirmado. Continue com uma captura real.</p>
        </div>
      </div>
      <div className="relative mt-5">
        <FaceCapture image={capturedImage} onChange={(image) => { setCapturedImage(image); setError(''); }} disabled={processing} label="Foto de verificação" />
        {processing && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/70" role="status">
            <p className="flex items-center gap-2 text-sm font-semibold text-blue-200"><LoaderCircle className="h-5 w-5 animate-spin" /> Comparando o rosto com o cadastro vinculado ao PIN…</p>
          </div>
        )}
      </div>
      {error && <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.06] p-3 text-sm text-red-300" role="alert">{error}</p>}
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={onReset} disabled={processing} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
          <ArrowLeft className="h-4 w-4" /> Cancelar e voltar ao PIN
        </button>
        <button type="button" onClick={analyze} disabled={processing || !capturedImage} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
          {processing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ScanFace className="h-4 w-4" />}
          {processing ? 'Analisando rosto…' : 'Verificar identidade'}
        </button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">A imagem é enviada à API para processamento em memória. Cada desafio permite uma única tentativa facial.</p>
    </section>
  );
}
