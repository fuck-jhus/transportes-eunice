import { useEffect, useState } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
import type { DashboardTab, ManagedUser } from '../types/dashboard';
import { guideStepsFor } from './onboardingGuideSteps';

interface OnboardingGuideProps {
  role?: ManagedUser['tipoRol'];
  userName?: string;
  onClose: () => void;
  onOpenTab: (tab: DashboardTab) => void;
}

/** Guía de inicio paso a paso según el rol. Se abre sola la primera vez y desde el botón «?». Se monta solo mientras está abierta. */
export const OnboardingGuide = ({ role, userName, onClose, onOpenTab }: OnboardingGuideProps) => {
  const [index, setIndex] = useState(0);
  const steps = guideStepsFor(role, userName);
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') setIndex(i => Math.min(steps.length - 1, i + 1));
      if (event.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, steps.length]);

  if (!step) return null;
  const Icon = step.icon;

  return (
    <div className="mp-guide-layer" role="dialog" aria-modal="true" aria-labelledby="mp-guide-title">
      <button type="button" className="mp-guide-backdrop" aria-label="Cerrar guía" onClick={onClose} />
      <section className="mp-guide">
        <header className="mp-guide-top">
          <span className="mp-guide-count">Paso {index + 1} de {steps.length}</span>
          <button type="button" className="mp-guide-skip" onClick={onClose}>{last ? 'Cerrar' : 'Omitir guía'}</button>
        </header>
        <div className="mp-guide-progress" aria-hidden="true">
          {steps.map((_, i) => <span key={i} data-on={i <= index} />)}
        </div>

        <div className="mp-guide-icon" aria-hidden="true"><Icon size={26} /></div>
        <h2 id="mp-guide-title">{step.title}</h2>
        <p>{step.body}</p>
        {step.tip && <div className="mp-guide-tip"><Info size={16} aria-hidden="true" /><span>{step.tip}</span></div>}
        {step.tab && (
          <button type="button" className="mp-guide-link" onClick={() => onOpenTab(step.tab as DashboardTab)}>
            Ver esta sección
          </button>
        )}

        <footer className="mp-guide-actions">
          {index > 0 && <button type="button" className="mp-guide-secondary" onClick={() => setIndex(i => i - 1)}>Atrás</button>}
          <button type="button" className="mp-guide-primary" onClick={() => (last ? onClose() : setIndex(i => i + 1))}>
            {last ? 'Empezar' : 'Siguiente'} {last ? <Check size={18} /> : <ArrowRight size={18} />}
          </button>
        </footer>
      </section>
    </div>
  );
};
