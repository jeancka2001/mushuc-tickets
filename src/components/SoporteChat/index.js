import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { setModal } from "StoreRedux/Slice/SuscritorSlice"
import { getCliente } from "utils/DatosUsuarioLocalStorag"
import {
    ChatEnviar, ChatIniciar, ChatMensajes, ChatPendientes, ChatRecuperar, ChatResumen, guardarChat, leerChats, marcarVisto, mensajeChat, olvidarChat, sinConexionChat,
} from "utils/SoporteChatQuery"
import { sonidoAviso } from "utils/ChatsQuery"
import AsistenteChat from "./AsistenteChat"
import AvisoRespuestas from "./AvisoRespuestas"
import "./soporteChat.css"
import { compraDelEnlace } from "./enlacesChat"

/* Botón flotante de soporte (como el de WhatsApp) + chat con el equipo, en la página pública.
   - El cliente abre un ticket escribiendo su problema; el equipo le responde desde Admin > Soporte (respuesta "visible para el cliente")
     y el cliente ve la respuesta aquí mismo, sin recargar (se consulta cada pocos segundos).
   - Sin cuenta: la conversación se liga a su navegador con una clave secreta; en otro equipo se recupera con el código del ticket + celular, cédula o correo.
   - No aparece en el panel de administración ni en el login. */

const OCULTAR = [/^\/admin(\/|$)/, /^\/auth(\/|$)/, /^\/encuesta(\/|$)/]
const CATEGORIAS = [["pago", "Pago o compra"], ["boletos", "Boletos / entradas"], ["evento", "Un evento"], ["otro", "Otro tema"]]
const CADA_ABIERTO_MS = 5000
const CADA_CERRADO_MS = 30000
const CADA_LISTA_MS = 10000
const AVISO_PACIENCIA = "La lectura y respuesta de tu chat dependen de la disponibilidad del personal. Ten paciencia: te contestamos en cuanto nos sea posible."
const MAX_ABIERTOS = 5
const MAX_FOTO_MB = 8
const DIAS_AVISO = 7
// Un mensaje del equipo sin leer y de hace poco (p. ej. el aviso de pago aprobado o de devolucion, que llega ya "Resuelto")
const esNovedad = (c, x) => !!x && x.ultimo_equipo_id > (c.visto || 0) && Date.now() - new Date(x.ultimo_en).getTime() < DIAS_AVISO * 86400000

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

/* Los https:// dentro de un mensaje se vuelven enlaces (los avisos de pago aprobado traen el de Mis compras y el de elegir asientos).
   El de Mis compras de este mismo sitio (/?compra=ID) se abre aqui mismo con abrirCompra: en otra pestaña no hay sesion. */
const enlazar = (texto, abrirCompra) => String(texto || "").split(/(https:\/\/[^\s]+)/g).map((t, i) => {
    if (!/^https:\/\//.test(t)) return t
    const visible = t.replace(/^https:\/\//, "")
    const compra = abrirCompra ? compraDelEnlace(t) : null
    return compra
        ? <a key={i} href={t} onClick={(e) => { e.preventDefault(); abrirCompra(compra) }}>{visible}</a>
        : <a key={i} href={t} target="_blank" rel="noopener noreferrer">{visible}</a>
})

const IconoSoporte = () => (
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 13v-2a8 8 0 0 1 16 0v2" />
        <rect x="3" y="12.5" width="4" height="6" rx="1.6" />
        <rect x="17" y="12.5" width="4" height="6" rx="1.6" />
        <path d="M19 18.5c0 1.9-1.8 3-4.5 3H12" />
    </svg>
)
const IconoAtras = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
)
const IconoClip = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" /></svg>
)
const IconoEnviar = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12 3.5 13.9z" /></svg>
)

const sesionActual = () => {
    const c = getCliente()
    return c && c.cedula ? { cedula: String(c.cedula), nombre: c.name || "", email: c.email || "", telefono: c.telefono || c.whatsapp || "" } : null
}
const cuando = (v) => {
    const d = v ? new Date(v) : null
    if (!d || Number.isNaN(d.getTime())) return ""
    const hoyClave = new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" })
    return claveDia(v) === hoyClave ? hora(v) : d.toLocaleDateString("es-EC", { timeZone: "America/Guayaquil", day: "numeric", month: "short" })
}

