import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Alert, Avatar, Badge, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline"
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive"
import SearchIcon from "@mui/icons-material/Search"
import SendIcon from "@mui/icons-material/Send"
import WhatsAppIcon from "@mui/icons-material/WhatsApp"
import { puedoVer } from "utils/permisosPaginas"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"
import { ListaChats, MensajesChat, ResponderChat, mensajeChats } from "utils/ChatsQuery"
import { CambiarEstadoSoporte, TomarSoporte } from "utils/SoporteQuery"
import { enlaceWhatsApp, hace } from "views/Pages/Soporte/estados"

/* Admin > Chats: conversación en vivo con los clientes que escriben desde el botón de soporte de la página.
   Quien responde queda como responsable del chat. La lista y el chat abierto se actualizan solos; los mensajes nuevos también avisan en todo el panel
   (components/NotificacionChats) con un botón que abre esta página en esa conversación. */

const FILTROS = [
    { valor: "sin_responder", texto: "Por atender" },
    { valor: "mios", texto: "Míos" },
    { valor: "sin_asignar", texto: "Sin asignar" },
    { valor: "activos", texto: "Activos" },
    { valor: "cerrados", texto: "Cerrados" },
]
const RAPIDAS = [
    "Hola, soy del equipo de soporte de T-ickets. ¿En qué te puedo ayudar?",
    "Ya estamos revisando tu caso, te aviso por aquí en un momento.",
    "¿Me confirmas tu número de cédula para revisar tu compra?",
    "¡Listo! Ya quedó solucionado. ¿Necesitas algo más?",
]
const CADA_LISTA_MS = 7000
const CADA_CHAT_MS = 3000

