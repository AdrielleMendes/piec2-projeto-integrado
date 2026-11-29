import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Delete,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  ShieldX,
  UnlockKeyhole,
  Video,
  VideoOff,
  X,
} from 'lucide-react';

const DEMO_PIN = '123456';
const PIN_LENGTH = 6;
const MAX_ATTEMPTS = 3;

const STEP_INDEX = {
  pin: 0,
  camera: 1,
  review: 1,
  processing: 1,
  success: 2,
  denied: 2,
};

function StepIndicator({ step }) {
  const currentStep = STEP_INDEX[step];
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Etapas do desbloqueio">
      {['Código', 'Reconhecimento', 'Liberação'].map((label, index) => (
        <div key={label} aria-current={currentStep === index ? 'step' : undefined}>
          <div className={`h-1 rounded-full transition-colors duration-200 ${index <= currentStep ? 'bg-blue-500' : 'bg-slate-700'}`} />
          <p className={`mt-2 text-center text-xs font-medium ${index <= currentStep ? 'text-slate-200' : 'text-slate-500'}`}>{label}</p>
        </div>
      ))}
    </div>
  );
}

function CameraFrame({ cameraStatus, cameraMode, videoRef, capturedImage = null, processing = false }) {
  return (
    <div className="relative flex aspect-video max-h-64 w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
      {capturedImage ? (
        <img src={capturedImage} alt="Captura facial temporária feita neste navegador" className="h-full w-full object-cover" />
      ) : cameraMode === 'simulated' && cameraStatus === 'ready' ? (
        <div className="flex h-full w-full items-center justify-center bg-slate-900 text-blue-300">
          <div className="relative flex h-40 w-32 items-center justify-center rounded-[3rem] border-2 border-dashed border-blue-400/60">
            <ScanFace className="h-20 w-20" strokeWidth={1.25} />
            <span className="absolute left-2 right-2 top-1/2 h-px bg-blue-400/70" />
          </div>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label="Pré-visualização da câmera"
            className={`h-full w-full object-cover ${cameraStatus === 'ready' ? 'block' : 'hidden'}`}
          />
          {cameraStatus !== 'ready' && (
            <div className="flex flex-col items-center px-6 text-center text-slate-400">
              {cameraStatus === 'error' ? <VideoOff className="h-10 w-10 text-red-300" /> : <Video className="h-10 w-10 text-slate-500" />}
              <p className="mt-3 text-sm">{cameraStatus === 'requesting' ? 'Solicitando acesso à câmera…' : cameraStatus === 'error' ? 'Não foi possível acessar a câmera.' : 'A câmera está desativada.'}</p>
            </div>
          )}
        </>
      )}
      {processing && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
          <LoaderCircle className="h-10 w-10 animate-spin text-blue-300" aria-label="Analisando rosto" />
        </div>
      )}
      {(cameraStatus === 'ready' || capturedImage) && !processing && (
        <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-3 py-1 text-xs font-semibold text-slate-200">
          {cameraMode === 'simulated' ? 'CÂMERA SIMULADA' : capturedImage ? 'CAPTURA LOCAL' : 'AO VIVO'}
        </span>
      )}
    </div>
  );
}