export default function SoporteChat() {
    const { pathname } = useLocation()
    const navegar = useNavigate()
    const despachar = useDispatch()
    const loginRedux = useSelector((st) => st.SuscritorSlice.login) // al iniciar/cerrar sesion se vuelve a evaluar la cuenta
    const oculto = OCULTAR.some((r) => r.test(pathname))

    const [abierto, setAbierto] = useState(false)
    const [vista, setVista] = useState("asistente") // asistente | lista | nuevo | chat | recuperar
    const [pantalla, setPantalla] = useState("menu") // dentro del asistente: menu | eventos | compras
    const [foto, setFoto] = useState(null) // { archivo, vista }: imagen elegida, todavía sin enviar
    const [ampliada, setAmpliada] = useState("")
    const fotoRef = useRef(null)
    const [sesion, setSesion] = useState(() => sesionActual())
    const [chats, setChats] = useState(() => { const s = sesionActual(); return s ? leerChats(s.cedula) : [] })
    const [resumen, setResumen] = useState({}) // id -> datos del servidor
    const [chat, setChat] = useState(null) // chat abierto: { id, codigo, token }
    const [ticket, setTicket] = useState(null)
    const [mensajes, setMensajes] = useState([])
    const [error, setError] = useState("")
    const [sinConexion, setSinConexion] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [cargandoChat, setCargandoChat] = useState(false)
    const [globo, setGlobo] = useState(false)
    const [vistaPrevia, setVistaPrevia] = useState(null)
    const tituloOriginal = useRef("")
    const [alturaCookies, setAlturaCookies] = useState(0)
    const [texto, setTexto] = useState("")
    const [form, setForm] = useState({ categoria: "pago", mensaje: "" })
    const [rec, setRec] = useState({ codigo: "", dato: "" })
    const [verResueltos, setVerResueltos] = useState(false)

    const finRef = useRef(null)
    const campoRef = useRef(null)
    const ultimoId = useRef(0)
    const abiertoRef = useRef(false)
    abiertoRef.current = abierto
    const chatRef = useRef(null)
    chatRef.current = chat
    const notificado = useRef({}) // id -> ultimo mensaje del equipo ya avisado (para no repetir el aviso)

    /* ---------- sesión: se reevalúa al iniciar/cerrar sesión y al abrir el chat ---------- */
    const refrescarSesion = useCallback(() => {
        const s = sesionActual()
        setSesion((previa) => (previa?.cedula === s?.cedula && previa?.email === s?.email ? previa : s))
        return s
    }, [])
    useEffect(() => { refrescarSesion() }, [loginRedux, pathname, refrescarSesion])
    useEffect(() => {
        setChats(sesion ? leerChats(sesion.cedula) : [])
        setResumen({}); notificado.current = {}
        setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setVista("asistente"); setPantalla("menu"); setVistaPrevia(null)
    }, [sesion?.cedula]) // eslint-disable-line

    /* Chats que el equipo abrió con esta cuenta: este navegador no los tiene, se piden al iniciar sesión (y cada tanto) y se guardan */
    useEffect(() => {
        if (oculto || !sesion?.cedula) return undefined
        let vigente = true
        const traer = async () => {
            try {
                const r = await ChatPendientes({ cedula: sesion.cedula, email: sesion.email || "", telefono: sesion.telefono || "" })
                if (!vigente || !r?.success || !Array.isArray(r.chats)) return
                const tengo = new Set(leerChats(sesion.cedula).map((c) => String(c.id)))
                const nuevos = r.chats.filter((c) => !tengo.has(String(c.id)))
                if (!nuevos.length) return
                nuevos.forEach((c) => guardarChat({ id: c.id, codigo: c.codigo, token: c.token, visto: 0 }, sesion.cedula))
                setChats(leerChats(sesion.cedula))
            } catch (_e) { /* sin conexion: se reintenta */ }
        }
        traer()
        const t = setInterval(() => { if (document.visibilityState === "visible") traer() }, 60000)
        return () => { vigente = false; clearInterval(t) }
    }, [oculto, sesion?.cedula, sesion?.email, sesion?.telefono]) // eslint-disable-line

    const claveChats = chats.map((c) => c.id).join(",")

    /* ---------- resumen de todos los chats (lista, punto de "respuesta nueva", aviso con el panel cerrado) ---------- */
    const traerResumen = useCallback(async () => {
        const mios = sesion ? leerChats(sesion.cedula) : []
        if (!mios.length) return
        try {
            const r = await ChatResumen(mios)
            setSinConexion(false)
            if (!r?.success) return
            const porId = {}
            const invalidos = []
            ;(r.chats || []).forEach((c) => { if (c.valido) porId[c.id] = c; else invalidos.push(c.id) })
            invalidos.forEach((id) => olvidarChat(id))
            if (invalidos.length) setChats(leerChats(sesion.cedula))
            setResumen(porId)
            // Aviso de respuesta nueva: solo de chats que no estoy leyendo ahora mismo
            const actual = chatRef.current && abiertoRef.current ? String(chatRef.current.id) : ""
            let nuevo = null
            mios.forEach((c) => {
                const x = porId[c.id]
                if (!x) return
                const previo = notificado.current[c.id]
                notificado.current[c.id] = Math.max(x.ultimo_equipo_id, previo || 0)
                if (previo === undefined) { // primera lectura: solo se muestra (sin sonido) lo reciente que sigue sin leer
                    if (esNovedad(c, x) && String(c.id) !== actual && !abiertoRef.current) setVistaPrevia({ id: c.id, texto: x.ultimo_texto || "Tienes un aviso nuevo" })
                    return
                }
                if (x.ultimo_equipo_id > Math.max(previo, c.visto || 0) && String(c.id) !== actual) nuevo = { ...x, id: c.id }
            })
            if (nuevo) {
                if (!abiertoRef.current) setVistaPrevia({ id: nuevo.id, texto: nuevo.ultimo_texto || "Tienes una respuesta nueva" })
                if (!abiertoRef.current || document.hidden) {
                    sonidoAviso()
                    if (document.hidden) { tituloOriginal.current = tituloOriginal.current || document.title; document.title = `💬 Soporte te respondió · ${tituloOriginal.current}` }
                }
            }
        } catch (err) {
            if (sinConexionChat(err)) setSinConexion(true)
        }
    }, [sesion])

    useEffect(() => {
        if (oculto || !sesion || !claveChats) return undefined
        traerResumen()
        const t = setInterval(() => { if (document.visibilityState === "visible") traerResumen() }, abierto && vista === "lista" ? CADA_LISTA_MS : CADA_CERRADO_MS)
        return () => clearInterval(t)
    }, [oculto, sesion, claveChats, abierto, vista, traerResumen])

    /* ---------- conversación abierta ---------- */
    const cargar = useCallback(async (completo = false) => {
        if (!chat) return
        try {
            const r = await ChatMensajes(chat.id, chat.token, completo ? 0 : ultimoId.current)
            setSinConexion(false)
            if (!r?.success) return
            setTicket(r.ticket || null)
            const nuevos = Array.isArray(r.mensajes) ? r.mensajes : []
            if (!nuevos.length && !completo) return
            if (!completo && document.hidden && nuevos.some((m) => m.de === "equipo")) {
                sonidoAviso()
                tituloOriginal.current = tituloOriginal.current || document.title
                document.title = `💬 Soporte te respondió · ${tituloOriginal.current}`
            }
            setMensajes((previos) => {
                const base = completo ? [] : previos.filter((m) => !m.pendiente)
                const vistos = new Set(base.map((m) => `${m.de}-${m.id}`))
                return [...base, ...nuevos.filter((m) => !vistos.has(`${m.de}-${m.id}`))]
            })
            ultimoId.current = nuevos.reduce((a, m) => Math.max(a, Number(m.id) || 0), completo ? 0 : ultimoId.current)
        } catch (err) {
            if (err?.response?.status === 404) {
                olvidarChat(chat.id); setChats(sesion ? leerChats(sesion.cedula) : []); setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setVista("lista")
                setError("No encontramos esa conversación; la quitamos de tu lista.")
            } else if (sinConexionChat(err)) {
                setSinConexion(true)
            }
        }
    }, [chat, sesion])

    useEffect(() => {
        if (!chat || oculto) return undefined
        let vigente = true
        setCargandoChat(true); setMensajes([]); ultimoId.current = 0
        cargar(true).finally(() => { if (vigente) setCargandoChat(false) })
        return () => { vigente = false }
    }, [chat?.id, oculto]) // eslint-disable-line

    useEffect(() => {
        if (!chat || oculto || !abierto || vista !== "chat") return undefined
        const t = setInterval(() => { if (document.visibilityState === "visible") cargar(false) }, CADA_ABIERTO_MS)
        return () => clearInterval(t)
    }, [chat, oculto, abierto, vista, cargar])

    // Lo que se ve en pantalla cuenta como leído (quita el punto de "respuesta nueva" de la lista)
    useEffect(() => {
        if (!chat || !abierto || vista !== "chat") return
        const maximo = mensajes.reduce((a, m) => (m.de === "equipo" ? Math.max(a, Number(m.id) || 0) : a), 0)
        if (maximo) { marcarVisto(chat.id, maximo); setChats((cs) => cs.map((c) => (String(c.id) === String(chat.id) ? { ...c, visto: Math.max(c.visto || 0, maximo) } : c))) }
    }, [mensajes, chat, abierto, vista])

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

    useEffect(() => {
        const restaurar = () => { if (!document.hidden && tituloOriginal.current) { document.title = tituloOriginal.current; tituloOriginal.current = "" } }
        document.addEventListener("visibilitychange", restaurar)
        window.addEventListener("focus", restaurar)
        return () => { document.removeEventListener("visibilitychange", restaurar); window.removeEventListener("focus", restaurar) }
    }, [])

    // Globo "¿Necesitas ayuda?" una sola vez por sesión (solo si no tiene chats)
    useEffect(() => {
        if (oculto) return undefined
        let visto = false
        try { visto = sessionStorage.getItem("tickets_soporte_globo") === "1" } catch (_e) { visto = false }
        if (visto || claveChats) return undefined
        const a = setTimeout(() => { setGlobo(true); try { sessionStorage.setItem("tickets_soporte_globo", "1") } catch (_e) { /* nada */ } }, 6000)
        const b = setTimeout(() => setGlobo(false), 15000)
        return () => { clearTimeout(a); clearTimeout(b) }
    }, [oculto, claveChats])

    useEffect(() => { if (abierto && vista === "chat") finRef.current?.scrollIntoView({ block: "end" }) }, [mensajes, abierto, vista])
    useEffect(() => {
        if (!abierto) return undefined
        const alTeclear = (e) => { if (e.key === "Escape") setAbierto(false) }
        window.addEventListener("keydown", alTeclear)
        return () => window.removeEventListener("keydown", alTeclear)
    }, [abierto])

    /* ---------- derivados ---------- */
    const sinLeerDe = (c) => { const x = resumen[c.id]; return !!x && x.ultimo_equipo_id > (c.visto || 0) }
    const sinLeer = chats.filter(sinLeerDe).length
    const terminado = (x) => x && (x.estado === "Resuelto" || x.estado === "Cerrado")
    // Arriba: los abiertos y los avisos recientes sin leer (aunque ya vengan resueltos)
    const pendientes = chats.filter((c) => !terminado(resumen[c.id]) || esNovedad(c, resumen[c.id]))
    const resueltos = chats.filter((c) => !pendientes.includes(c))
    const cuentaAbiertos = chats.filter((c) => !terminado(resumen[c.id])).length

    const abrir = () => {
        const s = refrescarSesion()
        setAbierto(true); setVistaPrevia(null); setGlobo(false); setError("")
        if (s) { setChats(leerChats(s.cedula)); traerResumen() }
        if (!chat) { setVista("asistente"); setPantalla("menu") }
    }
    const cerrar = () => setAbierto(false)

    const iniciarSesion = () => {
        setAbierto(false)
        if (pathname !== "/") navegar("/")
        setTimeout(() => despachar(setModal({ nombre: "loginpage", estado: null })), pathname !== "/" ? 500 : 0)
    }

    // Asistente -> formulario de un chat con asesor (con el tema y el texto ya llenos) o login si no hay sesión
    const hablarConAsesor = (categoria, mensaje) => {
        setError("")
        if (!sesion) { iniciarSesion(); return }
        setForm({ categoria, mensaje }); setVista("nuevo")
    }
    // Asistente -> "Mis compras" del panel (con una compra abierta si se pidió una)
    const verMisCompras = (id) => {
        setAbierto(false)
        try { if (id) sessionStorage.setItem("tk_compra", String(id)) } catch (_e) { /* nada */ }
        const lanzar = () => window.dispatchEvent(new CustomEvent("tk-abrir-tickets", { detail: { compra: id || 0 } }))
        if (pathname !== "/") { navegar("/"); setTimeout(lanzar, 900) } else lanzar()
    }
    // "Soporte" del menu y del pie de la pagina: abre la lista de sus tickets (o pide iniciar sesion)
    useEffect(() => {
        const alAbrirSoporte = () => {
            const s = sesionActual()
            setAbierto(true); setVistaPrevia(null); setGlobo(false); setError("")
            if (s) { setChats(leerChats(s.cedula)); setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setVista("lista") }
            else { setVista("asistente"); setPantalla("menu") }
        }
        window.addEventListener("tk-abrir-soporte", alAbrirSoporte)
        return () => window.removeEventListener("tk-abrir-soporte", alAbrirSoporte)
    }, [])
    // "Preguntar a soporte" desde el detalle de una compra
    useEffect(() => {
        const alPreguntar = (e) => {
            const id = e?.detail?.id
            const s = sesionActual()
            if (!s) return
            setAbierto(true); setVistaPrevia(null); setGlobo(false); setError("")
            setForm({ categoria: "pago", mensaje: `Hola, tengo una consulta sobre mi compra #${id}.` }); setVista("nuevo")
        }
        window.addEventListener("tk-chat-compra", alPreguntar)
        return () => window.removeEventListener("tk-chat-compra", alPreguntar)
    }, [])

    const abrirChat = (c) => { setError(""); setChat({ id: c.id, codigo: c.codigo, token: c.token }); setTicket(null); setVista("chat") }

    // Se llego tocando la notificacion de una respuesta (/?soporte=ID): se abre esa conversacion
    const porAbrir = useRef(new URLSearchParams(window.location.search).get("soporte"))
    useEffect(() => {
        if (oculto || !porAbrir.current || !sesion) return
        const c = leerChats(sesion.cedula).find((x) => String(x.id) === String(porAbrir.current))
        if (c) { porAbrir.current = null; setAbierto(true); setVistaPrevia(null); abrirChat(c) }
        // si este navegador aun no tiene ese chat, se vuelve a intentar cuando lleguen los pendientes
    }, [oculto, sesion, claveChats]) // eslint-disable-line
    // Tocar el aviso emergente abre directamente esa conversacion
    const abrirAviso = () => {
        const c = chats.find((x) => String(x.id) === String(vistaPrevia?.id)) || (sesion ? leerChats(sesion.cedula).find((x) => String(x.id) === String(vistaPrevia?.id)) : null)
        abrir()
        if (c) abrirChat(c)
    }
    const volverALista = () => { setError(""); setChat(null); setTicket(null); setMensajes([]); ultimoId.current = 0; setVista("lista"); traerResumen() }

    /* ---------- acciones ---------- */
    const iniciar = async (e) => {
        e.preventDefault()
        if (enviando || !sesion) return
        const mensaje = form.mensaje.trim()
        if (mensaje.length < 5) return setError("Cuéntanos con un poco más de detalle qué pasó.")
        setError(""); setEnviando(true)
        try {
            const r = await ChatIniciar({ cedula: sesion.cedula, nombre: sesion.nombre, email: sesion.email, telefono: String(sesion.telefono || "").replace(/\D/g, ""), categoria: form.categoria, mensaje })
            if (!r?.success) { setError(r?.message || "No pudimos abrir el chat. Inténtalo de nuevo."); return }
            const nuevo = { id: r.id, codigo: r.codigo, token: r.token }
            guardarChat(nuevo, sesion.cedula)
            setChats(leerChats(sesion.cedula))
            setForm((f) => ({ ...f, mensaje: "" }))
            abrirChat(nuevo)
        } catch (err) {
            if (err?.response?.data?.requiere_sesion) { setError(err.response.data.message); return }
            setError(sinConexionChat(err) ? "Sin conexión. Revisa tu internet e inténtalo de nuevo." : mensajeChat(err, "No pudimos abrir el chat. Inténtalo de nuevo."))
        } finally {
            setEnviando(false)
        }
    }

    const elegirFoto = (e) => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ""
        if (!f) return
        if (!/^image\//.test(f.type)) return setError("Solo se pueden enviar imágenes (JPG, PNG o WebP).")
        if (f.size > MAX_FOTO_MB * 1024 * 1024) return setError(`La imagen pesa más de ${MAX_FOTO_MB} MB. Elige una más liviana.`)
        setError("")
        if (foto?.vista) URL.revokeObjectURL(foto.vista)
        setFoto({ archivo: f, vista: URL.createObjectURL(f) })
    }
    const quitarFoto = () => { if (foto?.vista) URL.revokeObjectURL(foto.vista); setFoto(null) }

    const enviar = async (e) => {
        e?.preventDefault()
        const t = texto.trim()
        if ((!t && !foto) || enviando || !chat) return
        setError(""); setEnviando(true)
        const fotoEnvio = foto
        const temporal = { id: `p${Date.now()}`, de: "cliente", texto: t, imagen: fotoEnvio?.vista || null, creado_en: new Date().toISOString(), pendiente: true }
        setMensajes((m) => [...m, temporal])
        setTexto(""); setFoto(null)
        try {
            let url = ""
            if (fotoEnvio) {
                // El servidor de imágenes es el mismo de los comprobantes; se reduce el tamaño antes de subirla
                const { Obtenerlinkimagen } = await import("utils/Querypanel")
                url = await Obtenerlinkimagen(fotoEnvio.archivo, { comprimir: true, maxAncho: 1600, calidad: 0.82 })
                if (!url) throw Object.assign(new Error("x"), { response: { data: { message: "No pudimos subir la imagen. Inténtalo de nuevo." } } })
            }
            const r = await ChatEnviar(chat.id, chat.token, t, url)
            if (!r?.success) throw Object.assign(new Error("x"), { response: { data: r } })
            if (fotoEnvio?.vista) URL.revokeObjectURL(fotoEnvio.vista)
            await cargar(false)
        } catch (err) {
            setMensajes((m) => m.filter((x) => x.id !== temporal.id))
            setTexto(t); if (fotoEnvio) setFoto(fotoEnvio)
            setError(sinConexionChat(err) ? "Sin conexión: tu mensaje no se envió. Inténtalo de nuevo." : mensajeChat(err, "No pudimos enviar tu mensaje."))
        } finally {
            setEnviando(false)
            campoRef.current?.focus()
        }
    }

    const alTeclear = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar() } }

    const recuperar = async (e) => {
        e.preventDefault()
        if (enviando || !sesion) return
        const dato = rec.dato.trim()
        if (!rec.codigo.trim() || !dato) return setError("Escribe el código de tu ticket y tu celular, cédula o correo.")
        setError(""); setEnviando(true)
        try {
            const cuerpo = { codigo: rec.codigo.trim() }
            if (dato.includes("@")) cuerpo.email = dato
            else { cuerpo.telefono = dato; cuerpo.cedula = dato }
            const r = await ChatRecuperar(cuerpo)
            if (!r?.success) { setError(r?.message || "No encontramos un ticket con esos datos."); return }
            const nuevo = { id: r.id, codigo: r.codigo, token: r.token }
            guardarChat(nuevo, sesion.cedula); setChats(leerChats(sesion.cedula)); setRec({ codigo: "", dato: "" })
            abrirChat(nuevo)
        } catch (err) {
            setError(sinConexionChat(err) ? "Sin conexión. Revisa tu internet e inténtalo de nuevo." : mensajeChat(err, "No encontramos un ticket con esos datos."))
        } finally {
            setEnviando(false)
        }
    }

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

    const tarjeta = (c) => {
        const x = resumen[c.id]
        const nuevoMsj = sinLeerDe(c)
        return (
            <li key={c.id}>
                <button type="button" className={`tkc-item ${nuevoMsj ? "tkc-item-nuevo" : ""}`} onClick={() => abrirChat(c)}>
                    <span className="tkc-item-cab">
                        <strong>{x?.categoria || "Chat de soporte"}</strong>
                        <em className={`tkc-etq tkc-etq-${terminado(x) ? "fin" : x?.estado === "En proceso" ? "proc" : "ab"}`}>{x ? x.estado : "…"}</em>
                    </span>
                    <span className="tkc-item-msj">{x ? `${x.ultimo_de === "equipo" ? "Soporte: " : "Tú: "}${x.ultimo_texto}` : "Cargando…"}</span>
                    <span className="tkc-item-pie">
                        <span>{c.codigo}{x?.operador ? ` · Te atiende ${x.operador}` : x ? " · Esperando atención" : ""}</span>
                        <span>{x ? cuando(x.ultimo_en) : ""}</span>
                    </span>
                    {nuevoMsj && <span className="tkc-punto" aria-label="Respuesta nueva" />}
                </button>
            </li>
        )
    }

    const subtitulo = () => {
        if (vista === "asistente") return pantalla === "eventos" ? "Eventos a la venta" : pantalla === "compras" ? "Mis compras" : pantalla === "faq" ? "Preguntas frecuentes" : "Asistente Mushuc Ticket"
        if (!sesion) return "Inicia sesión para chatear"
        if (vista === "chat" && ticket) return `${ticket.operador ? `Te atiende ${ticket.operador} · ` : ""}Ticket ${ticket.codigo || chat?.codigo} · ${ticket.estado}`
        if (vista === "nuevo") return "Nuevo chat"
        if (vista === "recuperar") return "Buscar un ticket"
        return cuentaAbiertos ? `${cuentaAbiertos} chat${cuentaAbiertos === 1 ? "" : "s"} abierto${cuentaAbiertos === 1 ? "" : "s"}` : "Te respondemos lo antes posible"
    }

    return (
        <>
            {!abierto && vistaPrevia && (
                <button type="button" className="tkc-previa" onClick={abrirAviso} style={alturaCookies ? { bottom: alturaCookies + 26 } : undefined}>
                    <strong>Soporte Mushuc Ticket</strong>
                    <span>{vistaPrevia.texto.length > 90 ? `${vistaPrevia.texto.slice(0, 89)}…` : vistaPrevia.texto}</span>
                </button>
            )}
            {!abierto && globo && !claveChats && (
                <button type="button" className="tkc-globo" onClick={abrir} style={alturaCookies ? { bottom: alturaCookies + 26 } : undefined}>¿Necesitas ayuda? Escríbenos 👋</button>
            )}
            {!abierto && (
                <button type="button" className="tkc-fab" onClick={abrir} aria-label={sinLeer ? `Abrir chat de soporte, ${sinLeer} chat(s) con respuesta nueva` : "Abrir chat de soporte"} title="Soporte Mushuc Ticket" style={alturaCookies ? { bottom: alturaCookies + 12 } : undefined}>
                    <IconoSoporte />
                    {sinLeer > 0 && <span className="tkc-badge" aria-hidden="true">{sinLeer > 9 ? "9+" : sinLeer}</span>}
                </button>
            )}

            {abierto && (
                <section className="tkc-panel" role="dialog" aria-label="Chat de soporte de Mushuc Ticket">
                    <header className="tkc-cabecera">
                        {!(vista === "asistente" && pantalla === "menu") && (sesion || vista === "asistente") ? (
                            <button type="button" className="tkc-atras" aria-label="Volver" onClick={() => {
                                setError("")
                                if (vista === "chat") volverALista()
                                else if (vista === "asistente") setPantalla("menu")
                                else if (vista === "lista") { setVista("asistente"); setPantalla("menu") }
                                else setVista("lista")
                            }}><IconoAtras /></button>
                        ) : (
                            <div className="tkc-cab-icono"><IconoSoporte /></div>
                        )}
                        <div className="tkc-cab-texto">
                            <strong>Soporte Mushuc Ticket</strong>
                            <span>{subtitulo()}</span>
                        </div>
                        <button type="button" className="tkc-cerrar" onClick={cerrar} aria-label="Minimizar el chat">&times;</button>
                    </header>

                    {error && <div className="tkc-error" role="alert">{error}</div>}
                    {sinConexion && vista !== "chat" && <div className="tkc-aviso">Sin conexión. Seguimos intentando…</div>}

                    {vista === "asistente" && (
                        <div className="tkc-cuerpo tkc-asistente">
                            <AsistenteChat sesion={sesion} pantalla={pantalla} setPantalla={setPantalla} onAsesor={hablarConAsesor} onLogin={iniciarSesion} onCompras={verMisCompras}
                                chats={{ cuenta: chats.length, sinLeer }} onChats={() => { setError(""); setVista("lista") }} />
                        </div>
                    )}

                    {!sesion && vista !== "asistente" && (
                        <div className="tkc-cuerpo tkc-sesion">
                            <div className="tkc-sesion-icono"><IconoSoporte /></div>
                            <h3>Inicia sesión para chatear</h3>
                            <p>Para atenderte mejor y mantener tus conversaciones juntas, el chat con soporte es solo para clientes con sesión iniciada.</p>
                            <button type="button" className="tkc-boton" onClick={iniciarSesion}>Iniciar sesión</button>
                            <button type="button" className="tkc-link" onClick={() => { setVista("asistente"); setPantalla("eventos") }}>Ver los eventos a la venta</button>
                        </div>
                    )}

                    {sesion && vista === "lista" && (
                        <div className="tkc-cuerpo tkc-listado">
                            <p className="tkc-paciencia">{AVISO_PACIENCIA}</p>
                            {!chats.length && <div className="tkc-vacio-grande"><strong>Aún no tienes chats</strong><span>Abre uno y te respondemos aquí mismo.</span></div>}
                            {pendientes.length > 0 && <h4 className="tkc-titulo-lista">Pendientes y avisos ({pendientes.length})</h4>}
                            <ul className="tkc-items">{pendientes.map(tarjeta)}</ul>
                            {resueltos.length > 0 && (
                                <>
                                    <button type="button" className="tkc-link tkc-resueltos-toggle" onClick={() => setVerResueltos((v) => !v)}>{verResueltos ? "Ocultar" : "Ver"} resueltos ({resueltos.length})</button>
                                    {verResueltos && <ul className="tkc-items">{resueltos.map(tarjeta)}</ul>}
                                </>
                            )}
                            <button type="button" className="tkc-boton tkc-nuevo" disabled={cuentaAbiertos >= MAX_ABIERTOS} onClick={() => { setError(""); setVista("nuevo") }}>＋ Nuevo chat</button>
                            {cuentaAbiertos >= MAX_ABIERTOS && <small className="tkc-ayuda">Tienes {MAX_ABIERTOS} chats abiertos. Continúa uno de ellos.</small>}
                            <div className="tkc-enlaces">
                                <button type="button" className="tkc-link" onClick={() => { setError(""); setVista("recuperar") }}>Ya tengo un ticket</button>
                            </div>
                        </div>
                    )}

                    {sesion && vista === "nuevo" && (
                        <form className="tkc-cuerpo tkc-form" onSubmit={iniciar} noValidate>
                            <p className="tkc-paciencia">{AVISO_PACIENCIA}</p>
                            <p className="tkc-intro">Chateas como <b>{sesion.nombre || sesion.email || sesion.cedula}</b>. Cuéntanos qué pasó y abrimos tu chat; seguirá abierto hasta que lo resolvamos.</p>
                            <label>Tema<select value={form.categoria} onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}>{CATEGORIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
                            <label>¿En qué te ayudamos?<textarea rows={4} value={form.mensaje} onChange={(e) => setForm((f) => ({ ...f, mensaje: e.target.value }))} maxLength={1500} placeholder="Ej.: Pagué mis entradas y no me llegaron al correo." /></label>
                            <button type="submit" className="tkc-boton" disabled={enviando}>{enviando ? "Abriendo…" : "Iniciar chat"}</button>
                        </form>
                    )}

                    {sesion && vista === "recuperar" && (
                        <form className="tkc-cuerpo tkc-form" onSubmit={recuperar} noValidate>
                            <p className="tkc-intro">Escribe el código de tu ticket (ejemplo: <b>TS00012</b>) y el celular, la cédula o el correo con el que lo abriste.</p>
                            <label>Código del ticket<input value={rec.codigo} onChange={(e) => setRec({ ...rec, codigo: e.target.value })} maxLength={12} placeholder="TS00012" autoCapitalize="characters" /></label>
                            <label>Celular, cédula o correo<input value={rec.dato} onChange={(e) => setRec({ ...rec, dato: e.target.value })} maxLength={150} placeholder="09XXXXXXXX, cédula o correo" /></label>
                            <button type="submit" className="tkc-boton" disabled={enviando}>{enviando ? "Buscando…" : "Agregar a mis chats"}</button>
                        </form>
                    )}

                    {sesion && vista === "chat" && chat && (
                        <>
                            {sinConexion && <div className="tkc-aviso">Sin conexión. Seguimos intentando…</div>}
                            <div className="tkc-mensajes" aria-live="polite">
                                <div className="tkc-paciencia tkc-paciencia-chat">{AVISO_PACIENCIA}</div>
                                {cargandoChat && !mensajes.length && <div className="tkc-vacio">Cargando tu conversación…</div>}
                                {ticket && ticket.estado_texto && !terminado(ticket) && <div className="tkc-estado">{ticket.estado_texto}</div>}
                                {lista.map((m) => m.separador
                                    ? <div key={m.clave} className="tkc-dia">{m.texto}</div>
                                    : (
                                        <div key={`${m.de}-${m.id}`} className={`tkc-burbuja ${m.de === "cliente" ? "tkc-yo" : "tkc-ellos"} ${m.pendiente ? "tkc-pendiente" : ""}`}>
                                            {m.de === "equipo" && <span className="tkc-autor">{m.autor || "Soporte Mushuc Ticket"}</span>}
                                            {m.imagen && <img className="tkc-img" src={m.imagen} alt="Imagen enviada" loading="lazy" onClick={() => setAmpliada(m.imagen)} />}
                                            {m.texto ? <p>{enlazar(m.texto, verMisCompras)}</p> : null}
                                            <time>{m.pendiente ? "Enviando…" : hora(m.creado_en)}</time>
                                        </div>
                                    ))}
                                {terminado(ticket) && (
                                    <div className="tkc-resuelto">
                                        ✅ {ticket.estado === "Cerrado" ? "Este ticket está cerrado." : "Este caso fue marcado como resuelto."} Si necesitas algo más, escribe abajo y lo reabrimos.
                                    </div>
                                )}
                                <div ref={finRef} />
                            </div>
                            <AvisoRespuestas sesion={sesion} mensajesCliente={mensajes.filter((m) => m.de === "cliente").length} />
                            {foto && (
                                <div className="tkc-foto-prev">
                                    <img src={foto.vista} alt="Imagen que vas a enviar" />
                                    <span>Se enviará esta imagen{texto.trim() ? " con tu mensaje" : ""}.</span>
                                    <button type="button" onClick={quitarFoto} aria-label="Quitar la imagen">&times;</button>
                                </div>
                            )}
                            <form className="tkc-redactar" onSubmit={enviar}>
                                <input ref={fotoRef} type="file" accept="image/*" hidden onChange={elegirFoto} />
                                <button type="button" className="tkc-adjuntar" onClick={() => fotoRef.current?.click()} disabled={enviando} aria-label="Adjuntar una imagen" title="Adjuntar una imagen"><IconoClip /></button>
                                <textarea ref={campoRef} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={alTeclear} maxLength={foto ? 500 : 1000} placeholder={foto ? "Agrega un mensaje (opcional)…" : "Escribe tu mensaje…"} aria-label="Escribe tu mensaje" />
                                <button type="submit" disabled={enviando || (!texto.trim() && !foto)} aria-label="Enviar mensaje"><IconoEnviar /></button>
                            </form>
                            <div className="tkc-pie">
                                <span>Ticket {ticket?.codigo || chat?.codigo}: guárdalo para consultar tu caso.</span>
                                <button type="button" className="tkc-link" onClick={volverALista}>Mis chats</button>
                            </div>
                        </>
                    )}
                </section>
            )}
            {ampliada && (
                <div className="tkc-lightbox" role="dialog" aria-label="Imagen ampliada" onClick={() => setAmpliada("")}>
                    <img src={ampliada} alt="Imagen ampliada" />
                    <button type="button" aria-label="Cerrar la imagen">&times;</button>
                </div>
            )}
        </>
    )
}