const hora = (v) => {
    const d = v ? new Date(v) : null
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("es-EC", { timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}
const iniciales = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("") || "?"

export default function Chats() {
    const permitido = puedoVer("soporte")
    const [params, setParams] = useSearchParams()
    const chatId = Number(params.get("chat")) || null
    const movil = useMediaQuery("(max-width:899px)")
    const [filtro, setFiltro] = useState("activos")
    const [texto, setTexto] = useState("")
    const [busqueda, setBusqueda] = useState("")
    const [lista, setLista] = useState(null)
    const [error, setError] = useState("")
    const [conv, setConv] = useState(null)
    const [mensajes, setMensajes] = useState([])
    const [cargandoConv, setCargandoConv] = useState(false)
    const [redactar, setRedactar] = useState("")
    const [enviando, setEnviando] = useState(false)
    const [aviso, setAviso] = useState("")
    const [permisoAviso, setPermisoAviso] = useState(() => (typeof Notification === "undefined" ? "no" : Notification.permission))
    const ultimoId = useRef(-1)
    const finRef = useRef(null)
    const campoRef = useRef(null)
    const peticionLista = useRef(0)
    const yo = clienteInfo()

    useEffect(() => { const t = setTimeout(() => setBusqueda(texto.trim()), 350); return () => clearTimeout(t) }, [texto])

    /* ---------- lista ---------- */
    const cargarLista = useCallback(async () => {
        const mia = ++peticionLista.current
        try {
            const r = await ListaChats({ filtro, q: busqueda })
            if (mia === peticionLista.current) { setLista(r); setError("") }
        } catch (e) { if (mia === peticionLista.current) setError(mensajeChats(e, "No se pudieron cargar los chats")) }
    }, [filtro, busqueda])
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
        setConv(null); setMensajes([]); ultimoId.current = -1; setRedactar(""); setAviso("")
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
    const volver = () => setParams({})

    const enviar = async () => {
        const t = redactar.trim()
        if (!t || enviando || !chatId) return
        setEnviando(true); setAviso("")
        const temporal = { id: `p${Date.now()}`, de: "equipo", autor: yo?.username || "Tú", texto: t, creado_en: new Date().toISOString(), pendiente: true }
        setMensajes((m) => [...m, temporal])
        setRedactar("")
        try {
            const r = await ResponderChat(chatId, t)
            if (r?.success === false) throw new Error(r.message)
            await Promise.all([cargarConversacion(false), cargarLista()])
        } catch (e) {
            setMensajes((m) => m.filter((x) => x.id !== temporal.id))
            setRedactar(t)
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
    const lugarVista = useMemo(() => (movil ? (chatId ? "chat" : "lista") : "ambos"), [movil, chatId])

    if (!permitido) return <Box sx={{ p: 3 }}><Alert severity="info">No tienes acceso a Chats. Pídele a un administrador que te dé la página de Soporte en Ajustes → Permisos de páginas.</Alert></Box>

    /* ---------- panel izquierdo: lista ---------- */
    const panelLista = (
        <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, borderRight: movil ? "none" : "1px solid", borderColor: "divider", bgcolor: "background.paper", borderRadius: movil ? 2 : "16px 0 0 16px", overflow: "hidden" }}>
            <Box sx={{ p: 1.5, pb: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Chats</Typography>
                    {permisoAviso === "default" && (
                        <Tooltip title="Recibir un aviso del navegador cuando un cliente escriba y esta pestaña no esté a la vista">
                            <Button size="small" startIcon={<NotificationsActiveIcon />} onClick={pedirPermisoAviso}>Activar avisos</Button>
                        </Tooltip>
                    )}
                </Box>
                <TextField size="small" fullWidth placeholder="Buscar nombre, correo, celular…" value={texto} onChange={(e) => setTexto(e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1.25 }}>
                    {FILTROS.map((f) => (
                        <Chip key={f.valor} size="small" clickable color={filtro === f.valor ? "primary" : "default"} variant={filtro === f.valor ? "filled" : "outlined"}
                            label={`${f.texto} · ${conteos[f.valor] ?? 0}`} onClick={() => setFiltro(f.valor)}
                            sx={f.valor === "sin_responder" && (conteos.sin_responder || 0) > 0 && filtro !== f.valor ? { borderColor: "#f98017", color: "#c25e00", fontWeight: 700 } : undefined} />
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
                            bgcolor: c.id === chatId ? "rgba(46,49,146,0.08)" : c.esperando_equipo ? "rgba(249,128,23,0.07)" : "transparent",
                            borderLeft: "4px solid", borderLeftColor: c.esperando_equipo ? "#f98017" : "transparent", "&:hover": { bgcolor: "rgba(46,49,146,0.06)" },
                        }}>
                        <Badge color="warning" variant="dot" invisible={!c.esperando_equipo} overlap="circular">
                            <Avatar sx={{ bgcolor: "#311c7c", width: 40, height: 40, fontSize: "0.9rem", fontWeight: 700 }}>{iniciales(c.nombre)}</Avatar>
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
                    <Typography variant="h6" sx={{ mt: 1, fontWeight: 800, color: "#311c7c" }}>Elige un chat</Typography>
                    <Typography variant="body2">Aquí conversas con el cliente en vivo. Quien responde queda como responsable del chat.</Typography>
                </Box>
            ) : (
                <>
                    <Box sx={{ bgcolor: "background.paper", px: 1.5, py: 1.25, borderBottom: "1px solid", borderColor: "divider", display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        {movil && <IconButton onClick={volver} aria-label="Volver a la lista" size="small"><ArrowBackIcon /></IconButton>}
                        <Avatar sx={{ bgcolor: "#311c7c", width: 38, height: 38, fontSize: "0.85rem", fontWeight: 700 }}>{iniciales(conv?.nombre)}</Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }} noWrap>{conv?.nombre || "Cargando…"}</Typography>
                            <Typography variant="caption" color="text.secondary" noWrap component="div">
                                {conv ? [conv.codigo, conv.categoria_texto, conv.email, conv.telefono].filter(Boolean).join(" · ") : ""}
                            </Typography>
                        </Box>
                        {conv && (
                            <Box sx={{ display: "flex", gap: 0.75, alignItems: "center", flexWrap: "wrap" }}>
                                {conv.cliente_en_linea && <Chip size="small" color="success" variant="outlined" label="En línea" />}
                                <Chip size="small" label={conv.estado} color={conv.estado === "Resuelto" || conv.estado === "Cerrado" ? "success" : conv.estado === "En proceso" ? "info" : "warning"} />
                                {conv.operador && <Chip size="small" variant="outlined" label={conv.mio ? "Responsable: tú" : `Responsable: ${conv.operador}`} />}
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
                                ...(m.de === "equipo" ? { color: "#fff", backgroundImage: "linear-gradient(135deg,#2e3192,#311c7c)", borderBottomRightRadius: 6 } : { bgcolor: "#fff", color: "#1c2140", borderBottomLeftRadius: 6 }),
                            }}>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: m.de === "equipo" ? "#ffd9a8" : "#f98017", display: "block" }}>{m.de === "equipo" ? m.autor : m.autor || "Cliente"}</Typography>
                                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.texto}</Typography>
                                <Typography variant="caption" sx={{ display: "block", textAlign: "right", opacity: 0.7, fontSize: "0.68rem" }}>{m.pendiente ? "Enviando…" : hora(m.creado_en)}</Typography>
                            </Box>
                        ))}
                        {cerrado && <Alert severity="success" sx={{ alignSelf: "center" }}>Este chat está {conv.estado.toLowerCase()}. Si le respondes, el cliente lo verá igual; usa «Reabrir» para volver a atenderlo.</Alert>}
                        <div ref={finRef} />
                    </Box>

                    <Box sx={{ bgcolor: "background.paper", borderTop: "1px solid", borderColor: "divider", p: 1.25 }}>
                        {aviso && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setAviso("")}>{aviso}</Alert>}
                        <Box sx={{ display: "flex", gap: 0.75, overflowX: "auto", pb: 1 }}>
                            {RAPIDAS.map((r) => <Chip key={r} size="small" variant="outlined" label={r.length > 38 ? `${r.slice(0, 37)}…` : r} title={r} onClick={() => { setRedactar(r); campoRef.current?.focus() }} sx={{ flex: "0 0 auto" }} />)}
                        </Box>
                        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
                            <TextField inputRef={campoRef} multiline minRows={1} maxRows={5} fullWidth size="small" placeholder="Escribe tu respuesta… (Enter envía, Shift+Enter nueva línea)"
                                value={redactar} onChange={(e) => setRedactar(e.target.value)} onKeyDown={alTeclear} inputProps={{ maxLength: 1000 }} />
                            <Button variant="contained" onClick={enviar} disabled={enviando || !redactar.trim()} endIcon={<SendIcon />} sx={{ borderRadius: 999, px: 2.5, whiteSpace: "nowrap" }}>Enviar</Button>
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
                borderRadius: 4, boxShadow: "0 8px 28px rgba(31,17,86,0.12)", overflow: "hidden", border: "1px solid", borderColor: "divider",
            }}>
                {lugarVista !== "chat" && panelLista}
                {lugarVista !== "lista" && panelChat}
            </Box>
        </Box>
    )
}
