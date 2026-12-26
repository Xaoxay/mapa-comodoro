import React, { useState } from 'react';
import { Compass, MapPin, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthGateModal({ canClose = false, onClose }) {
  const { login, register, enterAsGuest } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
      if (onClose) onClose();
    } catch (err) {
      setError(err.message || 'Ocurrió un error al autenticar.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleGuest() {
    enterAsGuest();
    if (onClose) onClose();
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-box" role="dialog" aria-modal="true" aria-label="Acceso a Mapa Comodoro">
        <div className="modal-header">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              <MapPin size={19} />
            </div>
            <div>
              <h2>Mapa Comodoro</h2>
              <div className="modal-subtitle">
                Descubrí tiendas y emprendimientos locales en tiempo real.
              </div>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              className="btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Cerrar"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div className="segmented-tabs" style={{ margin: 0 }}>
          <button
            type="button"
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'is-active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Crear cuenta
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label className="field">
              Nombre o nombre de tu emprendimiento
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: María López"
                required
              />
            </label>
          )}

          <label className="field">
            Correo electrónico
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              required
            />
          </label>

          <label className="field">
            Contraseña
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              required
            />
          </label>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting
              ? 'Procesando...'
              : mode === 'register'
                ? 'Crear cuenta y entrar'
                : 'Iniciar sesión'}
          </button>
        </form>

        <div className="auth-guest-section">
          <p>¿Solo querés recorrer el mapa y encontrar emprendimientos?</p>
          <button type="button" onClick={handleGuest} style={{ width: '100%' }}>
            <Compass size={16} />
            Entrar como invitado
          </button>
        </div>
      </div>
    </div>
  );
}
