/* Playlist del evento (columnas playlist_* de eventos, pestaña Playlist del panel): enlaces de Spotify y/o Apple Music.
   Solo se aceptan esos dos sitios: el reproductor es un iframe y no debe apuntar a otra pagina. El backend valida igual
   (MS-LOGIN-BOLETERIA, function/playlistEvento.js). */

const leerUrl = (valor) => {
    try {
        const url = new URL(String(valor ?? "").trim())
        return url.protocol === "https:" ? url : null
    } catch (_e) {
        return null
    }
}

// { enlace, reproductor } o null si no es una playlist / album de Spotify
export function spotifyDe(valor) {
    const url = leerUrl(valor)
    const m = url && url.hostname === "open.spotify.com"
        && url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(playlist|album)\/([A-Za-z0-9]{10,40})\/?$/i)
    if (!m) return null
    const ruta = `${m[1].toLowerCase()}/${m[2]}`
    return { enlace: `https://open.spotify.com/${ruta}`, reproductor: `https://open.spotify.com/embed/${ruta}?utm_source=generator` }
}

// { enlace, reproductor } o null si no es una playlist / album de Apple Music
export function appleDe(valor) {
    const url = leerUrl(valor)
    const ok = url && url.hostname === "music.apple.com"
        && /^\/[a-z]{2}\/(playlist|album)\/(?:[^/]+\/)?(?:pl\.[A-Za-z0-9.-]+|\d+)\/?$/i.test(url.pathname)
    if (!ok) return null
    return { enlace: `https://music.apple.com${url.pathname}`, reproductor: `https://embed.music.apple.com${url.pathname}` }
}

// Lo que se muestra en la pagina: [] si no esta activada o no hay enlaces validos
export function playlistsDe(evento) {
    if (Number(evento?.playlist_activo) !== 1) return []
    const spotify = spotifyDe(evento.playlist_spotify)
    const apple = appleDe(evento.playlist_apple)
    return [
        ...(spotify ? [{ id: "spotify", nombre: "Spotify", ...spotify }] : []),
        ...(apple ? [{ id: "apple", nombre: "Apple Music", ...apple }] : []),
    ]
}
