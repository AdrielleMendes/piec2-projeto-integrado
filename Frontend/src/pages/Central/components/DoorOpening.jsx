import { CheckCircle2 } from 'lucide-react';
import styles from './DoorOpening.module.css';

export default function DoorOpening({ personName, doorOpened = false, message, onComplete }) {
  const firstName = personName?.trim().split(/\s+/)[0];

  return (
    <section className={styles.wrapper} aria-live="polite" aria-labelledby="door-result-title">
      <span className={styles.successIcon}><CheckCircle2 className="h-10 w-10" /></span>
      <p className={styles.eyebrow}>Acesso autorizado</p>
      <h3 id="door-result-title" className={styles.title}>
        Identidade confirmada{firstName ? `, ${firstName}` : ''}
      </h3>

      <div className={styles.scene}>
        <img
          src="/images/door-ajar.jpg"
          alt="Porta residencial branca entreaberta, revelando parte da sala."
          className="h-full w-full object-cover"
        />
      </div>

      <p className={styles.message}>{message}</p>
      <div className={`${styles.physicalNotice} ${doorOpened ? styles.physicalConfirmed : ''}`}>
        {doorOpened
          ? 'O controlador confirmou o acionamento da fechadura física.'
          : 'Simulação visual de abertura. Nenhum relé físico foi acionado.'}
      </div>
      <button type="button" onClick={onComplete} className={styles.completeButton}>
        Concluir
      </button>
    </section>
  );
}