export default function UnlockDialog({ onClose, onUnlock, onDenied, residentName = 'Morador' }) {
  const [step, setStep] = useState('pin');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [cameraMode, setCameraMode] = useState('real');
  const [cameraError, setCameraError] = useState('');
  const [capturedImage, setCapturedImage] = useState(null);
  const [outcome, setOutcome] = useState('approved');
  const [denialReason, setDenialReason] = useState('face');

  const streamRef = useRef(null);
  const videoRef = useRef(null);
  const processingTimeoutRef = useRef(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const handleClose = useCallback(() => {
    window.clearTimeout(processingTimeoutRef.current);
    stopCamera();
    onClose();
  }, [onClose, stopCamera]);

  const handleDigit = useCallback((digit) => {
    setPin((current) => current.length < PIN_LENGTH ? `${current}${digit}` : current);
    setPinError('');
  }, []);

  const validatePin = useCallback(() => {
    if (pin.length !== PIN_LENGTH) return;
    if (pin === DEMO_PIN) {
      setPinError('');
      setStep('camera');
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setPin('');
    if (nextAttempts >= MAX_ATTEMPTS) {
      setDenialReason('pin');
      setStep('denied');
      onDenied?.('pin');
      return;
    }
    const remainingAttempts = MAX_ATTEMPTS - nextAttempts;
    setPinError(`Código incorreto. ${remainingAttempts === 1 ? 'Resta 1 tentativa.' : `Restam ${remainingAttempts} tentativas.`}`);
  }, [attempts, onDenied, pin]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.clearTimeout(processingTimeoutRef.current);
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
        return;
      }
      if (step !== 'pin' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        setPin((current) => current.slice(0, -1));
        setPinError('');
      } else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') {
        event.preventDefault();
        validatePin();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, handleDigit, step, validatePin]);

  const activateCamera = async () => {
    setCameraError('');
    setCameraMode('real');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Este navegador não oferece acesso à câmera. Você ainda pode testar o fluxo no modo simulado.');
      return;
    }

    setCameraStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraStatus('ready');
    } catch {
      setCameraStatus('error');
      setCameraError('Permissão negada ou câmera indisponível. Autorize o acesso no navegador ou use o modo simulado.');
    }
  };

  const activateSimulatedCamera = () => {
    stopCamera();
    setCameraMode('simulated');
    setCameraStatus('ready');
    setCameraError('');
  };

  const captureFace = () => {
    if (cameraMode === 'simulated') {
      setCapturedImage(null);
      setStep('review');
      return;
    }

    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('A câmera ainda está sendo inicializada. Aguarde um instante e tente novamente.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.82));
    stopCamera();
    setStep('review');
  };

  const analyzeFace = () => {
    setStep('processing');
    processingTimeoutRef.current = window.setTimeout(() => {
      if (outcome === 'approved') {
        setStep('success');
        onUnlock();
      } else {
        setDenialReason('face');
        setStep('denied');
        onDenied?.('face');
      }
    }, 1400);
  };

  const retryCamera = () => {
    stopCamera();
    setCapturedImage(null);
    setCameraStatus('idle');
    setCameraMode('real');
    setCameraError('');
    setOutcome('approved');
    setStep('camera');
  };

  const resetFlow = () => {
    stopCamera();
    setPin('');
    setPinError('');
    setAttempts(0);
    setCapturedImage(null);
    setCameraStatus('idle');
    setCameraMode('real');
    setCameraError('');
    setOutcome('approved');
    setStep('pin');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="unlock-dialog-title" aria-describedby="unlock-dialog-description">
      <button type="button" className="absolute inset-0 cursor-default bg-slate-950/85 backdrop-blur-sm" onClick={handleClose} aria-label="Cancelar desbloqueio" />
      <div className="relative flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[var(--nx-panel)] shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-white/[0.07] p-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><LockKeyhole className="h-5 w-5" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="unlock-dialog-title" className="text-lg font-bold text-white">Desbloqueio seguro</h2>
                <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200">Simulação</span>
              </div>
              <p id="unlock-dialog-description" className="mt-1 truncate text-xs text-slate-400">Fechadura Inteligente NX-Lock</p>
            </div>
          </div>
          <button type="button" autoFocus onClick={handleClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer" aria-label="Fechar desbloqueio">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="border-b border-white/[0.07] px-5 py-4 sm:px-6"><StepIndicator step={step} /></div>

        <div className="overflow-y-auto p-5 sm:p-6">
          {step === 'pin' && (
            <section aria-labelledby="pin-step-title">
              <div className="text-center">
                <KeyRound className="mx-auto h-8 w-8 text-blue-300" />
                <h3 id="pin-step-title" className="mt-3 text-xl font-bold text-white">Confirme seu código de acesso</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-400">Depois do PIN, a câmera será solicitada para a etapa de reconhecimento facial.</p>
              </div>

              <div className="mt-5 flex items-center justify-center gap-2.5" role="status" aria-label={`${pin.length} de ${PIN_LENGTH} dígitos informados`}>
                {Array.from({ length: PIN_LENGTH }).map((_, index) => (
                  <span key={index} className={`h-3 w-3 rounded-full border transition-colors duration-150 ${index < pin.length ? 'border-blue-400 bg-blue-400' : 'border-slate-600 bg-slate-800'}`} />
                ))}
              </div>

              <div className="mt-5 flex flex-col items-center justify-between gap-2 rounded-xl border border-blue-400/20 bg-blue-400/[0.06] px-4 py-3 text-xs sm:flex-row">
                <p className="text-slate-300">PIN da demonstração: <strong className="tracking-widest text-blue-200">{DEMO_PIN}</strong></p>
                <button type="button" onClick={() => { setPin(DEMO_PIN); setPinError(''); }} className="min-h-8 font-semibold text-blue-300 underline decoration-blue-400/40 underline-offset-4 transition hover:text-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Preencher</button>
              </div>

              <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2.5" aria-label="Teclado numérico">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                  <button key={digit} type="button" onClick={() => handleDigit(String(digit))} className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 text-lg font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800 active:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">{digit}</button>
                ))}
                <button type="button" onClick={() => { setPin(''); setPinError(''); }} className="min-h-12 rounded-xl text-xs font-semibold text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Limpar</button>
                <button type="button" onClick={() => handleDigit('0')} className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 text-lg font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800 active:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">0</button>
                <button type="button" onClick={() => { setPin((current) => current.slice(0, -1)); setPinError(''); }} className="flex min-h-12 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer" aria-label="Apagar último dígito"><Delete className="h-5 w-5" /></button>
              </div>

              <div className="min-h-6 pt-3 text-center" aria-live="polite">
                {pinError && <p className="text-sm font-medium text-red-300">{pinError}</p>}
              </div>
              <button type="button" disabled={pin.length !== PIN_LENGTH} onClick={validatePin} className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
                Validar código <Check className="h-4 w-4" />
              </button>
            </section>
          )}

          {step === 'camera' && (
            <section aria-labelledby="camera-step-title">
              <h3 id="camera-step-title" className="text-xl font-bold text-white">Valide sua identidade</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">Ative a câmera somente quando estiver pronto. A captura ficará temporariamente neste navegador e não será enviada à API nesta simulação.</p>
              <div className="mt-5"><CameraFrame cameraStatus={cameraStatus} cameraMode={cameraMode} videoRef={videoRef} /></div>
              {cameraError && <p className="mt-3 text-sm leading-relaxed text-red-300" role="alert">{cameraError}</p>}
              {cameraMode === 'simulated' && cameraStatus === 'ready' && <p className="mt-3 text-xs text-amber-200">Modo sem câmera: somente a experiência do fluxo está sendo demonstrada.</p>}
              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
                <button type="button" onClick={() => { stopCamera(); setStep('pin'); }} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><ArrowLeft className="h-4 w-4" /> Voltar</button>
                {cameraStatus === 'ready' ? (
                  <button type="button" onClick={captureFace} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><Camera className="h-4 w-4" /> Capturar rosto</button>
                ) : (
                  <button type="button" disabled={cameraStatus === 'requesting'} onClick={activateCamera} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><Video className="h-4 w-4" /> {cameraStatus === 'requesting' ? 'Solicitando…' : 'Ativar câmera'}</button>
                )}
              </div>
              {cameraStatus !== 'ready' && (
                <button type="button" onClick={activateSimulatedCamera} className="mt-3 min-h-11 w-full rounded-xl text-sm font-semibold text-blue-300 transition hover:bg-slate-800 hover:text-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Testar sem câmera</button>
              )}
            </section>
          )}

          {step === 'review' && (
            <section aria-labelledby="review-step-title">
              <h3 id="review-step-title" className="text-xl font-bold text-white">Confirme a captura</h3>
              <p className="mt-2 text-sm text-slate-400">Na integração real, esta imagem será processada em memória pela API e descartada após a extração das características faciais.</p>
              <div className="mt-5"><CameraFrame cameraStatus={cameraStatus} cameraMode={cameraMode} videoRef={videoRef} capturedImage={capturedImage} /></div>
              <fieldset className="mt-5 rounded-xl border border-white/[0.07] bg-slate-950/50 p-3">
                <legend className="px-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Resultado da simulação</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" aria-pressed={outcome === 'approved'} onClick={() => setOutcome('approved')} className={`min-h-11 rounded-lg border text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer ${outcome === 'approved' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200' : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}>Aprovar</button>
                  <button type="button" aria-pressed={outcome === 'denied'} onClick={() => setOutcome('denied')} className={`min-h-11 rounded-lg border text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer ${outcome === 'denied' ? 'border-red-400/30 bg-red-400/10 text-red-200' : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}>Recusar</button>
                </div>
              </fieldset>
              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
                <button type="button" onClick={retryCamera} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><RotateCcw className="h-4 w-4" /> Nova captura</button>
                <button type="button" onClick={analyzeFace} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><ScanFace className="h-4 w-4" /> Analisar rosto</button>
              </div>
            </section>
          )}

          {step === 'processing' && (
            <section className="text-center" aria-live="polite" aria-labelledby="processing-step-title">
              <h3 id="processing-step-title" className="text-xl font-bold text-white">Analisando identidade</h3>
              <p className="mt-2 text-sm text-slate-400">Simulando a validação do desafio temporário e a comparação facial…</p>
              <div className="mt-5"><CameraFrame cameraStatus={cameraStatus} cameraMode={cameraMode} videoRef={videoRef} capturedImage={capturedImage} processing /></div>
              <p className="mt-4 text-xs text-slate-500">Não feche esta janela durante a demonstração.</p>
            </section>
          )}

          {step === 'success' && (
            <section className="py-4 text-center" aria-live="polite" aria-labelledby="success-step-title">
              <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="h-11 w-11" /></span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">Acesso autorizado</p>
              <h3 id="success-step-title" className="mt-2 text-2xl font-bold text-white">Identidade confirmada</h3>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-400">{residentName}, o PIN e o reconhecimento facial simulado foram aprovados. A fechadura está destrancada.</p>
              <div className="mx-auto mt-6 max-w-sm space-y-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4 text-left text-sm">
                <p className="flex items-center gap-2 text-slate-200"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Código de acesso validado</p>
                <p className="flex items-center gap-2 text-slate-200"><ScanFace className="h-4 w-4 text-emerald-300" /> Biometria aprovada na simulação</p>
                <p className="flex items-center gap-2 text-slate-200"><UnlockKeyhole className="h-4 w-4 text-emerald-300" /> Fechadura destrancada</p>
              </div>
              <button type="button" onClick={handleClose} className="mt-6 min-h-12 w-full rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 cursor-pointer">Concluir</button>
            </section>
          )}

          {step === 'denied' && (
            <section className="py-4 text-center" aria-live="assertive" aria-labelledby="denied-step-title">
              <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-400/10 text-red-300"><ShieldX className="h-11 w-11" /></span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-red-300">Acesso não autorizado</p>
              <h3 id="denied-step-title" className="mt-2 text-2xl font-bold text-white">A porta permanece trancada</h3>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-400">{denialReason === 'pin' ? 'O limite de tentativas do PIN foi atingido nesta demonstração.' : 'O reconhecimento facial simulado não confirmou a identidade do morador.'}</p>
              <button type="button" onClick={denialReason === 'pin' ? resetFlow : retryCamera} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"><RotateCcw className="h-4 w-4" /> {denialReason === 'pin' ? 'Reiniciar demonstração' : 'Tentar novamente'}</button>
              <button type="button" onClick={handleClose} className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Cancelar</button>
            </section>
          )}
        </div>

        <footer className="border-t border-white/[0.07] bg-slate-950/40 px-5 py-3 text-center text-xs leading-relaxed text-slate-500">
          Protótipo interativo: nenhuma imagem é enviada ou persistida e nenhuma fechadura física é acionada.
        </footer>
      </div>
    </div>
  );
}
