import React, { useState } from 'react';
import { Crosshair, ImagePlus, LocateFixed, Trash2, X } from 'lucide-react';
import {
  BARRIOS_COMODORO,
  BUSINESS_TYPES,
  CATEGORIES,
  COMODORO_CENTER,
  DELIVERY_ZONES
} from '../constants/comodoro';
import { apiRequest } from '../services/api';
import { BACKEND_MODE, uploadImageToSupabase } from '../services/supabase';

export default function ShopFormModal({
  initialShop,
  draftValues,
  onStartPickOnMap,
  onSubmit,
  onClose
}) {
  const isEditing = Boolean(initialShop);

  const [form, setForm] = useState(() => ({
    name: draftValues?.name ?? initialShop?.name ?? '',
    category: draftValues?.category ?? initialShop?.category ?? 'gastronomia',
    businessType: draftValues?.businessType ?? initialShop?.businessType ?? 'local',
    barrio: draftValues?.barrio ?? initialShop?.barrio ?? 'Centro',
    address: draftValues?.address ?? initialShop?.address ?? '',
    description: draftValues?.description ?? initialShop?.description ?? '',
    schedule: draftValues?.schedule ?? initialShop?.schedule ?? '',
    whatsapp: draftValues?.whatsapp ?? initialShop?.whatsapp ?? '',
    instagram: draftValues?.instagram ?? initialShop?.instagram ?? '',
    imageUrl: draftValues?.imageUrl ?? initialShop?.imageUrl ?? '',
    gallery: draftValues?.gallery ?? initialShop?.gallery ?? [],
    hasDelivery: draftValues?.hasDelivery ?? initialShop?.hasDelivery ?? false,
    deliveryZone: draftValues?.deliveryZone ?? initialShop?.deliveryZone ?? 'Todo Comodoro',
    acceptsMercadoPago:
      draftValues?.acceptsMercadoPago ?? initialShop?.acceptsMercadoPago ?? true,
    promoText: draftValues?.promoText ?? initialShop?.promoText ?? '',
    promoDurationHours: draftValues?.promoDurationHours ?? '4',
    statusNote: draftValues?.statusNote ?? initialShop?.statusNote ?? '',
    lat: draftValues?.lat ?? initialShop?.lat ?? COMODORO_CENTER[0],
    lng: draftValues?.lng ?? initialShop?.lng ?? COMODORO_CENTER[1],
    isOpen: draftValues?.isOpen ?? initialShop?.isOpen ?? true
  }));

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleFileChange(e) {
    const files = Array.from(e.target.files || []).slice(0, 5 - form.gallery.length);
    if (files.length === 0) return;

    setError('');
    setUploadingImage(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        if (file.size > 4 * 1024 * 1024) {
          throw new Error('Cada imagen debe pesar menos de 4 MB.');
        }
        if (BACKEND_MODE === 'supabase') {
          const publicUrl = await uploadImageToSupabase(file);
          uploadedUrls.push(publicUrl);
        } else {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
            reader.readAsDataURL(file);
          });
          const res = await apiRequest('/api/uploads', {
            method: 'POST',
            body: JSON.stringify({ dataUrl })
          });
          uploadedUrls.push(res.imageUrl);
        }
      }

      const nextGallery = [...form.gallery, ...uploadedUrls].slice(0, 5);
      setForm((prev) => ({
        ...prev,
        gallery: nextGallery,
        imageUrl: prev.imageUrl || nextGallery[0] || ''
      }));
    } catch (err) {
      setError(err.message || 'No se pudo subir la foto.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  function handleRemovePhoto(urlToRemove) {
    const nextGallery = form.gallery.filter((u) => u !== urlToRemove);
    setForm((prev) => ({
      ...prev,
      gallery: nextGallery,
      imageUrl: prev.imageUrl === urlToRemove ? nextGallery[0] || '' : prev.imageUrl
    }));
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Tu navegador no soporta geolocalización.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateField('lat', Number(pos.coords.latitude.toFixed(6)));
        updateField('lng', Number(pos.coords.longitude.toFixed(6)));
        setError('');
      },
      () => {
        setError('No se pudo obtener tu ubicación actual. Podés marcarla en el mapa.');
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const durationHours = Number(form.promoDurationHours);
      const promoExpiresAt =
        form.promoText.trim() && Number.isFinite(durationHours) && durationHours > 0
          ? new Date(Date.now() + durationHours * 3600 * 1000).toISOString()
          : null;

      await onSubmit({
        ...form,
        promoExpiresAt,
        lat: Number(form.lat),
        lng: Number(form.lng)
      });
    } catch (err) {
      setError(err.message || 'No se pudo guardar el emprendimiento.');
    } finally {
      setSubmitting(false);
    }
  }

  const allPreviewPhotos = Array.from(
    new Set([form.imageUrl, ...form.gallery].filter(Boolean))
  ).slice(0, 5);

  return (
    <div className="modal-backdrop">
      <div
        className="modal-box modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Formulario de emprendimiento"
      >
        <div className="modal-header">
          <div>
            <h2>{isEditing ? 'Editar emprendimiento' : 'Publicar emprendimiento'}</h2>
            <div className="modal-subtitle">
              Se mostrará al instante en el mapa de Comodoro Rivadavia.
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={17} />
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field">
            Nombre *
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Ej: Empanadas Patagónicas"
              required
            />
          </label>

          <div className="field-row">
            <label className="field">
              Categoría *
              <select
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Modalidad
              <select
                value={form.businessType}
                onChange={(e) => updateField('businessType', e.target.value)}
              >
                {BUSINESS_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              Barrio
              <select
                value={form.barrio}
                onChange={(e) => updateField('barrio', e.target.value)}
              >
                {BARRIOS_COMODORO.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Dirección / Referencia
              <input
                type="text"
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
                placeholder={
                  form.businessType === 'delivery'
                    ? 'Zona aproximada (sin dirección exacta)'
                    : 'Ej: Av. Rivadavia 850'
                }
              />
            </label>
          </div>

          <label className="field">
            Descripción
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Contá qué ofrecés..."
            />
          </label>

          <div className="field-row">
            <label className="field">
              Horarios
              <input
                type="text"
                value={form.schedule}
                onChange={(e) => updateField('schedule', e.target.value)}
                placeholder="Lun a Sáb 9 a 20hs"
              />
            </label>

            <label className="field">
              WhatsApp
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => updateField('whatsapp', e.target.value)}
                placeholder="2974000000"
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              Instagram
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => updateField('instagram', e.target.value)}
                placeholder="@tuemprendimiento"
              />
            </label>

            <label className="field">
              Aviso rápido de estado
              <input
                type="text"
                maxLength={80}
                value={form.statusNote}
                onChange={(e) => updateField('statusNote', e.target.value)}
                placeholder="Ej: Abierto de corrido"
              />
            </label>
          </div>

          <div className="field-row">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.hasDelivery}
                onChange={(e) => updateField('hasDelivery', e.target.checked)}
              />
              Hace envíos / delivery
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.acceptsMercadoPago}
                onChange={(e) => updateField('acceptsMercadoPago', e.target.checked)}
              />
              Acepta Mercado Pago
            </label>
          </div>

          {form.hasDelivery && (
            <label className="field">
              Zona de envíos
              <select
                value={form.deliveryZone}
                onChange={(e) => updateField('deliveryZone', e.target.value)}
              >
                {DELIVERY_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="field-row">
            <label className="field">
              Promo flash en vivo (opcional)
              <input
                type="text"
                maxLength={120}
                value={form.promoText}
                onChange={(e) => updateField('promoText', e.target.value)}
                placeholder="Ej: 20% OFF hoy en efectivo"
              />
            </label>
            <label className="field">
              Duración de la promo
              <select
                value={form.promoDurationHours}
                onChange={(e) => updateField('promoDurationHours', e.target.value)}
              >
                <option value="2">2 horas</option>
                <option value="4">4 horas</option>
                <option value="8">8 horas</option>
                <option value="24">24 horas</option>
              </select>
            </label>
          </div>

          <div className="field">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ImagePlus size={14} />
              Galería de fotos (hasta 5 fotos)
            </span>
            <div className="image-upload-card">
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                disabled={uploadingImage || allPreviewPhotos.length >= 5}
              />
              <input
                type="url"
                value={form.imageUrl}
                onChange={(e) => updateField('imageUrl', e.target.value)}
                placeholder="O pegá una URL de portada (https://...)"
              />
              {uploadingImage && (
                <span style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
                  Subiendo imágenes...
                </span>
              )}
              {allPreviewPhotos.length > 0 && (
                <div className="gallery-preview-grid">
                  {allPreviewPhotos.map((url) => (
                    <div key={url} className="gallery-preview-item">
                      <img src={url} alt="Vista previa" className="image-preview" />
                      <button
                        type="button"
                        className="gallery-remove-btn"
                        onClick={() => handleRemovePhoto(url)}
                        aria-label="Quitar foto"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="field">
            <span>Ubicación en el mapa *</span>
            <div className="field-row">
              <input
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => updateField('lat', e.target.value)}
                aria-label="Latitud"
                required
              />
              <input
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => updateField('lng', e.target.value)}
                aria-label="Longitud"
                required
              />
            </div>
            <div className="field-row" style={{ marginTop: 4 }}>
              <button type="button" onClick={() => onStartPickOnMap(form)}>
                <Crosshair size={14} />
                Elegir en el mapa
              </button>
              <button type="button" onClick={handleUseMyLocation}>
                <LocateFixed size={14} />
                Usar mi ubicación
              </button>
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => updateField('isOpen', e.target.checked)}
            />
            Está abierto ahora
          </label>

          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || uploadingImage}
            >
              {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Publicar en el mapa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
