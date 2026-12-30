import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Alert, Avatar, Badge, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material"
import AddCommentIcon from "@mui/icons-material/AddComment"
import AttachFileIcon from "@mui/icons-material/AttachFile"
import CloseIcon from "@mui/icons-material/Close"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"
import PersonSearchIcon from "@mui/icons-material/PersonSearch"
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline"
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive"
import SearchIcon from "@mui/icons-material/Search"
import SendIcon from "@mui/icons-material/Send"
import WhatsAppIcon from "@mui/icons-material/WhatsApp"
import { puedoVer } from "utils/permisosPaginas"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"
import { BuscarClientesChat, IniciarChatEquipo, ListaChats, MensajesChat, ResponderChat, mensajeChats } from "utils/ChatsQuery"
import { CambiarEstadoSoporte, TomarSoporte } from "utils/SoporteQuery"
import { enlaceWhatsApp, hace } from "views/Pages/Soporte/estados"
import { TICKETERAS, TODAS, conteoTicketera, estiloTicketera, guardarTicketera, respuestasRapidas, ticketeraGuardada } from "./ticketeras"

/* Admin > Chats: conversación en vivo con los clientes que escriben desde el botón de soporte de la página.
   Quien responde queda como responsable del chat. La lista y el chat abierto se actualizan solos; los mensajes nuevos también avisan en todo el panel
   (components/NotificacionChats) con un botón que abre esta página en esa conversación.
   Ticketeras: el admin global de Tickets ve los chats de Tickets Ecuador y de Mushuc Ticket por separado (o "Todas", cada
   uno con su marca) y escribe desde la ticketera del chat; el resto solo ve la suya (ver ./ticketeras.js). */

const FILTROS = [
    { valor: "sin_responder", texto: "Por atender" },
    { valor: "mios", texto: "Míos" },
    { valor: "sin_asignar", texto: "Sin asignar" },
    { valor: "activos", texto: "Activos" },
    { valor: "cerrados", texto: "Cerrados" },
]
const CADA_LISTA_MS = 7000
const CADA_CHAT_MS = 3000
const MAX_FOTO_MB = 8

