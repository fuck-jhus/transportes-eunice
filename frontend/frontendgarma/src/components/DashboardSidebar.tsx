import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, Bus, CircleHelp, ClipboardList, LogOut, MapPinned, MessageSquare, Moon, Navigation, Search, Sun, Users, type LucideIcon } from 'lucide-react';
import type { DashboardTab, ManagedUser } from '../types/dashboard';
import { OnboardingGuide } from './OnboardingGuide';
import { hasSeenGuide, markGuideSeen } from './onboardingGuideSteps';

interface DashboardSidebarProps {
  activeTab: DashboardTab;
  isDark: boolean;
  role?: ManagedUser['tipoRol'];
  userName?: string;
  onTabChange: (tab: DashboardTab) => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

interface DockItem {
  tab: DashboardTab;
  label: string;
  icon: LucideIcon;
  visible: boolean;
}

const focusFleetSearch = () => {
  // El buscador vive en la lista de la flota; esperamos a que el mapa se pinte.
  let tries = 0;
  const tick = () => {
    const input = document.querySelector<HTMLInputElement>('.ops-search input');
    if (input) { input.focus(); input.select(); return; }
    if (++tries < 20) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

/**
 * Navegación «Mapa primero»: una barra superior flotante (marca, buscador y cuenta)
 * y un dock abajo con las secciones. El mapa ocupa el resto de la pantalla.
 */
export const DashboardSidebar = ({
  activeTab,
  isDark,
  role,
  userName,
  onTabChange,
  onToggleTheme,
  onLogout,
}: DashboardSidebarProps) => {
  const dockRef = useRef<HTMLElement>(null);
  const [guideRequested, setGuideRequested] = useState(false);
  const [, setGuideSeenTick] = useState(0);
  // La guía se abre sola la primera vez que cada persona entra con su rol.
  const guideOpen = guideRequested || (Boolean(role) && !hasSeenGuide(role, userName));
  const closeGuide = useCallback(() => {
    markGuideSeen(role, userName);
    setGuideRequested(false);
    setGuideSeenTick(tick => tick + 1);
  }, [role, userName]);
  const canDispatch = role === 'Administrador' || role === 'SuperAdministrador' || role === 'Supervisor';
  const canManageUsers = role === 'Administrador' || role === 'SuperAdministrador';
  const isActive = (tab: DashboardTab) => activeTab === tab || (tab === 'map' && activeTab === 'telemetry');

  const items: DockItem[] = [
    { tab: 'map', label: 'Mapa', icon: Navigation, visible: true },
    { tab: 'alerts', label: 'Alertas', icon: BarChart3, visible: canDispatch },
    { tab: 'activity', label: 'Viajes', icon: ClipboardList, visible: true },
    { tab: 'buses', label: 'Flota', icon: Bus, visible: canDispatch },
    { tab: 'routes', label: 'Rutas', icon: MapPinned, visible: canDispatch },
    { tab: 'users', label: 'Personal', icon: Users, visible: canManageUsers },
    { tab: 'chat', label: 'Chat', icon: MessageSquare, visible: true },
  ];

  const openSearch = useCallback(() => {
    onTabChange('map');
    focusFleetSearch();
  }, [onTabChange]);

  useEffect(() => {
    if (!canDispatch) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canDispatch, openSearch]);

  useEffect(() => {
    const activeItem = dockRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    activeItem?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [activeTab]);

  const initial = userName?.trim().charAt(0).toUpperCase() || 'U';

  return (
    <>
      <header className="mp-topbar">
        <div className="mp-brand" aria-label="Transportes Eunice">
          <span className="mp-brand-mark" aria-hidden="true"><Bus size={18} strokeWidth={2.2} /></span>
          <span className="mp-brand-name">Eunice</span>
        </div>

        {canDispatch && (
          <button type="button" className="mp-search" onClick={openSearch} aria-label="Buscar unidad, piloto o ruta (Ctrl K)">
            <Search size={16} aria-hidden="true" />
            <span>Buscar unidad, piloto o ruta</span>
            <kbd>Ctrl K</kbd>
          </button>
        )}

        <div className="mp-account">
          <button type="button" className="mp-icon-button" onClick={() => setGuideRequested(true)} aria-label="Abrir la guía de inicio" title="Guía de inicio">
            <CircleHelp size={17} />
          </button>
          <button type="button" className="mp-icon-button" onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={isDark ? 'Modo claro' : 'Modo oscuro'}>
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <div className="mp-user" title={userName}>
            <span className="mp-avatar" aria-hidden="true">{initial}</span>
            <span className="mp-user-copy">
              <strong>{userName || 'Usuario'}</strong>
              <span>{role}</span>
            </span>
          </div>
          <button type="button" className="mp-icon-button" onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {guideOpen && <OnboardingGuide role={role} userName={userName} onClose={closeGuide}
        onOpenTab={tab => { onTabChange(tab); closeGuide(); }} />}

      <nav ref={dockRef} className="mp-dock" aria-label="Navegación principal">
        {items.filter(item => item.visible).map(({ tab, label, icon: Icon }) => (
          <button
            key={tab}
            type="button"
            onClick={() => onTabChange(tab)}
            data-active={isActive(tab)}
            aria-current={isActive(tab) ? 'page' : undefined}
          >
            <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};
