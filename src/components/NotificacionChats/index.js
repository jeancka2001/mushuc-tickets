import { useCallback, useEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { puedoVer } from "utils/permisosPaginas"
import { avisoNavegador, EVENTO_PENDIENTES, NovedadesChats, sonidoAviso } from "utils/ChatsQuery"
import "./notificacionChats.css"

/* Aviso en el panel cuando un cliente escribe en el chat de la página.
   - Consulta cada pocos segundos (solo con la pestaña a la vista) los mensajes nuevos; avisa a quien lleva ese chat o, si nadie lo lleva, a todo el equipo.
   - La tarjeta tiene el botón "Ver conversación": abre la página Chats con ese chat (historial y cuadro para responder).
   - Pitido y aviso del navegador (si se permitio en Chats), y publica el número de chats sin responder para la insignia del menú. */

const CADA_MS = 7000
const VISIBLE_MS = 16000

export default function NotificacionChats() {
    const navigate = useNavigate()
    const { pathname, search } = useLocation()
    const [tarjetas, setTarjetas] = useState([])
    const ultimo = useRef(0)
    const iniciado = useRef(false) // ya se hizo la primera consulta (punto de partida)
    const ruta = useRef({ pathname, search })
    ruta.current = { pathname, search }
    const permitido = puedoVer("soporte")

    const cerrar = useCallback((id) => setTarjetas((t) => t.filter((x) => x.id_chat !== id)), [])

    const abrir = useCallback((idChat) => {
        setTarjetas((t) => t.filter((x) => x.id_chat !== idChat))
        navigate(`/admin/Chats?chat=${idChat}`)
    }, [navigate])

    const consultar = useCallback(async () => {
        // Se consulta también con la pestaña en segundo plano: así el aviso del navegador (que solo sale cuando la pestaña está oculta) sí llega.
        // (Antes se saltaba la consulta con la pestaña oculta y ese aviso nunca salía.) Los navegadores ya espacian estos intervalos solos.
        try {
            const primera = !iniciado.current
            const r = await NovedadesChats(primera ? null : ultimo.current)
            if (!r || r.success === false) return
            window.dispatchEvent(new CustomEvent(EVENTO_PENDIENTES, { detail: r.pendientes || { sin_responder: 0, mios: 0, sin_asignar: 0 } }))
            iniciado.current = true
            if (r.ultimo !== undefined && r.ultimo !== null) ultimo.current = Number(r.ultimo) || 0
            if (primera || !Array.isArray(r.nuevos) || !r.nuevos.length) return
            // Si ya esta mirando justo ese chat en la pagina Chats, no hace falta avisarle
            const abierto = new URLSearchParams(ruta.current.search).get("chat")
            const enChats = /\/admin\/Chats\/?$/i.test(ruta.current.pathname)
            const lista = r.nuevos.filter((n) => !(enChats && String(abierto) === String(n.id_chat)))
            if (!lista.length) return
            sonidoAviso()
            const ultimoMensaje = lista[lista.length - 1]
            avisoNavegador(`💬 ${ultimoMensaje.nombre}`, ultimoMensaje.texto, () => abrir(ultimoMensaje.id_chat))
            setTarjetas((previas) => {
                const porChat = new Map(previas.map((t) => [t.id_chat, t]))
                lista.forEach((n) => porChat.set(n.id_chat, { ...n, llegada: Date.now() }))
                return Array.from(porChat.values()).slice(-3)
            })
        } catch (_e) { /* sin red: se vuelve a intentar */ }
    }, [abrir])

    useEffect(() => {
        if (!permitido) return undefined
        consultar()
        const i = setInterval(consultar, CADA_MS)
        const alVolver = () => { if (document.visibilityState === "visible") consultar() }
        document.addEventListener("visibilitychange", alVolver)
        return () => { clearInterval(i); document.removeEventListener("visibilitychange", alVolver) }
    }, [permitido, consultar])

    // Las tarjetas se cierran solas (no se acumulan)
    useEffect(() => {
        if (!tarjetas.length) return undefined
        const t = setInterval(() => setTarjetas((x) => x.filter((c) => Date.now() - c.llegada < VISIBLE_MS)), 1500)
        return () => clearInterval(t)
    }, [tarjetas.length])

    if (!permitido || !tarjetas.length) return null
    return (
        <div className="tkn-contenedor" role="region" aria-label="Mensajes nuevos de clientes">
            {tarjetas.map((t) => (
                <div key={t.id_chat} className="tkn-tarjeta" role="alert">
                    <div className="tkn-icono" aria-hidden="true">💬</div>
                    <div className="tkn-cuerpo">
                        <div className="tkn-titulo">{t.nombre} <span className="tkn-codigo">{t.codigo}</span></div>
                        <div className="tkn-texto">{t.texto}</div>
                        {t.sin_asignar && <div className="tkn-etiqueta">Sin asignar: puedes tomarlo respondiendo</div>}
                        <div className="tkn-acciones">
                            <button type="button" className="tkn-ver" onClick={() => abrir(t.id_chat)}>Ver conversación</button>
                            <button type="button" className="tkn-cerrar" onClick={() => cerrar(t.id_chat)}>Ahora no</button>
                        </div>
                    </div>
                    <button type="button" className="tkn-x" onClick={() => cerrar(t.id_chat)} aria-label="Cerrar aviso">&times;</button>
                </div>
            ))}
        </div>
    )
}