const hora = (v) => {
    const d = v ? new Date(v) : null
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("es-EC", { timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}
const iniciales = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("") || "?"

/* Ventana "Nuevo chat": busca a la persona (nombre, cédula, correo o celular) y le envía un primer mensaje.
   Sirve para escribirle a quien no ha abierto un chat. Si ya tiene un chat activo, el mensaje va en ese mismo. */
function NuevoChat({ abierto, onCerrar, onCreado, elegible, ticketeraInicial }) {
    const [q, setQ] = useState("")
    // Desde que ticketera se escribe (solo la elige el admin global; por defecto la que esta mirando o Tickets)
    const [ticketera, setTicketera] = useState("tickets")
    const [buscando, setBuscando] = useState(false)
    const [resultados, setResultados] = useState(null)
    const [elegido, setElegido] = useState(null)
    const [texto, setTexto] = useState("")
    const [enviando, setEnviando] = useState(false)
    const [error, setError] = useState("")

    useEffect(() => {
        if (abierto) { setQ(""); setResultados(null); setElegido(null); setTexto(""); setError(""); setTicketera(ticketeraInicial === "mushuc" ? "mushuc" : "tickets") }
    }, [abierto, ticketeraInicial])
    const desde = elegible ? ticketera : undefined
    const marcaEnvio = estiloTicketera(ticketera)
    useEffect(() => {
        if (!abierto || elegido) return undefined
        const busq = q.trim()
        if (busq.length < 3) { setResultados(null); return undefined }
        let vigente = true
        const t = setTimeout(async () => {
            setBuscando(true)
            try { const r = await BuscarClientesChat(busq, desde); if (vigente) { setResultados(r.clientes || []); setError("") } }
            catch (e) { if (vigente) setError(mensajeChats(e, "No se pudo buscar")) }
            finally { if (vigente) setBuscando(false) }
        }, 350)
        return () => { vigente = false; clearTimeout(t) }
    }, [q, abierto, elegido, desde])

    const enviar = async () => {
        if (!elegido || !texto.trim() || enviando) return
        setEnviando(true); setError("")
        try {
            const r = await IniciarChatEquipo(elegido.cedula, texto.trim(), desde)
            if (r?.success === false) throw new Error(r.message)
            onCreado(r.id, r.plataforma)
        } catch (e) { setError(mensajeChats(e, e?.message || "No se pudo enviar el mensaje")) }
        finally { setEnviando(false) }
    }

    return (
        <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="sm">
            <DialogTitle sx={{ fontWeight: 800 }}>Nuevo chat</DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    Escríbele a una persona aunque no haya abierto un chat. Le llega a su cuenta en la página (y por correo si tiene uno).
                </Typography>
                {elegible && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap", mb: 1.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, mr: 0.25 }}>Escribir desde:</Typography>
                        {TICKETERAS.map((tk) => (
                            <Chip key={tk.id} size="small" clickable label={tk.nombre} variant={ticketera === tk.id ? "filled" : "outlined"}
                                onClick={() => { if (ticketera !== tk.id) { setTicketera(tk.id); setElegido(null); setResultados(null) } }}
                                sx={ticketera === tk.id ? { bgcolor: tk.color, color: tk.texto, fontWeight: 700, "&:hover": { bgcolor: tk.color } } : undefined} />
                        ))}
                        <Typography variant="caption" color="text.secondary" sx={{ width: "100%" }}>El cliente lo verá como «Soporte {marcaEnvio.marca}» en la página de {marcaEnvio.nombre}.</Typography>
                    </Box>
                )}
                {!elegido ? (
                    <>
                        <TextField autoFocus size="small" fullWidth placeholder="Buscar por nombre, cédula, correo o celular (mín. 3 letras)" value={q} onChange={(e) => setQ(e.target.value)}
                            InputProps={{ startAdornment: <InputAdornment position="start"><PersonSearchIcon fontSize="small" /></InputAdornment> }} />
                        <Box sx={{ mt: 1, maxHeight: 280, overflowY: "auto" }}>
                            {buscando && <Box sx={{ py: 2, textAlign: "center" }}><CircularProgress size={22} /></Box>}
                            {resultados && !buscando && resultados.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: "center" }}>No se encontró a nadie con esos datos.</Typography>}
                            {(resultados || []).map((c) => (
                                <Box key={c.id} onClick={() => setElegido(c)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setElegido(c) }}
                                    sx={{ display: "flex", gap: 1.25, alignItems: "center", p: 1, borderRadius: 2, cursor: "pointer", "&:hover": { bgcolor: "rgba(60, 60, 60,0.06)" } }}>
                                    <Avatar sx={{ bgcolor: "#3C3C3C", width: 36, height: 36, fontSize: "0.8rem" }}>{iniciales(c.nombre)}</Avatar>
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{c.nombre || "Sin nombre"}</Typography>
                                        <Typography variant="caption" color="text.secondary" noWrap component="div">{[c.cedula, c.email, c.telefono].filter(Boolean).join(" · ")}</Typography>
                                    </Box>
                                    {c.chat_activo ? <Chip size="small" color="warning" variant="outlined" label="Chat activo" /> : null}
                                </Box>
                            ))}
                        </Box>
                    </>
                ) : (
                    <>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, p: 1, borderRadius: 2, bgcolor: "#f4f6fb", mb: 1.5 }}>
                            <Avatar sx={{ bgcolor: "#3C3C3C", width: 36, height: 36, fontSize: "0.8rem" }}>{iniciales(elegido.nombre)}</Avatar>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{elegido.nombre}</Typography>
                                <Typography variant="caption" color="text.secondary" noWrap component="div">{[elegido.cedula, elegido.email, elegido.telefono].filter(Boolean).join(" · ")}</Typography>
                            </Box>
                            <Button size="small" onClick={() => setElegido(null)}>Cambiar</Button>
                        </Box>
                        {elegido.chat_activo ? <Alert severity="info" sx={{ mb: 1.5 }}>Esta persona ya tiene un chat activo{elegible ? ` en ${marcaEnvio.nombre}` : ""}: tu mensaje irá en ese mismo chat.</Alert> : null}
                        <TextField autoFocus multiline minRows={3} maxRows={8} fullWidth placeholder="Escribe el mensaje…" value={texto} onChange={(e) => setTexto(e.target.value)} inputProps={{ maxLength: 1000 }} />
                    </>
                )}
                {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="contained" onClick={enviar} disabled={!elegido || !texto.trim() || enviando} endIcon={<SendIcon />}>{enviando ? "Enviando…" : "Enviar"}</Button>
            </DialogActions>
        </Dialog>
    )
}

