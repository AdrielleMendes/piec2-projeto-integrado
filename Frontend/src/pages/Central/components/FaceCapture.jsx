import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, LoaderCircle, RotateCcw, Video, VideoOff } from 'lucide-react';

export default function FaceCapture({ image, onChange, disabled = false, label = 'Captura facial' }) {
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [cameraError, setCameraError] = useState('');
  const streamRef = useRef(null);
  const videoRef = useRef(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Este navegador não oferece acesso à câmera. Use um navegador atualizado em um contexto seguro.');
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
      setCameraError('Permissão negada ou câmera indisponível. Autorize o acesso no navegador e tente novamente.');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('A câmera ainda está sendo inicializada. Aguarde um instante e tente novamente.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    onChange(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();
  };

  const retake = () => {
    onChange(null);
    setCameraError('');
    setCameraStatus('idle');
  };

  return (
    <div>
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
        {image ? (
          <img src={image} alt="Captura facial pronta para envio" className="h-full w-full -scale-x-100 object-cover" />
        ) : (
          <>
            <video ref={videoRef} autoPlay playsInline muted aria-label="Pré-visualização da câmera" className={`h-full w-full -scale-x-100 object-cover ${cameraStatus === 'ready' ? 'block' : 'hidden'}`} />
            {cameraStatus !== 'ready' && (
              <div className="flex flex-col items-center px-5 text-center text-slate-400">
                {cameraStatus === 'error' ? <VideoOff className="h-9 w-9 text-red-300" /> : cameraStatus === 'requesting' ? <LoaderCircle className="h-9 w-9 animate-spin text-blue-300" /> : <Video className="h-9 w-9 text-slate-500" />}
                <p className="mt-3 text-sm">{cameraStatus === 'requesting' ? 'Solicitando acesso à câmera…' : cameraStatus === 'error' ? 'Não foi possível acessar a câmera.' : 'A câmera está desativada.'}</p>
              </div>
            )}
          </>
        )}
        {(cameraStatus === 'ready' || image) && (
          <span className="absolute left-3 top-3 rounded-full bg-slate-950/85 px-3 py-1 text-xs font-semibold text-slate-200">{image ? 'CAPTURA LOCAL' : 'AO VIVO'}</span>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{label}: mantenha apenas um rosto visível, centralizado e bem iluminado.</p>
      {cameraError && <p className="mt-2 text-sm text-red-300" role="alert">{cameraError}</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {image ? (
          <button type="button" onClick={retake} disabled={disabled} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
            <RotateCcw className="h-4 w-4" /> Refazer captura
          </button>
        ) : cameraStatus === 'ready' ? (
          <button type="button" onClick={capture} disabled={disabled} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
            <Camera className="h-4 w-4" /> Capturar rosto
          </button>
        ) : (
          <button type="button" onClick={startCamera} disabled={disabled || cameraStatus === 'requesting'} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
            <Video className="h-4 w-4" /> {cameraStatus === 'requesting' ? 'Solicitando…' : 'Ativar câmera'}
          </button>
        )}
      </div>
    </div>
  );
}
