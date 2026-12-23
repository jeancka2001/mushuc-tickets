import React, { useEffect, useState } from "react"
import { GuardarPlaylist, ObtenerPlaylist } from "utils/PlaylistQuery"
import { appleDe, spotifyDe } from "utils/playlistEvento"
import { motivoDeError } from "utils/motivoError"
import PlaylistEvento from "views/Components/PlaylistEvento"

/* Evento > Playlist: enlaces de Spotify y Apple Music (uno o los dos) que la pagina muestra como reproductor en la tarjeta
   del evento. Sin activar, o sin enlaces, en la pagina no aparece nada. */

const VACIO = { activo: false, spotify: "", apple: "" }

const SERVICIOS = [
    { id: "spotify", nombre: "Spotify", leer: spotifyDe, ejemplo: "https://open.spotify.com/playlist/..." },
    { id: "apple", nombre: "Apple Music", leer: appleDe, ejemplo: "https://music.apple.com/ec/playlist/..." },
]

const PlaylistPanel = ({ codigoEvento }) => {
    const [datos, setDatos] = useState(VACIO)
    const [cargando, setCargando] = useState(true)
    const [guardando, setGuardando] = useState(false)
    const [aviso, setAviso] = useState(null)

    useEffect(() => {
        let vigente = true
        setCargando(true)
        ObtenerPlaylist(codigoEvento)
            .then((r) => {
                if (!vigente) return
                if (r?.success) setDatos({ ...VACIO, ...r.data })
                else setAviso({ ok: false, texto: motivoDeError(r, "No se pudo leer la playlist del evento.") })
            })
            .catch((e) => vigente && setAviso({ ok: false, texto: motivoDeError(e, "No se pudo leer la playlist del evento.") }))
            .finally(() => vigente && setCargando(false))
        return () => { vigente = false }
    }, [codigoEvento])

    const cambiar = (cambio) => { setDatos((d) => ({ ...d, ...cambio })); setAviso(null) }
    const malos = SERVICIOS.filter((s) => datos[s.id].trim() && !s.leer(datos[s.id]))
    const sinEnlaces = !SERVICIOS.some((s) => datos[s.id].trim())

    const guardar = async (e) => {
        e.preventDefault()
        if (malos.length) return setAviso({ ok: false, texto: `Revisa el enlace de ${malos.map((s) => s.nombre).join(" y ")}.` })
        if (datos.activo && sinEnlaces) return setAviso({ ok: false, texto: "Para mostrar la playlist pon al menos un enlace." })
        setGuardando(true)
        setAviso(null)
        try {
            const r = await GuardarPlaylist(codigoEvento, { activo: datos.activo, spotify: datos.spotify.trim(), apple: datos.apple.trim() })
            if (r?.success) {
                setDatos({ ...VACIO, ...r.data })
                setAviso({ ok: true, texto: r.data?.activo ? "Guardado. La playlist ya se ve en la página del evento." : "Guardado. La playlist no se muestra en la página." })
            } else setAviso({ ok: false, texto: motivoDeError(r, "No se pudo guardar. Intenta de nuevo.") })
        } catch (error) {
            setAviso({ ok: false, texto: motivoDeError(error, "No se pudo guardar. Intenta de nuevo.") })
        } finally {
            setGuardando(false)
        }
        return undefined
    }

    if (cargando) return <p className="p-3 text-muted">Cargando playlist...</p>

    return (
        <div className="p-3">
            <h5>Playlist del evento</h5>
            <p className="text-muted">Pega el enlace de una playlist o álbum de Spotify, de Apple Music o de los dos. Los clientes la escuchan en la tarjeta del evento.</p>
            <form onSubmit={guardar} style={{ maxWidth: 720 }}>
                {SERVICIOS.map((s) => {
                    const malo = malos.includes(s)
                    return (
                        <div className="mb-3" key={s.id}>
                            <label className="form-label" htmlFor={`playlist-${s.id}`}><i className={`bi bi-${s.id}`} aria-hidden="true"></i> {s.nombre}</label>
                            <input id={`playlist-${s.id}`} type="url" className={`form-control ${malo ? "is-invalid" : ""}`} placeholder={s.ejemplo}
                                value={datos[s.id]} onChange={(e) => cambiar({ [s.id]: e.target.value })} />
                            {malo && <div className="invalid-feedback d-block">No es un enlace de playlist de {s.nombre}. Ejemplo: {s.ejemplo}</div>}
                        </div>
                    )
                })}
                <div className="custom-control custom-switch mb-3">
                    <input id="playlist-activo" type="checkbox" className="custom-control-input" checked={datos.activo} onChange={(e) => cambiar({ activo: e.target.checked })} />
                    <label className="custom-control-label" htmlFor="playlist-activo" style={{ paddingLeft: 72, lineHeight: "26px" }}>Mostrar la playlist en la página</label>
                </div>
                <button type="submit" className="btn btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Guardar playlist"}</button>
                {aviso && <div role="status" className={`alert mt-3 mb-0 ${aviso.ok ? "alert-success" : "alert-danger"}`}>{aviso.texto}</div>}
            </form>
            {!sinEnlaces && !malos.length && (
                <div className="mt-4" style={{ maxWidth: 960 }}>
                    <p className="text-muted mb-0">{datos.activo ? "Así se ve en la página:" : "Vista previa (en la página no aparece hasta que la actives):"}</p>
                    <PlaylistEvento evento={{ playlist_activo: 1, playlist_spotify: datos.spotify, playlist_apple: datos.apple }} />
                </div>
            )}
        </div>
    )
}

export default PlaylistPanel
