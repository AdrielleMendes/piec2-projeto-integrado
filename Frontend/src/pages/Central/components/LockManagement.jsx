import { useCallback, useEffect, useState } from 'react';
import { DoorClosed, LoaderCircle, Mail, Plus, Trash2, UserRound, UsersRound } from 'lucide-react';
import { deletePerson, fetchPeople } from '../../../services/api';
import FaceVerification from './FaceVerification';
import ResidentEnrollment from './ResidentEnrollment';
import SmartLock from './SmartLock';

export default function LockManagement({ adminToken, onAccessResult }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [removalCandidate, setRemovalCandidate] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [removalError, setRemovalError] = useState('');

  const loadPeople = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchPeople(adminToken);
      setPeople(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    (async () => {
      await loadPeople();
    })();
  }, [loadPeople]);

  const handleRegistered = () => {
    loadPeople();
  };

  const handleRemove = async () => {
    if (!removalCandidate) return;
    setRemovingId(removalCandidate.id);
    setRemovalError('');
    try {
      await deletePerson(removalCandidate.id, adminToken);
      setPeople((current) => current.filter((person) => person.id !== removalCandidate.id));
      setRemovalCandidate(null);
    } catch (requestError) {
      setRemovalError(requestError.message);
    } finally {
      setRemovingId(null);
    }
  };

  const resetAccess = () => {
    setChallenge(null);
  };

  return (
    <section className="mt-8" aria-labelledby="lock-management-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <DoorClosed className="h-6 w-6 text-blue-300" />
            <h2 id="lock-management-title" className="text-lg font-bold text-white">Fechadura inteligente</h2>
          </div>
          <p className="mt-1 text-sm text-slate-400">Valide seu acesso ou gerencie os moradores autorizados a utilizar a NX-Lock.</p>
        </div>
        {!formOpen && !challenge && (
          <button type="button" onClick={() => setFormOpen(true)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer">
            <Plus className="h-4 w-4" /> Cadastrar morador
          </button>
        )}
      </div>

      {challenge && !formOpen ? (
        <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-blue-400/20 bg-[var(--nx-panel)] p-5 sm:p-6">
          <FaceVerification adminToken={adminToken} challenge={challenge} onReset={resetAccess} onResult={onAccessResult} />
        </div>
      ) : formOpen ? (
        <div className="mt-6">
          <ResidentEnrollment adminToken={adminToken} onCancel={() => setFormOpen(false)} onRegistered={handleRegistered} />
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(320px,0.85fr)_minmax(360px,1.15fr)]">
          <SmartLock adminToken={adminToken} onVerified={setChallenge} />
          <div className="rounded-2xl border border-white/[0.07] bg-[var(--nx-panel)] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <UsersRound className="h-5 w-5 text-blue-300" />
              <h3 className="text-base font-bold text-white">Moradores cadastrados</h3>
            </div>
            {loading ? (
              <p className="mt-5 flex items-center gap-2 text-sm text-slate-400"><LoaderCircle className="h-5 w-5 animate-spin" /> Carregando moradores…</p>
            ) : error ? (
              <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/[0.06] p-4">
                <p className="text-sm text-red-300" role="alert">{error}</p>
                <button type="button" onClick={loadPeople} className="mt-3 min-h-11 rounded-xl border border-red-400/30 px-4 text-sm font-semibold text-red-200 transition hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 cursor-pointer">Tentar novamente</button>
              </div>
            ) : people.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-700 px-5 py-8 text-center">
                <UserRound className="mx-auto h-8 w-8 text-slate-500" />
                <p className="mt-3 text-sm font-medium text-slate-300">Nenhum morador cadastrado</p>
                <p className="mt-1 text-sm text-slate-500">Use o botão “Cadastrar morador” para iniciar.</p>
              </div>
            ) : (
              <ul className="mt-5 divide-y divide-white/[0.06]">
                {people.map((person) => (
                  <li key={person.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-300"><UserRound className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{person.name}</p>
                        {person.email && <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400"><Mail className="h-3.5 w-3.5" />{person.email}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${person.authorized ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-700 text-slate-300'}`}>{person.authorized ? 'Autorizado' : 'Bloqueado'}</span>
                        <button
                          type="button"
                          onClick={() => { setRemovalCandidate(person); setRemovalError(''); }}
                          disabled={removingId !== null}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-400/20 text-red-300 transition hover:bg-red-400/10 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 cursor-pointer"
                          aria-label={`Remover morador ${person.name}`}
                          title="Remover morador"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    {removalCandidate?.id === person.id && (
                      <div className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.06] p-4" role="group" aria-label={`Confirmar remoção de ${person.name}`}>
                        <p className="text-sm font-semibold text-red-200">Remover {person.name}?</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">A biometria e o acesso deste morador serão removidos definitivamente.</p>
                        {removalError && <p className="mt-3 text-sm text-red-300" role="alert">{removalError}</p>}
                        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                          <button type="button" onClick={() => { setRemovalCandidate(null); setRemovalError(''); }} disabled={removingId === person.id} className="min-h-11 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer">Cancelar</button>
                          <button type="button" onClick={handleRemove} disabled={removingId === person.id} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 cursor-pointer">
                            {removingId === person.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            {removingId === person.id ? 'Removendo…' : 'Remover definitivamente'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
