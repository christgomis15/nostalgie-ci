'use client'

import Link from 'next/link'
import { useLiveConfig } from '@/hooks/useLiveConfig'

const FACEBOOK_PAGE = 'https://www.facebook.com/nostalgiecotedivoire'

// Le champ « videoId » contient soit un ID YouTube, soit le lien complet
// d'une vidéo en direct Facebook (page Nostalgie, vidéo publique).
export function estFacebook(v: string) {
  return /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|fb\.watch)\//i.test(v.trim())
}

// Le lecteur Facebook veut l'adresse « propre » de la vidéo. On retrouve
// son numéro quelle que soit la forme du lien copié (watch/live/?v=…,
// watch/?v=…, /videos/…, web.facebook.com, m.facebook.com…).
export function lienFacebook(v: string) {
  const t = v.trim()
  const id = t.match(/[?&]v=(\d{6,})/)?.[1] || t.match(/\/videos\/(?:[^/?#]+\/)?(\d{6,})/)?.[1]
  return id ? `https://www.facebook.com/nostalgiecotedivoire/videos/${id}/` : t
}

export default function LiveClient() {
  const { isLive, videoId, title, description } = useLiveConfig()
  const facebook = estFacebook(videoId)

  return (
    <div className="page-section">
      {/* En-tête */}
      <div className="live-header">
        {isLive ? (
          <span className="live-badge-on">
            <span className="live-dot" />
            EN DIRECT
          </span>
        ) : (
          <span className="live-badge-off">LIVE</span>
        )}
        <h1 className="live-title">{isLive ? title : 'Nostalgie Live'}</h1>
        {description && <p className="live-desc">{description}</p>}
      </div>

      {isLive && videoId && facebook ? (
        /* ── Player Facebook (les commentaires se font sur Facebook) ── */
        <div className="live-fb">
          <div className="live-player-wrap">
            <iframe
              className="live-player"
              src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(lienFacebook(videoId))}&show_text=false&autoplay=true&width=1280`}
              title={title}
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <a href={lienFacebook(videoId)} target="_blank" rel="noopener noreferrer" className="btn btn-or live-fb-btn">
            Réagir et commenter sur Facebook
          </a>
        </div>
      ) : isLive && videoId ? (
        /* ── Player + Chat ── */
        <div className="live-layout">
          <div className="live-player-wrap">
            <iframe
              className="live-player"
              src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div className="live-chat-wrap">
            <iframe
              className="live-chat"
              src={`https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${
                process.env.NEXT_PUBLIC_DOMAIN ?? 'www.nostalgie.ci'
              }`}
              title="Chat Live"
            />
          </div>
        </div>
      ) : (
        /* ── Pas de live en ce moment ── */
        <div className="live-offline">
          <div className="live-offline-icon">📡</div>
          <h2 className="live-offline-title">Pas de live en ce moment</h2>
          <p className="live-offline-sub">
            Suivez notre page Facebook pour être notifié dès que nous démarrons un live.
          </p>
          <div className="live-offline-actions">
            <a href={FACEBOOK_PAGE} target="_blank" rel="noopener noreferrer" className="btn btn-or">
              Voir notre page Facebook
            </a>
            <a
              href="https://www.youtube.com/@nostalgiecotedivoire8471"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              Notre chaîne YouTube
            </a>
            <Link href="/" className="btn btn-outline">
              Retour à l&apos;accueil
            </Link>
          </div>
          <p className="live-offline-hint">
            En attendant, écoutez le direct 101.1 FM via le bouton&nbsp;
            <strong>DIRECT</strong> en haut de page.
          </p>
        </div>
      )}
    </div>
  )
}
