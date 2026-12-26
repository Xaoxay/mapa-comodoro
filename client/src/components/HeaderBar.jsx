import React from 'react';
import { LogIn, LogOut, Plus, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function HeaderBar({ onOpenCreateShop, onOpenAuthModal }) {
  const { user, isGuest, logout } = useAuth();

  const initial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'U';

  return (
    <header className="floating-topbar" aria-label="Cuenta y acciones">
      {user ? (
        <>
          <div className="user-chip" title={user.email}>
            <span className="user-avatar">{initial}</span>
            <span>{user.name}</span>
          </div>
          <button type="button" className="btn-primary" onClick={onOpenCreateShop}>
            <Plus size={16} />
            Publicar
          </button>
          <button
            type="button"
            className="btn-ghost btn-icon"
            onClick={logout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={16} />
          </button>
        </>
      ) : (
        <>
          {isGuest && (
            <span className="guest-chip">
              <User size={14} />
              Invitado
            </span>
          )}
          <button type="button" className="btn-primary" onClick={onOpenAuthModal}>
            <LogIn size={15} />
            Ingresar / Crear cuenta
          </button>
        </>
      )}
    </header>
  );
}