export default function Chats() {
    const permitido = puedoVer("chats")
    const navegar = useNavigate()
    const [nuevoAbierto, setNuevoAbierto] = useState(false)
    const [params, setParams] = useSearchParams()
    const chatId = Number(params.get("chat")) || null
    const movil = useMediaQuery("(max-width:899px)")
    const [filtro, setFiltro] = useState("activos")
    const [ticketera, setTicketera] = useState(ticketeraGuardada) // tickets | mushuc | todas (solo cuenta para el admin global)
    const [texto, setTexto] = useState("")
    const [busqueda, setBusqueda] = useState("")
    const [lista, setLista] = useState(null)
    const [error, setError] = useState("")
    const [conv, setConv] = useState(null)
    const [cliente, setCliente] = useState(null) // cuenta (suscriptor) de quien escribe
    const [mensajes, setMensajes] = useState([])
    const [cargandoConv, setCargandoConv] = useState(false)
    const [redactar, setRedactar] = useState("")
    const [enviando, setEnviando] = useState(false)
    const [aviso, setAviso] = useState("")
    const [foto, setFoto] = useState(null) // { archivo, vista }
    const [ampliada, setAmpliada] = useState("")
    const fotoRef = useRef(null)
    const [permisoAviso, setPermisoAviso] = useState(() => (typeof Notification === "undefined" ? "no" : Notification.permission))
    const ultimoId = useRef(-1)
    const finRef = useRef(null)
    const campoRef = useRef(null)
    const peticionLista = useRef(0)
    const yo = clienteInfo()
    // El backend dice si este usuario ve las dos ticketeras (admin global de Tickets en su panel)
    const elegible = !!(lista && lista.puede_elegir_ticketera)

    useEffect(() => { const t = setTimeout(() => setBusqueda(texto.trim()), 350); return () => clearTimeout(t) }, [texto])

    /* ---------- lista ---------- */
    const cargarLista = useCallback(async () => {
        const mia = ++peticionLista.current
        try {
            const r = await ListaChats({ filtro, q: busqueda, ticketera })
            if (mia === peticionLista.current) { setLista(r); setError("") }
        } catch (e) { if (mia === peticionLista.current) setError(mensajeChats(e, "No se pudieron cargar los chats")) }
    }, [filtro, busqueda, ticketera])
    const elegirTicketera = (v) => { setTicketera(v); guardarTicketera(v) }
    useEffect(() => { if (permitido) cargarLista() }, [permitido, cargarLista])
    useEffect(() => {
        if (!permitido) return undefined
        const i = setInterval(() => { if (document.visibilityState === "visible") cargarLista() }, CADA_LISTA_MS)
        return () => clearInterval(i)
    }, [permitido, cargarLista])

    /* ---------- conversación abierta ---------- */
    const cargarConversacion = useCallback(async (completo) => {
        if (!chatId) return
        try {
            const r = await MensajesChat(chatId, completo ? 0 : Math.max(ultimoId.current, 0))
            if (!r?.success) return
            setConv(r.ticket)
            if (completo) setCliente(r.cliente || null)
            const nuevos = Array.isArray(r.mensajes) ? r.mensajes : []
            setMensajes((prev) => {
                const base = completo ? [] : prev.filter((m) => !m.pendiente)
                const vistos = new Set(base.map((m) => `${m.de}-${m.id}`))
                return [...base, ...nuevos.filter((m) => !vistos.has(`${m.de}-${m.id}`))]
            })
            ultimoId.current = nuevos.reduce((a, m) => Math.max(a, Number(m.id) || 0), completo ? 0 : Math.max(ultimoId.current, 0))
        } catch (e) {
            if (completo) setError(mensajeChats(e, "No se pudo abrir la conversación"))
        }
    }, [chatId])

    useEffect(() => {
        setFoto(null); setConv(null); setCliente(null); setMensajes([]); ultimoId.current = -1; setRedactar(""); setAviso("")
        if (!chatId || !permitido) return undefined
        let vigente = true
        setCargandoConv(true)
        cargarConversacion(true).finally(() => { if (vigente) { setCargandoConv(false); campoRef.current?.focus() } })
        const i = setInterval(() => { if (document.visibilityState === "visible") cargarConversacion(false) }, CADA_CHAT_MS)
        return () => { vigente = false; clearInterval(i) }
    }, [chatId, permitido, cargarConversacion])

    useEffect(() => { finRef.current?.scrollIntoView({ block: "end" }) }, [mensajes.length, chatId])

    /* ---------- acciones ---------- */
    const abrirChat = (id) => setParams({ chat: String(id) })
    // Perfil del cliente con todas sus compras (la misma ficha de Suscriptores)
    const verPerfil = () => {
        if (!cliente) return
        try { sessionStorage.setItem("Suscritorid", JSON.stringify(cliente)) } catch (_e) { /* sin almacenamiento */ }
        navegar(`/admin/suscritor/${cliente.id}`)
    }
    const chatCreado = async (id, plataforma) => {
        setNuevoAbierto(false); setFiltro("activos")
        // Chat abierto en la otra ticketera: se pasa a esa para verlo en la lista
        if (elegible && ticketera !== TODAS.id && plataforma && plataforma !== ticketera) elegirTicketera(plataforma)
        else await cargarLista()
        abrirChat(id)
    }
    const volver = () => setParams({})

    const elegirFoto = (e) => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ""
        if (!f) return
        if (!/^image\//.test(f.type)) return setAviso("Solo se pueden enviar imágenes (JPG, PNG o WebP).")
        if (f.size > MAX_FOTO_MB * 1024 * 1024) return setAviso(`La imagen pesa más de ${MAX_FOTO_MB} MB.`)
        setAviso("")
        if (foto?.vista) URL.revokeObjectURL(foto.vista)
        setFoto({ archivo: f, vista: URL.createObjectURL(f) })
    }
    const quitarFoto = () => { if (foto?.vista) URL.revokeObjectURL(foto.vista); setFoto(null) }

    const enviar = async () => {
        const t = redactar.trim()
        if ((!t && !foto) || enviando || !chatId) return
        setEnviando(true); setAviso("")
        const fotoEnvio = foto
        const temporal = { id: `p${Date.now()}`, de: "equipo", autor: yo?.username || "Tú", texto: t, imagen: fotoEnvio?.vista || null, creado_en: new Date().toISOString(), pendiente: true }
        setMensajes((m) => [...m, temporal])
        setRedactar(""); setFoto(null)
        try {
            let url = ""
            if (fotoEnvio) {
                const { Obtenerlinkimagen } = await import("utils/Querypanel")
                url = await Obtenerlinkimagen(fotoEnvio.archivo, { comprimir: true, maxAncho: 1600, calidad: 0.82 })
                if (!url) throw new Error("No se pudo subir la imagen. Inténtalo de nuevo.")
            }
            const r = await ResponderChat(chatId, t, url)
            if (r?.success === false) throw new Error(r.message)
            if (fotoEnvio?.vista) URL.revokeObjectURL(fotoEnvio.vista)
            await Promise.all([cargarConversacion(false), cargarLista()])
        } catch (e) {
            setMensajes((m) => m.filter((x) => x.id !== temporal.id))
            setRedactar(t); if (fotoEnvio) setFoto(fotoEnvio)
            setAviso(mensajeChats(e, e?.message || "No se pudo enviar la respuesta"))
        } finally {
            setEnviando(false); campoRef.current?.focus()
        }
    }
    const alTeclear = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar() } }

    const cambiarEstado = async (estado) => {
        try { await CambiarEstadoSoporte(chatId, estado, ""); await Promise.all([cargarConversacion(true), cargarLista()]) }
        catch (e) { setAviso(mensajeChats(e, "No se pudo cambiar el estado")) }
    }
    const tomar = async () => {
        try { await TomarSoporte(chatId); await Promise.all([cargarConversacion(true), cargarLista()]) }
        catch (e) { setAviso(mensajeChats(e, "No se pudo tomar el chat")) }
    }
    const pedirPermisoAviso = async () => {
        try { const p = await Notification.requestPermission(); setPermisoAviso(p) } catch (_e) { setPermisoAviso("no") }
    }

    const conteos = (lista && lista.conteos) || {}
    const cerrado = conv && (conv.estado === "Resuelto" || conv.estado === "Cerrado")
    const wa = conv ? enlaceWhatsApp(conv.telefono) : ""
    const puedePerfil = !!cliente && (puedoVer("suscriptores") || ["admin", "super_admin", "superadmin"].includes(String(yo?.perfil || "").toLowerCase()))
    const rapidas = respuestasRapidas(conv?.marca)
    const marcaConv = conv?.plataforma ? estiloTicketera(conv.plataforma) : null
    const lugarVista = useMemo(() => (movil ? (chatId ? "chat" : "lista") : "ambos"), [movil, chatId])

    if (!permitido) return <Box sx={{ p: 3 }}><Alert severity="info">No tienes acceso a Chats. Pídele a un administrador que te dé la página de Soporte en Ajustes → Permisos de páginas.</Alert></Box>

    /* ---------- panel izquierdo: lista ---------- */
    const panelLista = (
        <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, borderRight: movil ? "none" : "1px solid", borderColor: "divider", bgcolor: "background.paper", borderRadius: movil ? 2 : "16px 0 0 16px", overflow: "hidden" }}>
            <Box sx={{ p: 1.5, pb: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Chats</Typography>
                    <Button size="small" variant="contained" startIcon={<AddCommentIcon />} onClick={() => setNuevoAbierto(true)} sx={{ borderRadius: 999, ml: "auto", mr: 0.5 }}>Nuevo chat</Button>
                    {permisoAviso === "default" && (
                        <Tooltip title="Recibir un aviso del navegador cuando un cliente escriba y esta pestaña no esté a la vista">
                            <Button size="small" startIcon={<NotificationsActiveIcon />} onClick={pedirPermisoAviso}>Activar avisos</Button>
                        </Tooltip>
                    )}
                </Box>
                {elegible && (
                    <Box role="tablist" aria-label="Ticketera" sx={{ display: "flex", gap: 0.5, p: 0.5, mb: 1.25, borderRadius: 999, bgcolor: "rgba(28,33,64,0.06)" }}>
                        {[...TICKETERAS, TODAS].map((tk) => {
                            const sel = ticketera === tk.id
                            const n = conteoTicketera(lista.ticketeras, tk.id)
                            return (
                                <Tooltip key={tk.id} describeChild title={`${n.activos} activos · ${n.sin_responder} por atender`}>
                                    <Button role="tab" aria-selected={sel} size="small" onClick={() => elegirTicketera(tk.id)}
                                        sx={{ flex: tk.id === TODAS.id ? "0 0 auto" : 1, minWidth: 0, px: 1.25, borderRadius: 999, textTransform: "none", fontWeight: 700, whiteSpace: "nowrap",
                                            bgcolor: sel ? tk.color : "transparent", color: sel ? tk.texto : "text.primary", "&:hover": { bgcolor: sel ? tk.color : "rgba(28,33,64,0.08)" } }}>
                                        {tk.id === TODAS.id ? tk.nombre : tk.corto}
                                        {n.sin_responder > 0 && <Box component="span" sx={{ ml: 0.75, px: 0.75, minWidth: 18, borderRadius: 999, bgcolor: "#d32f2f", color: "#fff", fontSize: "0.7rem", lineHeight: "18px" }}>{n.sin_responder}</Box>}
                                    </Button>
                                </Tooltip>
                            )
                        })}
                    </Box>
                )}
                <TextField size="small" fullWidth placeholder="Buscar nombre, correo, celular…" value={texto} onChange={(e) => setTexto(e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1.25 }}>
                    {FILTROS.map((f) => (
                        <Chip key={f.valor} size="small" clickable color={filtro === f.valor ? "primary" : "default"} variant={filtro === f.valor ? "filled" : "outlined"}
                            label={`${f.texto} · ${conteos[f.valor] ?? 0}`} onClick={() => setFiltro(f.valor)}
                            sx={f.valor === "sin_responder" && (conteos.sin_responder || 0) > 0 && filtro !== f.valor ? { borderColor: "#F39200", color: "#c25e00", fontWeight: 700 } : undefined} />
                    ))}
                </Box>
            </Box>
            <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
                {error && <Alert severity="error" sx={{ m: 1.5 }}>{error}</Alert>}
                {!lista && !error && <Box sx={{ py: 5, textAlign: "center" }}><CircularProgress size={26} /></Box>}
                {lista && lista.chats.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: "center" }}>No hay chats en esta vista.</Typography>}
                {lista && lista.chats.map((c) => (
                    <Box key={c.id} onClick={() => abrirChat(c.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") abrirChat(c.id) }}
                        sx={{
                            display: "flex", gap: 1.25, px: 1.5, py: 1.25, cursor: "pointer", borderBottom: "1px solid", borderColor: "divider",
                            bgcolor: c.id === chatId ? "rgba(60, 60, 60,0.08)" : c.esperando_equipo ? "rgba(243, 146, 0,0.07)" : "transparent",
                            borderLeft: "4px solid", borderLeftColor: c.esperando_equipo ? "#F39200" : "transparent", "&:hover": { bgcolor: "rgba(60, 60, 60,0.06)" },
                        }}>
                        <Badge color="warning" variant="dot" invisible={!c.esperando_equipo} overlap="circular">
                            <Avatar sx={{ bgcolor: "#3C3C3C", width: 40, height: 40, fontSize: "0.9rem", fontWeight: 700 }}>{iniciales(c.nombre)}</Avatar>
                        </Badge>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                                <Typography variant="body2" noWrap sx={{ fontWeight: c.esperando_equipo ? 800 : 700 }}>{c.nombre || "Sin nombre"}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{hace(c.ultimo_en)}</Typography>
                            </Box>
                            <Typography variant="body2" noWrap color={c.esperando_equipo ? "text.primary" : "text.secondary"} sx={{ fontWeight: c.esperando_equipo ? 600 : 400 }}>
                                {c.ultimo_de === "equipo" ? "Tú: " : ""}{c.ultimo_texto}
                            </Typography>
                            <Box sx={{ display: "flex", gap: 0.75, alignItems: "center", mt: 0.25 }}>
                                <Typography variant="caption" color="text.secondary">{c.codigo}</Typography>
                                {elegible && ticketera === TODAS.id && c.plataforma && (() => { const tk = estiloTicketera(c.plataforma); return <Chip size="small" label={tk.corto} sx={{ height: 18, fontSize: "0.66rem", fontWeight: 700, bgcolor: tk.color, color: tk.texto }} /> })()}
                                {c.operador ? <Chip size="small" label={c.mio ? "Tuyo" : c.operador} color={c.mio ? "primary" : "default"} variant="outlined" sx={{ height: 18, fontSize: "0.66rem" }} /> : <Chip size="small" label="Sin asignar" variant="outlined" sx={{ height: 18, fontSize: "0.66rem" }} />}
                            </Box>
                        </Box>
                    </Box>
                ))}
            </Box>
        </Box>
    )

    /* ---------- panel derecho: conversación ---------- */
    const panelChat = (
        <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, bgcolor: "#f4f6fb", borderRadius: movil ? 2 : "0 16px 16px 0", overflow: "hidden" }}>
            {!chatId ? (
                <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "text.secondary", p: 3, textAlign: "center" }}>
                    <Typography sx={{ fontSize: 46, lineHeight: 1 }}>💬</Typography>
                    <Typography variant="h6" sx={{ mt: 1, fontWeight: 800, color: "#3C3C3C" }}>Elige un chat</Typography>
                    <Typography variant="body2">Aquí conversas con el cliente en vivo. Quien responde queda como responsable del chat.</Typography>
                </Box>
            ) : (
                <>
                    <Box sx={{ bgcolor: "background.paper", px: 1.5, py: 1.25, borderBottom: "1px solid", borderColor: "divider", display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        {movil && <IconButton onClick={volver} aria-label="Volver a la lista" size="small"><ArrowBackIcon /></IconButton>}
                        <Avatar sx={{ bgcolor: "#3C3C3C", width: 38, height: 38, fontSize: "0.85rem", fontWeight: 700 }}>{iniciales(conv?.nombre)}</Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }} noWrap>{conv?.nombre || "Cargando…"}</Typography>
                            <Typography variant="caption" color="text.secondary" noWrap component="div">
                                {conv ? [conv.codigo, conv.categoria_texto, conv.email, conv.telefono].filter(Boolean).join(" · ") : ""}
                            </Typography>
                        </Box>
                        {conv && (
                            <Box sx={{ display: "flex", gap: 0.75, alignItems: "center", flexWrap: "wrap" }}>
                                {elegible && marcaConv && <Chip size="small" label={marcaConv.nombre} sx={{ fontWeight: 700, bgcolor: marcaConv.color, color: marcaConv.texto }} />}
                                {conv.cliente_en_linea && <Chip size="small" color="success" variant="outlined" label="En línea" />}
                                <Chip size="small" label={conv.estado} color={conv.estado === "Resuelto" || conv.estado === "Cerrado" ? "success" : conv.estado === "En proceso" ? "info" : "warning"} />
                                {conv.operador && <Chip size="small" variant="outlined" label={conv.mio ? "Responsable: tú" : `Responsable: ${conv.operador}`} />}
                                {puedePerfil && <Tooltip title="Abrir su perfil con todas sus compras"><Button size="small" variant="outlined" startIcon={<PersonSearchIcon />} onClick={verPerfil}>Perfil y compras</Button></Tooltip>}
                                {wa && <Tooltip title="Escribirle por WhatsApp"><IconButton size="small" href={wa} target="_blank" rel="noreferrer"><WhatsAppIcon fontSize="small" /></IconButton></Tooltip>}
                                {!conv.mio && !cerrado && <Button size="small" variant="outlined" onClick={tomar}>Tomar</Button>}
                                {cerrado
                                    ? <Button size="small" variant="outlined" onClick={() => cambiarEstado("Abierto")}>Reabrir</Button>
                                    : <Button size="small" variant="contained" color="success" startIcon={<CheckCircleOutlineIcon />} onClick={() => cambiarEstado("Resuelto")}>Resolver</Button>}
                            </Box>
                        )}
                    </Box>

                    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 1.5, py: 1.5, display: "flex", flexDirection: "column", gap: 1 }} aria-live="polite">
                        {cargandoConv && !mensajes.length && <Box sx={{ py: 4, textAlign: "center" }}><CircularProgress size={26} /></Box>}
                        {mensajes.map((m) => m.de === "sistema" ? (
                            <Typography key={`s-${m.id}`} variant="caption" sx={{ alignSelf: "center", bgcolor: "#e9ecf8", color: "#3b4468", px: 1.5, py: 0.25, borderRadius: 999 }}>{m.texto} · {hora(m.creado_en)}</Typography>
                        ) : (
                            <Box key={`${m.de}-${m.id}`} sx={{
                                alignSelf: m.de === "equipo" ? "flex-end" : "flex-start", maxWidth: "82%", px: 1.5, pt: 0.75, pb: 0.5, borderRadius: 3, boxShadow: "0 1px 2px rgba(15,18,53,.1)", opacity: m.pendiente ? 0.6 : 1,
                                ...(m.de === "equipo" ? { color: "#fff", backgroundImage: "linear-gradient(135deg,#3C3C3C,#3C3C3C)", borderBottomRightRadius: 6 } : { bgcolor: "#fff", color: "#1c2140", borderBottomLeftRadius: 6 }),
                            }}>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: m.de === "equipo" ? "#ffd9a8" : "#F39200", display: "block" }}>{m.de === "equipo" ? m.autor : m.autor || "Cliente"}</Typography>
                                {m.imagen && <Box component="img" src={m.imagen} alt="Imagen" loading="lazy" onClick={() => setAmpliada(m.imagen)} sx={{ display: "block", maxWidth: "100%", maxHeight: 260, borderRadius: 2, my: 0.5, cursor: "zoom-in", objectFit: "cover" }} />}
                                {m.texto ? <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.texto}</Typography> : null}
                                <Typography variant="caption" sx={{ display: "block", textAlign: "right", opacity: 0.7, fontSize: "0.68rem" }}>{m.pendiente ? "Enviando…" : hora(m.creado_en)}</Typography>
                            </Box>
                        ))}
                        {cerrado && <Alert severity="success" sx={{ alignSelf: "center" }}>Este chat está {conv.estado.toLowerCase()}. Si le escribes, el chat se vuelve a abrir y el cliente lo ve; también puedes usar «Reabrir».</Alert>}
                        <div ref={finRef} />
                    </Box>

                    <Box sx={{ bgcolor: "background.paper", borderTop: "1px solid", borderColor: "divider", p: 1.25 }}>
                        {aviso && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setAviso("")}>{aviso}</Alert>}
                        {conv?.marca && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                                El cliente ve tus respuestas como <b>Soporte {conv.marca}</b>{elegible && marcaConv ? ` (chat de ${marcaConv.nombre})` : ""}.
                            </Typography>
                        )}
                        <Box sx={{ display: "flex", gap: 0.75, overflowX: "auto", pb: 1 }}>
                            {rapidas.map((r) => <Chip key={r} size="small" variant="outlined" label={r.length > 38 ? `${r.slice(0, 37)}…` : r} title={r} onClick={() => { setRedactar(r); campoRef.current?.focus() }} sx={{ flex: "0 0 auto" }} />)}
                        </Box>
                        {foto && (
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1, p: 0.75, borderRadius: 2, bgcolor: "#f4f6fb" }}>
                                <Box component="img" src={foto.vista} alt="Imagen que vas a enviar" sx={{ width: 52, height: 52, objectFit: "cover", borderRadius: 1.5 }} />
                                <Typography variant="caption" sx={{ flex: 1 }}>Se enviará esta imagen{redactar.trim() ? " con tu mensaje" : ""}.</Typography>
                                <IconButton size="small" onClick={quitarFoto} aria-label="Quitar la imagen"><CloseIcon fontSize="small" /></IconButton>
                            </Box>
                        )}
                        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
                            <input ref={fotoRef} type="file" accept="image/*" hidden onChange={elegirFoto} />
                            <Tooltip title="Adjuntar una imagen"><span><IconButton onClick={() => fotoRef.current?.click()} disabled={enviando} aria-label="Adjuntar una imagen"><AttachFileIcon /></IconButton></span></Tooltip>
                            <TextField inputRef={campoRef} multiline minRows={1} maxRows={5} fullWidth size="small" placeholder="Escribe tu respuesta… (Enter envía, Shift+Enter nueva línea)"
                                value={redactar} onChange={(e) => setRedactar(e.target.value)} onKeyDown={alTeclear} inputProps={{ maxLength: 1000 }} />
                            <Button variant="contained" onClick={enviar} disabled={enviando || (!redactar.trim() && !foto)} endIcon={<SendIcon />} sx={{ borderRadius: 999, px: 2.5, whiteSpace: "nowrap" }}>Enviar</Button>
                        </Box>
                    </Box>
                </>
            )}
        </Box>
    )

    return (
        <Box sx={{ p: { xs: 1, md: 2 } }}>
            <Box sx={{
                display: "grid", gridTemplateColumns: lugarVista === "ambos" ? "360px minmax(0, 1fr)" : "minmax(0, 1fr)", height: { xs: "calc(100vh - 120px)", md: "calc(100vh - 130px)" }, minHeight: 480,
                borderRadius: 4, boxShadow: "0 8px 28px rgba(0, 0, 0,0.12)", overflow: "hidden", border: "1px solid", borderColor: "divider",
            }}>
                {lugarVista !== "chat" && panelLista}
                {lugarVista !== "lista" && panelChat}
            </Box>
            <Dialog open={!!ampliada} onClose={() => setAmpliada("")} maxWidth="lg">
                <Box component="img" src={ampliada} alt="Imagen ampliada" onClick={() => setAmpliada("")} sx={{ maxWidth: "100%", maxHeight: "90vh", objectFit: "contain", cursor: "zoom-out" }} />
            </Dialog>
            <NuevoChat abierto={nuevoAbierto} onCerrar={() => setNuevoAbierto(false)} onCreado={chatCreado} elegible={elegible} ticketeraInicial={ticketera} />
        </Box>
    )
}
