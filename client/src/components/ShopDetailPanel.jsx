import React, { useEffect, useState } from 'react';
import {
  AtSign,
  BadgeCheck,
  BarChart3,
  Car,
  Check,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  Flag,
  Footprints,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  Power,
  Share2,
  ShieldCheck,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import {
  QUICK_STATUS_NOTES,
  REPORT_REASONS,
  buildWhatsAppUrl,
  estimateTravelTimes,
  formatDistance,
  formatPromoCountdown,
  getCategoryMeta,
  isPromoActive
} from '../constants/comodoro';

export default function ShopDetailPanel({
  shop,
  distanceKm,
  isOwner,
  isLoggedIn,
  currentUserName,
  isFavorite,
  onToggleFavorite,
  onShowRoute,
  routeLoading,
  onClaimShop,
  onAddReview,
  onReportShop,
  onTrackMetric,
  onClose,
  onEdit,
  onToggleStatus,
  onUpdatePromo,
  onDelete
}) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activePhoto, setActivePhoto] = useState('');

  // Owner promo & quick status state
  const [promoDraft, setPromoDraft] = useState(shop?.promoText || '');
  const [promoDuration, setPromoDuration] = useState('4');

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  // Report state
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    setPromoDraft(shop?.promoText || '');
    setActivePhoto(shop?.imageUrl || shop?.gallery?.[0] || '');
    setShowReportBox(false);
    setReportSent(false);
    setReviewFeedback('');
  }, [shop?.id, shop?.imageUrl]);

  if (!shop) return null;

  const meta = getCategoryMeta(shop.category);
  const activePromo = isPromoActive(shop);
  const promoCountdown = activePromo ? formatPromoCountdown(shop.promoExpiresAt) : '';
  const travelTimes = estimateTravelTimes(distanceKm);
  const whatsappUrl = buildWhatsAppUrl(shop.whatsapp, shop.name);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${shop.lat},${shop.lng}`
  )}`;

  const galleryPhotos = Array.from(
    new Set([shop.imageUrl, ...(Array.isArray(shop.gallery) ? shop.gallery : [])].filter(Boolean))
  );
  const heroPhoto = activePhoto || galleryPhotos[0] || '';
  const isUnclaimed = !shop.ownerId || shop.ownerId === 'osm' || shop.ownerId === 'seed';

  async function handleCopyLink() {
    onTrackMetric(shop.id, 'shares');
    const url = new URL(window.location.href);
    url.searchParams.set('shop', shop.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copiá este enlace:', url.toString());
    }
  }

  async function handleToggle(statusNote) {
    setBusy(true);
    try {
      await onToggleStatus(shop.id, !shop.isOpen, statusNote);
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickNote(note) {
    setBusy(true);
    try {
      const nextNote = shop.statusNote === note ? '' : note;
      const nextOpen = note.toLowerCase().includes('cerrado') ? false : shop.isOpen;
      await onToggleStatus(shop.id, nextOpen, nextNote);
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePromo(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onUpdatePromo(shop.id, promoDraft.trim(), Number(promoDuration));
    } finally {
      setBusy(false);
    }
  }

  async function handleClearPromo() {
    setBusy(true);
    try {
      await onUpdatePromo(shop.id, '', 0);
      setPromoDraft('');
    } finally {
      setBusy(false);
    }
  }

  async function handleClaim() {
    setBusy(true);
    try {
      await onClaimShop(shop.id);
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setReviewFeedback('');
    try {
      await onAddReview(shop.id, { rating: reviewRating, comment: reviewComment });
      setReviewComment('');
      setReviewFeedback('¡Gracias por tu reseña!');
    } finally {
      setBusy(false);
    }
  }

  async function handleReportSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onReportShop(shop.id, {
        reason: reportReason,
        details: reportDetails,
        reporterName: currentUserName || 'Vecino de Comodoro'
      });
      setReportSent(true);
      setReportDetails('');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`¿Eliminar "${shop.name}" del mapa?`)) return;
    setBusy(true);
    try {
      await onDelete(shop.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="detail-card" aria-label="Detalle del emprendimiento">
      <div className="detail-hero">
        {heroPhoto ? (
          <img src={heroPhoto} alt={shop.name} />
        ) : (
          <div
            className="detail-hero-fallback"
            style={{ background: meta.softBg, color: meta.color }}
          >
            <Store size={32} />
            <span style={{ fontSize: '12px', fontWeight: 700 }}>{meta.label}</span>
          </div>
        )}

        <button
          type="button"
          className="detail-close-btn"
          onClick={onClose}
          aria-label="Cerrar detalle"
        >
          <X size={17} />
        </button>

        <span
          className={`status-pill detail-status-overlay ${shop.isOpen ? 'is-open' : 'is-closed'}`}
        >
          {shop.isOpen ? 'Abierto ahora' : 'Cerrado'}
        </span>
      </div>

      <div className="detail-scroll">
        {galleryPhotos.length > 1 && (
          <div className="detail-gallery-strip">
            {galleryPhotos.map((url, idx) => (
              <button
                key={url}
                type="button"
                className={`gallery-thumb-btn ${heroPhoto === url ? 'is-active' : ''}`}
                onClick={() => setActivePhoto(url)}
                aria-label={`Ver foto ${idx + 1}`}
              >
                <img src={url} alt={`${shop.name} foto ${idx + 1}`} />
              </button>
            ))}
          </div>
        )}

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h2 className="detail-title">{shop.name}</h2>
            {shop.verified && (
              <span className="verified-badge" title="Emprendimiento verificado">
                <BadgeCheck size={14} />
                Verificado
              </span>
            )}
          </div>

          <div className="detail-badges-row">
            <span
              className="detail-category-badge"
              style={{ background: meta.softBg, color: meta.color }}
            >
              {meta.label}
            </span>

            {shop.reviewCount > 0 && (
              <span className="rating-badge">
                <Star size={12} fill="#f59e0b" color="#f59e0b" />
                {shop.avgRating} ({shop.reviewCount})
              </span>
            )}

            {shop.businessType === 'delivery' && (
              <span className="info-tag">Sin local · Delivery</span>
            )}
            {shop.businessType === 'feria' && <span className="info-tag">Feria / Stand</span>}
            {shop.hasDelivery && (
              <span className="info-tag">
                <Truck size={11} />
                Envíos{shop.deliveryZone ? ` (${shop.deliveryZone})` : ''}
              </span>
            )}
            {shop.acceptsMercadoPago && (
              <span className="info-tag info-tag-mp">
                <CreditCard size={11} />
                Mercado Pago
              </span>
            )}
          </div>

          {travelTimes && (
            <div className="travel-times-bar">
              <span>{formatDistance(distanceKm)}</span>
              <span>
                <Car size={12} /> {travelTimes.driveMin} min
              </span>
              <span>
                <Footprints size={12} /> {travelTimes.walkMin} min
              </span>
            </div>
          )}
        </div>

        {shop.statusNote && <div className="status-note-banner">Aviso: {shop.statusNote}</div>}

        {activePromo && (
          <div className="detail-promo-banner">
            <Tag size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div className="detail-promo-title">
                Promo en vivo {promoCountdown ? `· ${promoCountdown}` : ''}
              </div>
              <div>{shop.promoText}</div>
            </div>
          </div>
        )}

        <div className="detail-actions-row detail-actions-3">
          <button
            type="button"
            className="btn-primary"
            disabled={routeLoading}
            onClick={() => {
              onTrackMetric(shop.id, 'directions');
              onShowRoute(shop);
            }}
          >
            <Navigation size={15} />
            {routeLoading ? 'Calculando...' : 'Cómo llegar'}
          </button>
          <button
            type="button"
            className={isFavorite ? 'btn-fav-active' : ''}
            onClick={() => onToggleFavorite(shop.id)}
            title={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            aria-label={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
          >
            <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            title="Compartir enlace"
            aria-label="Compartir enlace"
          >
            {copied ? <Check size={15} /> : <Share2 size={15} />}
          </button>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="external-maps-link"
          onClick={() => onTrackMetric(shop.id, 'directions')}
        >
          <ExternalLink size={13} />
          Abrir navegación paso a paso en Google Maps
        </a>

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="action-link btn-whatsapp"
            onClick={() => onTrackMetric(shop.id, 'whatsapp')}
          >
            <MessageCircle size={16} />
            Pedir / Consultar por WhatsApp
          </a>
        )}

        {shop.description && <p className="detail-description">{shop.description}</p>}

        <div className="detail-info-list">
          <div className="detail-info-item">
            <MapPin size={16} className="detail-info-icon" />
            <div>
              <strong>{shop.barrio || 'Comodoro Rivadavia'}</strong>
              {shop.address && <div style={{ color: 'var(--ink-secondary)' }}>{shop.address}</div>}
            </div>
          </div>

          {shop.schedule && (
            <div className="detail-info-item">
              <Clock size={16} className="detail-info-icon" />
              <span>{shop.schedule}</span>
            </div>
          )}

          {shop.instagram && (
            <div className="detail-info-item">
              <AtSign size={16} className="detail-info-icon" />
              <span>{shop.instagram}</span>
            </div>
          )}
        </div>

        {isUnclaimed && (
          <div className="claim-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="#0d9488" />
              <strong>¿Sos dueño de este comercio?</strong>
            </div>
            <p>
              Reclamá esta ficha para verificar tu local, publicar promos flash, subir fotos y ver
              estadísticas en tiempo real.
            </p>
            <button type="button" className="btn-primary" onClick={handleClaim} disabled={busy}>
              Reclamar este comercio
            </button>
          </div>
        )}

        {isOwner && (
          <div className="detail-owner-box">
            <span className="detail-owner-box-title">
              <BarChart3 size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Estadísticas de tu comercio
            </span>
            <div className="owner-stats-grid">
              <div className="stat-tile">
                <strong>{shop.stats?.views || 0}</strong>
                <span>Vistas</span>
              </div>
              <div className="stat-tile">
                <strong>{shop.stats?.directions || 0}</strong>
                <span>Cómo llegar</span>
              </div>
              <div className="stat-tile">
                <strong>{shop.stats?.whatsapp || 0}</strong>
                <span>WhatsApp</span>
              </div>
              <div className="stat-tile">
                <strong>{shop.stats?.shares || 0}</strong>
                <span>Compartidos</span>
              </div>
            </div>

            <span className="detail-owner-box-title" style={{ marginTop: 4 }}>
              Estado rápido en tiempo real
            </span>
            <button type="button" onClick={() => handleToggle()} disabled={busy}>
              <Power size={15} />
              Marcar como {shop.isOpen ? 'Cerrado' : 'Abierto'}
            </button>
            <div className="quick-notes-wrap">
              {QUICK_STATUS_NOTES.map((note) => (
                <button
                  key={note}
                  type="button"
                  className={`quick-note-chip ${shop.statusNote === note ? 'is-active' : ''}`}
                  onClick={() => handleQuickNote(note)}
                  disabled={busy}
                >
                  {note}
                </button>
              ))}
            </div>

            <span className="detail-owner-box-title" style={{ marginTop: 4 }}>
              Promo flash con cuenta regresiva
            </span>
            <form className="quick-promo-form" onSubmit={handleSavePromo}>
              <input
                type="text"
                maxLength={120}
                value={promoDraft}
                onChange={(e) => setPromoDraft(e.target.value)}
                placeholder="Ej: 20% OFF hoy hasta las 19hs"
                aria-label="Promo en vivo"
              />
              <div className="detail-owner-row">
                <select
                  value={promoDuration}
                  onChange={(e) => setPromoDuration(e.target.value)}
                  aria-label="Duración de la promo"
                >
                  <option value="2">Dura 2 hs</option>
                  <option value="4">Dura 4 hs</option>
                  <option value="8">Dura 8 hs</option>
                  <option value="24">Dura 24 hs</option>
                </select>
                <button type="submit" disabled={busy}>
                  <Tag size={14} />
                  Publicar
                </button>
              </div>
              {activePromo && (
                <button type="button" onClick={handleClearPromo} disabled={busy}>
                  Quitar promo activa
                </button>
              )}
            </form>

            <div className="detail-owner-row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => onEdit(shop)}
                disabled={busy}
              >
                <Edit3 size={14} />
                Editar
              </button>
              <button type="button" className="btn-danger" onClick={handleDelete} disabled={busy}>
                <Trash2 size={14} />
                Eliminar
              </button>
            </div>
          </div>
        )}

        {/* Reviews section */}
        <div className="reviews-section">
          <div className="reviews-header">
            <strong>Reseñas de vecinos ({shop.reviewCount || 0})</strong>
            {shop.reviewCount > 0 && (
              <span className="rating-inline">
                <Star size={12} fill="#f59e0b" color="#f59e0b" />
                {shop.avgRating} / 5
              </span>
            )}
          </div>

          <form className="review-form" onSubmit={handleReviewSubmit}>
            <div className="star-picker" role="group" aria-label="Elegí calificación">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="star-btn"
                  onClick={() => setReviewRating(n)}
                  aria-label={`${n} estrellas`}
                >
                  <Star
                    size={18}
                    fill={n <= reviewRating ? '#f59e0b' : 'none'}
                    color={n <= reviewRating ? '#f59e0b' : '#94a3b8'}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              maxLength={280}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                isLoggedIn
                  ? 'Contá tu experiencia con este emprendimiento...'
                  : 'Iniciá sesión para dejar tu calificación y comentario...'
              }
            />
            <button type="submit" disabled={busy}>
              {isLoggedIn ? 'Publicar reseña' : 'Ingresar para calificar'}
            </button>
            {reviewFeedback && (
              <span style={{ fontSize: '12px', color: 'var(--open-ink)', fontWeight: 600 }}>
                {reviewFeedback}
              </span>
            )}
          </form>

          {Array.isArray(shop.reviews) && shop.reviews.length > 0 && (
            <div className="reviews-list">
              {shop.reviews.slice(0, 5).map((rev) => (
                <div key={rev.id} className="review-item">
                  <div className="review-item-top">
                    <strong>{rev.userName}</strong>
                    <span className="rating-inline">
                      <Star size={11} fill="#f59e0b" color="#f59e0b" />
                      {rev.rating}
                    </span>
                  </div>
                  {rev.comment && <p>{rev.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Report error section */}
        <div className="report-section">
          {!showReportBox ? (
            <button
              type="button"
              className="btn-ghost"
              style={{ width: '100%', fontSize: '12px' }}
              onClick={() => setShowReportBox(true)}
            >
              <Flag size={13} />
              Reportar error o local cerrado
            </button>
          ) : reportSent ? (
            <div className="report-sent-msg">
              ¡Gracias! Recibimos tu reporte para revisar este comercio.
            </div>
          ) : (
            <form className="report-form" onSubmit={handleReportSubmit}>
              <strong style={{ fontSize: '12.5px' }}>Reportar problema</strong>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                aria-label="Motivo del reporte"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Detalle opcional..."
              />
              <div className="detail-owner-row">
                <button type="button" onClick={() => setShowReportBox(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-danger" disabled={busy}>
                  Enviar reporte
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="detail-footnote">
          Publicado por {shop.ownerName || 'Usuario'} · {shop.lat.toFixed(5)}, {shop.lng.toFixed(5)}
        </div>
      </div>
    </section>
  );
}
