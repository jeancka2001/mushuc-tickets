import React from "react"
import { playlistsDe } from "utils/playlistEvento"
import "./playlist.css"

// Reproductores de la playlist del evento (Spotify y/o Apple Music). Sin playlist activada no dibuja nada.

const Reproductores = ({ listas }) => (
    <div className={`playlist-evento__listas ${listas.length > 1 ? "playlist-evento__listas--dos" : ""}`}>
        {listas.map((p) => (
            <div key={p.id} className="playlist-evento__item">
                <iframe
                    className="playlist-evento__reproductor"
                    src={p.reproductor}
                    title={`Playlist en ${p.nombre}`}
                    loading="lazy"
                    allow="autoplay *; clipboard-write; encrypted-media *; fullscreen; picture-in-picture"
                />
                <a className={`playlist-evento__enlace playlist-evento__enlace--${p.id}`} href={p.enlace} target="_blank" rel="noopener noreferrer">
                    <i className={`bi bi-${p.id}`} aria-hidden="true"></i> Abrir en {p.nombre}
                </a>
            </div>
        ))}
    </div>
)

const PlaylistEvento = ({ evento }) => {
    const listas = playlistsDe(evento)
    if (!listas.length) return null
    return (
        <section className="playlist-evento" aria-label="Playlist del evento">
            <h2 className="playlist-evento__titulo"><i className="bi bi-music-note-list" aria-hidden="true"></i> Playlist del evento</h2>
            <Reproductores listas={listas} />
        </section>
    )
}

export default PlaylistEvento
