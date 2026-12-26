import React from 'react';
import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './styles/design.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ShopsProvider } from './context/ShopsContext';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Ignore SW registration failures in restricted environments
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <ShopsProvider>
        <App />
      </ShopsProvider>
    </AuthProvider>
  </React.StrictMode>
);
