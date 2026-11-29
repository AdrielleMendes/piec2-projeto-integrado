import { useState } from 'react';
import { CheckCircle2, LoaderCircle, UserPlus, X } from 'lucide-react';
import { enrollPerson } from '../../../services/api';
import FaceCapture from './FaceCapture';

const EMPTY_FORM = { name: '', email: '', accessPin: '', confirmation: '', consent: false };

export default function ResidentEnrollment({ adminToken, onCancel, onRegistered }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [capturedImage, setCapturedImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) return setError('Informe o nome do morador.');
    if (!/^\d{4,8}$/.test(form.accessPin)) return setError('O PIN deve conter de 4 a 8 números.');
    if (form.accessPin !== form.confirmation) return setError('A confirmação do PIN não confere.');
    if (!capturedImage) return setError('Capture o rosto do morador antes de concluir.');
    if (!form.consent) return setError('Confirme o consentimento para o cadastro biométrico.');

    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const response = await enrollPerson({
        name: form.name.trim(),
        email: form.email.trim() || null,
        access_pin: form.accessPin,
        image_base64: capturedImage,
        consent_confirmed: form.consent,
      }, adminToken);
      setSuccess(`${response.name} foi cadastrado com sucesso.`);
      setForm(EMPTY_FORM);
      setCapturedImage(null);
      onRegistered(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-950/40 p-5 sm:p-6" aria-labelledby="resident-enrollment-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 id="resident-enrollment-title" className="text-lg font-bold text-white">Cadastrar morador</h3>
          <p className="mt-1 text-sm text-slate-400">Os dados serão enviados à API protegida para validação e cadastro biométrico.</p>
        </div>
        <button type="button" onClick={onCancel} disabled={submitting} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer" aria-label="Fechar cadastro de morador">
          <X className="h-5 w-5" />
        </button>
      </div>

      <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-200">
            Nome completo
            <input type="text" value={form.name} onChange={(event) => updateField('name', event.target.value)} autoComplete="name" maxLength={120} disabled={submitting} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30" placeholder="Nome do morador" />
          </label>
          <label className="text-sm font-medium text-slate-200">
            E-mail <span className="font-normal text-slate-500">(opcional)</span>
            <input type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} autoComplete="email" maxLength={254} disabled={submitting} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30" placeholder="morador@exemplo.com" />
          </label>
          <label className="text-sm font-medium text-slate-200">
            PIN pessoal
            <input type="password" value={form.accessPin} onChange={(event) => updateField('accessPin', event.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="new-password" disabled={submitting} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base tracking-widest text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30" placeholder="4 a 8 números" />
          </label>
          <label className="text-sm font-medium text-slate-200">
            Confirmar PIN
            <input type="password" value={form.confirmation} onChange={(event) => updateField('confirmation', event.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="new-password" disabled={submitting} className="mt-2 min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base tracking-widest text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30" placeholder="Repita o PIN" />
          </label>
        </div>

        <FaceCapture image={capturedImage} onChange={(image) => { setCapturedImage(image); setError(''); setSuccess(''); }} disabled={submitting} label="Foto de cadastro" />

        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-300">
          <input type="checkbox" checked={form.consent} onChange={(event) => updateField('consent', event.target.checked)} disabled={submitting} className="mt-1 h-4 w-4 shrink-0 accent-blue-500" />
          <span>Confirmo que o morador consentiu com o cadastro e o uso das características faciais para controle de acesso.</span>
        </label>

        <div aria-live="polite">
          {error && <p className="rounded-xl border border-red-400/20 bg-red-400/[0.06] p-3 text-sm text-red-300" role="alert">{error}</p>}
          {success && <p className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3 text-sm text-emerald-300"><CheckCircle2 className="h-5 w-5 shrink-0" />{success}</p>}
        </div>

        <button type="submit" disabled={submitting} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
          {submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <UserPlus className="h-5 w-5" />}
          {submitting ? 'Validando e cadastrando…' : 'Concluir cadastro do morador'}
        </button>
      </form>
    </section>
  );
}
