import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { fetchAdminStatus, loginAdmin, setupAdmin } from '../../../services/api';

export default function AdminLogin({ onAuthenticated, embedded = false }) {
  const [password, setPassword] = useState('');
  const [setupRequired, setSetupRequired] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    setSetupRequired(null);
    setError('');
    try {
      const status = await fetchAdminStatus();
      setSetupRequired(status.setup_required);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await loadStatus();
    })();
  }, [loadStatus]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (setupRequired && password.length < 8) {
      setError('Crie uma senha com pelo menos 8 caracteres.');
      return;
    }
    if (!password) {
      setError('Informe a senha administrativa.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = setupRequired ? await setupAdmin(password) : await loginAdmin(password);
      setPassword('');
      onAuthenticated(response.access_token);
    } catch (requestError) {
      if (setupRequired && requestError.message.includes('já foi criada')) {
        setSetupRequired(false);
      }
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const form = (
    <section className={embedded ? 'mb-8 text-left' : 'w-full max-w-md rounded-2xl border border-slate-700 bg-[var(--nx-panel)] p-6 shadow-2xl sm:p-8'} aria-labelledby="admin-login-title">
      <div className={embedded ? 'rounded-xl border border-blue-400/20 bg-blue-400/[0.06] p-5' : ''}>
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <h2 id="admin-login-title" className="mt-4 text-xl font-bold text-white">
          {setupRequired ? 'Crie sua senha administrativa' : 'Acesso administrativo'}
        </h2>

        {setupRequired === null ? (
          <div className="mt-5" aria-live="polite">
            {error ? (
              <>
                <p role="alert" className="text-sm leading-relaxed text-red-300">{error}</p>
                <button type="button" onClick={loadStatus} className="mt-4 min-h-11 w-full rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">Tentar novamente</button>
              </>
            ) : (
              <p className="flex min-h-24 items-center justify-center gap-2 text-sm text-slate-400"><LoaderCircle className="h-5 w-5 animate-spin" /> Verificando o primeiro acesso…</p>
            )}
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {setupRequired
                ? 'Neste primeiro acesso, crie uma senha para proteger a Central e o cadastro de moradores. O acesso será liberado logo após a criação.'
                : 'A adesão inclui a Fechadura Inteligente NX-Lock. Informe a senha administrativa para liberar a Central e o cadastro de moradores.'}
            </p>

            <form className="mt-5" onSubmit={handleSubmit} noValidate>
              <label htmlFor={embedded ? 'admin-password-adhesion' : 'admin-password-central'} className="text-sm font-medium text-slate-200">
                {setupRequired ? 'Nova senha do administrador' : 'Senha do administrador'}
              </label>
              <div className="relative mt-2">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  id={embedded ? 'admin-password-adhesion' : 'admin-password-central'}
                  type="password"
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(''); }}
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  autoFocus={!embedded}
                  disabled={submitting}
                  maxLength={256}
                  className="min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-11 pr-4 text-base text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 disabled:opacity-60"
                  placeholder={setupRequired ? 'Mínimo de 8 caracteres' : 'Digite a senha administrativa'}
                  aria-describedby={error ? 'admin-login-error' : undefined}
                />
              </div>
              <div className="min-h-6 pt-2" aria-live="polite">
                {error && <p id="admin-login-error" role="alert" className="text-sm text-red-300">{error}</p>}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"
              >
                {submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
                {submitting
                  ? (setupRequired ? 'Criando senha…' : 'Validando acesso…')
                  : (setupRequired ? 'Criar senha e acessar Central' : 'Acessar Central de Controle')}
              </button>
            </form>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              {setupRequired
                ? 'A senha será armazenada somente como hash protegido. Nos próximos acessos, ela será solicitada para entrar na Central.'
                : 'A validação é realizada pelo backend. O PIN pessoal dos moradores não é utilizado neste acesso.'}
            </p>
          </>
        )}
      </div>
    </section>
  );

  if (embedded) return form;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--nx-bg)] p-4 text-slate-200 sm:p-6">
      {form}
    </main>
  );
}
