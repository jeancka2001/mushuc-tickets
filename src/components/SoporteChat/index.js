import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import {
    ChatEnviar, ChatIniciar, ChatMensajes, ChatRecuperar, guardarChat, guardarDatosCliente, leerChatGuardado, leerDatosCliente, mensajeChat, olvidarChat, sinConexionChat,
} from "utils/SoporteChatQuery"
import { sonidoAviso } from "utils/ChatsQuery"
import "./soporteChat.css"

/* Botón flotante de soporte (como el de WhatsApp) + chat con el equipo, en la página pública.
   - El cliente abre un ticket escribiendo su problema; el equipo le responde desde Admin > Soporte (respuesta "visible para el cliente")
     y el cliente ve la respuesta aquí mismo, sin recargar (se consulta cada pocos segundos).
   - Sin cuenta: la conversación se liga a su navegador con una clave secreta; en otro equipo se recupera con el código del ticket + celular, cédula o correo.
   - No aparece en el panel de administración ni en el login. */

const OCULTAR = [/^\/admin(\/|$)/, /^\/auth(\/|$)/]
const WHATSAPP = "https://api.whatsapp.com/send?phone=593980009000&text=Necesito%20ayuda%20con%20mi%20compra%20(vengo%20desde%20la%20p%C3%A1gina%20web)."
const CATEGORIAS = [["pago", "Pago o compra"], ["boletos", "Boletos / entradas"], ["evento", "Un evento"], ["otro", "Otro tema"]]
const CADA_ABIERTO_MS = 5000
const CADA_CERRADO_MS = 30000

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim())
const soloDigitos = (v) => String(v || "").replace(/\D/g, "")
const hora = (v) => {
    const d = v ? new Date(v) : null
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("es-EC", { timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}
const dia = (v) => {
    const d = v ? new Date(v) : null
    if (!d || Number.isNaN(d.getTime())) return ""
    const t = d.toLocaleDateString("es-EC", { timeZone: "America/Guayaquil", weekday: "long", day: "numeric", month: "long" })
    return t.charAt(0).toUpperCase() + t.slice(1)
}
const claveDia = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" }) : "" }

const IconoSoporte = () => (
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 13v-2a8 8 0 0 1 16 0v2" />
        <rect x="3" y="12.5" width="4" height="6" rx="1.6" />
        <rect x="17" y="12.5" width="4" height="6" rx="1.6" />
        <path d="M19 18.5c0 1.9-1.8 3-4.5 3H12" />
    </svg>
)
const IconoEnviar = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12 3.5 13.9z" /></svg>
)

export default function SoporteChat() {
    const { pathname } = useLocation()
    const oculto = OCULTAR.some((r) => r.test(pathname))

    const [abierto, setAbierto] = useState(false)
    const [vista, setVista] = useState(() => (leerChatGuardado() ? "chat" : "inicio")) // inicio | chat | recuperar
    const [chat, setChat] = useState(() => leerChatGuardado()) // { id, codigo, token }
    const [ticket, setTicket] = useState(null) // { codigo, estado, estado_texto, atendido }
    const [mensajes, setMensajes] = useState([])
    const [sinLeer, setSinLeer] = useState(0)
    const [error, setError] = useState("")
    const [sinConexion, setSinConexion] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [cargandoChat, setCargandoChat] = useState(false)
    const [globo, setGlobo] = useState(false)
    const [vistaPrevia, setVistaPrevia] = useState(null) // { texto } respuesta nueva del equipo mientras el chat esta cerrado
    const idsVistos = useRef(new Set())
    const tituloOriginal = useRef("")
    const [alturaCookies, setAlturaCookies] = useState(0) // el aviso de cookies tapaba el boton: mientras esté visible, el boton sube por encima
    const [texto, setTexto] = useState("")
    const [form, setForm] = useState(() => {
        const g = leerDatosCliente()
        return { nombre: g.nombre || "", email: g.email || "", telefono: g.telefono || "", cedula: g.cedula || "", categoria: "pago", mensaje: "" }
    })
    const [rec, setRec] = useState({ codigo: "", dato: "" })

    const finRef = useRef(null)
    const campoRef = useRef(null)
    const ultimoId = useRef(0)
    const abiertoRef = useRef(false)
    abiertoRef.current = abierto

    /* ---------- cargar mensajes (todos al abrir, solo los nuevos al consultar) ---------- */
    const cargar = useCallback(async (completo = false) => {
        if (!chat) return
        try {
            const r = await ChatMensajes(chat.id, chat.token, completo ? 0 : ultimoId.current)
            setSinConexion(false)
            if (!r?.success) return
            setTicket(r.ticket || null)
            const nuevos = Array.isArray(r.mensajes) ? r.mensajes : []
            if (!nuevos.length && !completo) return
            // Respuestas del equipo que todavia no habia visto este navegador: aviso (vista previa, sonido, titulo de la pestana)
            if (completo) idsVistos.current = new Set()
            const respuestas = completo ? [] : nuevos.filter((m) => m.de === "equipo" && !idsVistos.current.has(`equipo-${m.id}`))
            nuevos.forEach((m) => idsVistos.current.add(`${m.de}-${m.id}`))
            if (respuestas.length) {
                const ultima = respuestas[respuestas.length - 1]
                if (!abiertoRef.current) { setSinLeer((n) => n + respuestas.length); setVistaPrevia({ texto: ultima.texto }) }
                if (!abiertoRef.current || document.hidden) {
                    sonidoAviso()
                    if (document.hidden) {
                        tituloOriginal.current = tituloOriginal.current || document.title
                        document.title = `💬 Soporte te respondió · ${tituloOriginal.current}`
                    }
                }
            }
            setMensajes((previos) => {
                const base = completo ? [] : previos.filter((m) => !m.pendiente)
                const vistos = new Set(base.map((m) => `${m.de}-${m.id}`))
                return [...base, ...nuevos.filter((m) => !vistos.has(`${m.de}-${m.id}`))]
            })
            const maximo = nuevos.reduce((a, m) => Math.max(a, Number(m.id) || 0), completo ? 0 : ultimoId.current)
            ultimoId.current = maximo
        } catch (err) {
            if (err?.response?.status === 404) {
                // La clave ya no sirve (ticket borrado o clave distinta): se empieza de nuevo
                olvidarChat(); setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setVista("inicio")
                setError("No encontramos esa conversación. Puedes abrir una nueva.")
            } else if (sinConexionChat(err)) {
                setSinConexion(true)
            }
        }
    }, [chat])

    // Al tener un chat guardado se traen sus mensajes (para el aviso de "respuesta nueva" aunque el panel esté cerrado)
    useEffect(() => {
        if (!chat || oculto) return undefined
        let vigente = true
        setCargandoChat(true)
        ultimoId.current = 0
        cargar(true).finally(() => { if (vigente) setCargandoChat(false) })
        return () => { vigente = false }
    }, [chat, oculto, cargar])

    // Consulta periódica: más seguido con el chat abierto
    useEffect(() => {
        if (!chat || oculto) return undefined
        const t = setInterval(() => { if (document.visibilityState === "visible") cargar(false) }, abierto ? CADA_ABIERTO_MS : CADA_CERRADO_MS)
        return () => clearInterval(t)
    }, [chat, oculto, abierto, cargar])

    useEffect(() => {
        if (oculto) return undefined
        const medir = () => {
            const el = document.querySelector('[aria-label="Consentimiento de cookies"]')
            setAlturaCookies(el ? Math.ceil(el.getBoundingClientRect().height) + 12 : 0)
        }
        medir()
        const t = setInterval(medir, 700)
        return () => clearInterval(t)
    }, [oculto])

    // Al volver a la pestaña se quita el aviso del titulo
    useEffect(() => {
        const restaurar = () => { if (!document.hidden && tituloOriginal.current) { document.title = tituloOriginal.current; tituloOriginal.current = "" } }
        document.addEventListener("visibilitychange", restaurar)
        window.addEventListener("focus", restaurar)
        return () => { document.removeEventListener("visibilitychange", restaurar); window.removeEventListener("focus", restaurar) }
    }, [])

    // Globo "¿Necesitas ayuda?" una sola vez por sesión
    useEffect(() => {
        if (oculto) return undefined
        let visto = false
        try { visto = sessionStorage.getItem("tickets_soporte_globo") === "1" } catch (_e) { visto = false }
        if (visto || chat) return undefined
        const a = setTimeout(() => { setGlobo(true); try { sessionStorage.setItem("tickets_soporte_globo", "1") } catch (_e) { /* nada */ } }, 6000)
        const b = setTimeout(() => setGlobo(false), 15000)
        return () => { clearTimeout(a); clearTimeout(b) }
    }, [oculto, chat])

    // Baja al último mensaje; Esc cierra
    useEffect(() => { if (abierto && vista === "chat") finRef.current?.scrollIntoView({ block: "end" }) }, [mensajes, abierto, vista])
    useEffect(() => {
        if (!abierto) return undefined
        const alTeclear = (e) => { if (e.key === "Escape") setAbierto(false) }
        window.addEventListener("keydown", alTeclear)
        return () => window.removeEventListener("keydown", alTeclear)
    }, [abierto])

    const abrir = () => { setAbierto(true); setSinLeer(0); setVistaPrevia(null); setGlobo(false); setError(""); if (chat) cargar(false) }
    const cerrar = () => setAbierto(false)

    /* ---------- acciones ---------- */
    const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

    const iniciar = async (e) => {
        e.preventDefault()
        if (enviando) return
        const nombre = form.nombre.trim()
        const mensaje = form.mensaje.trim()
        if (nombre.length < 2) return setError("Escribe tu nombre.")
        if (!form.email.trim() && soloDigitos(form.telefono).length < 7) return setError("Déjanos un correo o un celular para poder contactarte.")
        if (form.email.trim() && !emailOk(form.email)) return setError("El correo no es válido.")
        if (mensaje.length < 5) return setError("Cuéntanos con un poco más de detalle qué pasó.")
        setError(""); setEnviando(true)
        try {
            const r = await ChatIniciar({
                nombre, email: form.email.trim(), telefono: soloDigitos(form.telefono), cedula: form.cedula.trim(), categoria: form.categoria, mensaje,
            })
            if (!r?.success) { setError(r?.message || "No pudimos abrir el chat. Inténtalo de nuevo."); return }
            guardarDatosCliente({ nombre, email: form.email.trim(), telefono: soloDigitos(form.telefono), cedula: form.cedula.trim() })
            const nuevo = { id: r.id, codigo: r.codigo, token: r.token }
            guardarChat(nuevo)
            setForm((f) => ({ ...f, mensaje: "" }))
            setMensajes([]); ultimoId.current = 0
            setChat(nuevo); setVista("chat")
        } catch (err) {
            setError(sinConexionChat(err) ? "Sin conexión. Revisa tu internet e inténtalo de nuevo." : mensajeChat(err, "No pudimos abrir el chat. Inténtalo de nuevo."))
        } finally {
            setEnviando(false)
        }
    }

    const enviar = async (e) => {
        e?.preventDefault()
        const t = texto.trim()
        if (!t || enviando || !chat) return
        setError(""); setEnviando(true)
        const temporal = { id: `p${Date.now()}`, de: "cliente", texto: t, creado_en: new Date().toISOString(), pendiente: true }
        setMensajes((m) => [...m, temporal])
        setTexto("")
        try {
            const r = await ChatEnviar(chat.id, chat.token, t)
            if (!r?.success) throw Object.assign(new Error("x"), { response: { data: r } })
            await cargar(false)
        } catch (err) {
            setMensajes((m) => m.filter((x) => x.id !== temporal.id))
            setTexto(t)
            setError(sinConexionChat(err) ? "Sin conexión: tu mensaje no se envió. Inténtalo de nuevo." : mensajeChat(err, "No pudimos enviar tu mensaje."))
        } finally {
            setEnviando(false)
            campoRef.current?.focus()
        }
    }

    const alTeclear = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar() } }

    const recuperar = async (e) => {
        e.preventDefault()
        if (enviando) return
        const dato = rec.dato.trim()
        if (!rec.codigo.trim() || !dato) return setError("Escribe el código de tu ticket y tu celular, cédula o correo.")
        setError(""); setEnviando(true)
        try {
            const cuerpo = { codigo: rec.codigo.trim() }
            // Con @ es el correo; si no, se prueba como celular y como cédula (el servidor acepta si coincide alguno con el ticket)
            if (dato.includes("@")) cuerpo.email = dato
            else { cuerpo.telefono = dato; cuerpo.cedula = dato }
            const r = await ChatRecuperar(cuerpo)
            if (!r?.success) { setError(r?.message || "No encontramos un ticket con esos datos."); return }
            const nuevo = { id: r.id, codigo: r.codigo, token: r.token }
            guardarChat(nuevo); setMensajes([]); ultimoId.current = 0
            setChat(nuevo); setVista("chat"); setRec({ codigo: "", dato: "" })
        } catch (err) {
            setError(sinConexionChat(err) ? "Sin conexión. Revisa tu internet e inténtalo de nuevo." : mensajeChat(err, "No encontramos un ticket con esos datos."))
        } finally {
            setEnviando(false)
        }
    }

    const nuevaConversacion = () => {
        olvidarChat(); setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setSinLeer(0); setError(""); setVista("inicio")
    }

    /* ---------- vista ---------- */
    const terminado = ticket && (ticket.estado === "Resuelto" || ticket.estado === "Cerrado")
    const lista = useMemo(() => {
        const salida = []
        let ultimoDia = ""
        for (const m of mensajes) {
            const d = claveDia(m.creado_en)
            if (d && d !== ultimoDia) { salida.push({ separador: true, clave: `d-${d}`, texto: dia(m.creado_en) }); ultimoDia = d }
            salida.push(m)
        }
        return salida
    }, [mensajes])

    if (oculto) return null

    return (
        <>
            {!abierto && vistaPrevia && (
                <button type="button" className="tkc-previa" onClick={abrir} style={alturaCookies ? { bottom: alturaCookies + 14 } : undefined}>
                    <strong>Soporte T-ickets</strong>
                    <span>{vistaPrevia.texto.length > 90 ? `${vistaPrevia.texto.slice(0, 89)}…` : vistaPrevia.texto}</span>
                </button>
            )}
            {!abierto && globo && !chat && (
                <button type="button" className="tkc-globo" onClick={abrir} style={alturaCookies ? { bottom: alturaCookies + 14 } : undefined}>¿Necesitas ayuda? Escríbenos 👋</button>
            )}
            {!abierto && (
                <button type="button" className="tkc-fab" onClick={abrir} aria-label={sinLeer ? `Abrir chat de soporte, ${sinLeer} mensaje(s) nuevo(s)` : "Abrir chat de soporte"} title="Soporte T-ickets" style={alturaCookies ? { bottom: alturaCookies } : undefined}>
                    <IconoSoporte />
                    {sinLeer > 0 && <span className="tkc-badge" aria-hidden="true">{sinLeer > 9 ? "9+" : sinLeer}</span>}
                </button>
            )}

            {abierto && (
                <section className="tkc-panel" role="dialog" aria-label="Chat de soporte de T-ickets">
                    <header className="tkc-cabecera">
                        <div className="tkc-cab-icono"><IconoSoporte /></div>
                        <div className="tkc-cab-texto">
                            <strong>Soporte T-ickets</strong>
                            <span>{vista === "chat" && ticket ? `${ticket.operador ? `Te atiende ${ticket.operador} · ` : ""}Ticket ${ticket.codigo || chat?.codigo} · ${ticket.estado}` : "Te respondemos lo antes posible"}</span>
                        </div>
                        <button type="button" className="tkc-cerrar" onClick={cerrar} aria-label="Minimizar el chat">&times;</button>
                    </header>

                    {error && <div className="tkc-error" role="alert">{error}</div>}

                    {vista === "inicio" && (
                        <form className="tkc-cuerpo tkc-form" onSubmit={iniciar} noValidate>
                            <p className="tkc-intro">Cuéntanos qué pasó y abrimos un ticket. Te contestamos aquí mismo.</p>
                            <label>Tu nombre<input value={form.nombre} onChange={cambiar("nombre")} maxLength={120} autoComplete="name" placeholder="Nombre y apellido" /></label>
                            <div className="tkc-fila">
                                <label>Correo<input type="email" value={form.email} onChange={cambiar("email")} maxLength={150} autoComplete="email" inputMode="email" placeholder="tucorreo@mail.com" /></label>
                                <label>Celular<input type="tel" value={form.telefono} onChange={cambiar("telefono")} maxLength={15} autoComplete="tel" inputMode="tel" placeholder="09XXXXXXXX" /></label>
                            </div>
                            <small className="tkc-ayuda">Con el correo <b>o</b> el celular basta.</small>
                            <div className="tkc-fila">
                                <label>Tema<select value={form.categoria} onChange={cambiar("categoria")}>{CATEGORIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
                                <label>Cédula (opcional)<input value={form.cedula} onChange={cambiar("cedula")} maxLength={20} inputMode="numeric" placeholder="Si es por una compra" /></label>
                            </div>
                            <label>¿En qué te ayudamos?<textarea rows={3} value={form.mensaje} onChange={cambiar("mensaje")} maxLength={1500} placeholder="Ej.: Pagué mis entradas y no me llegaron al correo." /></label>
                            <button type="submit" className="tkc-boton" disabled={enviando}>{enviando ? "Abriendo…" : "Iniciar chat"}</button>
                            <div className="tkc-enlaces">
                                <button type="button" className="tkc-link" onClick={() => { setError(""); setVista("recuperar") }}>Ya tengo un ticket</button>
                                <a className="tkc-link" href={WHATSAPP} target="_blank" rel="noopener noreferrer">Prefiero WhatsApp</a>
                            </div>
                        </form>
                    )}

                    {vista === "recuperar" && (
                        <form className="tkc-cuerpo tkc-form" onSubmit={recuperar} noValidate>
                            <p className="tkc-intro">Escribe el código de tu ticket (ejemplo: <b>TS00012</b>) y el celular, la cédula o el correo con el que lo abriste.</p>
                            <label>Código del ticket<input value={rec.codigo} onChange={(e) => setRec({ ...rec, codigo: e.target.value })} maxLength={12} placeholder="TS00012" autoCapitalize="characters" /></label>
                            <label>Celular, cédula o correo<input value={rec.dato} onChange={(e) => setRec({ ...rec, dato: e.target.value })} maxLength={150} placeholder="09XXXXXXXX, cédula o correo" /></label>
                            <button type="submit" className="tkc-boton" disabled={enviando}>{enviando ? "Buscando…" : "Abrir mi conversación"}</button>
                            <div className="tkc-enlaces"><button type="button" className="tkc-link" onClick={() => { setError(""); setVista(chat ? "chat" : "inicio") }}>Volver</button></div>
                        </form>
                    )}

                    {vista === "chat" && (
                        <>
                            {sinConexion && <div className="tkc-aviso">Sin conexión. Seguimos intentando…</div>}
                            <div className="tkc-mensajes" aria-live="polite">
                                {cargandoChat && !mensajes.length && <div className="tkc-vacio">Cargando tu conversación…</div>}
                                {ticket && ticket.estado_texto && !terminado && <div className="tkc-estado">{ticket.estado_texto}</div>}
                                {lista.map((m) => m.separador
                                    ? <div key={m.clave} className="tkc-dia">{m.texto}</div>
                                    : (
                                        <div key={`${m.de}-${m.id}`} className={`tkc-burbuja ${m.de === "cliente" ? "tkc-yo" : "tkc-ellos"} ${m.pendiente ? "tkc-pendiente" : ""}`}>
                                            {m.de === "equipo" && <span className="tkc-autor">{m.autor || "Soporte T-ickets"}</span>}
                                            <p>{m.texto}</p>
                                            <time>{m.pendiente ? "Enviando…" : hora(m.creado_en)}</time>
                                        </div>
                                    ))}
                                {terminado && (
                                    <div className="tkc-resuelto">
                                        ✅ {ticket.estado === "Cerrado" ? "Este ticket está cerrado." : "Este caso fue marcado como resuelto."} Si necesitas algo más, escribe abajo y lo reabrimos.
                                    </div>
                                )}
                                <div ref={finRef} />
                            </div>
                            <form className="tkc-redactar" onSubmit={enviar}>
                                <textarea ref={campoRef} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={alTeclear} maxLength={1000} placeholder="Escribe tu mensaje…" aria-label="Escribe tu mensaje" />
                                <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar mensaje"><IconoEnviar /></button>
                            </form>
                            <div className="tkc-pie">
                                <span>Ticket {ticket?.codigo || chat?.codigo}: guárdalo para consultar tu caso.</span>
                                <button type="button" className="tkc-link" onClick={nuevaConversacion}>Nuevo ticket</button>
                            </div>
                        </>
                    )}
                </section>
            )}
        </>
    )
}
