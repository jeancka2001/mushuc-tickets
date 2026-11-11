import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Switch, Table,
    TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { puedoVer } from "utils/permisosPaginas";
import { AnularCompraDevolucion, CambiarEstadoDevolucion, ComentarDevolucion, DevolucionAdmin, GuardarDevolucion, mensajeDevolucion } from "utils/DevolucionQuery";
import { solicitudesACsv } from "./csv";

// Admin > Devoluciones > evento: habilitar la pagina publica y gestionar las solicitudes (datos de cuenta incluidos).

// Pendiente = recien llegada | En proceso = se revisa o transfiere | Datos incorrectos = la cuenta fallo o falta un dato |
// Devuelta = ya se le devolvio el dinero | Rechazada = no procede | Cancelada = el cliente desistio
const ESTADOS = ["Pendiente", "En proceso", "Datos incorrectos", "Devuelta", "Rechazada", "Cancelada"]
const COLOR = { Pendiente: "warning", "En proceso": "info", "Datos incorrectos": "error", Devuelta: "success", Rechazada: "default", Cancelada: "default" }
const AYUDA_ESTADO = {
    Pendiente: "Llegó y todavía no se revisa.",
    "En proceso": "Se está revisando o ya se está haciendo la transferencia.",
    "Datos incorrectos": "La cuenta falló o falta un dato: hay que contactar al cliente. Pon el motivo en la nota.",
    Devuelta: "Ya se le devolvió el dinero. Después puedes anular su compra para que su QR deje de pasar.",
    Rechazada: "No procede. El cliente podrá enviar otra solicitud.",
    Cancelada: "El cliente desistió de la devolución. Podrá enviar otra si cambia de idea.",
}
const dinero = (n) => `$ ${Number(n || 0).toFixed(2)}`
const formatearFecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}

function DialogoEstado({ solicitud, onCerrar, onGuardar }) {
    const [estado, setEstado] = useState(solicitud?.estado || "Pendiente")
    const [nota, setNota] = useState(solicitud?.nota || "")
    const [guardando, setGuardando] = useState(false)
    useEffect(() => { setEstado(solicitud?.estado || "Pendiente"); setNota(solicitud?.nota || "") }, [solicitud])
    if (!solicitud) return null
    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="xs">
            <DialogTitle>{solicitud.codigo} · {solicitud.nombre}</DialogTitle>
            <DialogContent dividers>
                <TextField select fullWidth size="small" label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ mb: 2 }}>
                    {ESTADOS.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
                </TextField>
                <TextField fullWidth size="small" multiline minRows={2} label="Nota (ej. número de transferencia o motivo del rechazo)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} />
                <Alert severity={estado === "Devuelta" ? "success" : "info"} sx={{ mt: 2 }}>{AYUDA_ESTADO[estado]}</Alert>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="contained" disabled={guardando} onClick={async () => { setGuardando(true); await onGuardar(solicitud, estado, nota); setGuardando(false) }}>Guardar</Button>
            </DialogActions>
        </Dialog>
    )
}

// Anular la compra de una solicitud ya devuelta: libera asientos y cambia el QR de cada entrada
function DialogoAnularCompra({ solicitud, onCerrar, onConfirmar }) {
    const [anulando, setAnulando] = useState(false)
    if (!solicitud) return null
    return (
        <Dialog open onClose={(_e, motivo) => { if (!anulando && motivo !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm">
            <DialogTitle>Anular la compra de {solicitud.nombre}</DialogTitle>
            <DialogContent dividers>
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Como ya se devolvió el dinero, la compra se anula: los {solicitud.cantidad} asiento(s) quedan libres y <b>cada entrada recibe un QR nuevo</b>,
                    así el boleto que tiene el cliente (PDF o impreso) <b>ya no pasa en los escáneres</b>, ni siquiera si el asiento se vuelve a vender.
                </Alert>
                <Typography variant="body2">Compra(s) a anular: <b>{(solicitud.compra_ids || []).join(", ") || "—"}</b></Typography>
                <Typography variant="body2" mt={1}>Después de anular, vuelve a descargar los códigos para los escáneres (Evento → Boletos físicos / escáner). Esta acción no se puede deshacer.</Typography>
                <Typography variant="caption" color="text.secondary" display="block" mt={1}>Si una compra incluye entradas de otro evento no se anula aquí: se te avisará para que la anules a mano.</Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar} disabled={anulando}>Cancelar</Button>
                <Button color="error" variant="contained" disabled={anulando} onClick={async () => { setAnulando(true); await onConfirmar(solicitud); setAnulando(false) }}>
                    {anulando ? "Anulando…" : "Anular compra y cambiar el QR"}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

function DialogoComentario({ solicitud, onCerrar, onGuardar }) {
    const [texto, setTexto] = useState("")
    const [guardando, setGuardando] = useState(false)
    useEffect(() => setTexto(""), [solicitud])
    if (!solicitud) return null
    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="xs">
            <DialogTitle>Comentar · {solicitud.codigo}</DialogTitle>
            <DialogContent dividers>
                {(solicitud.comentarios || []).map((c, i) => (
                    <Box key={i} mb={1}>
                        <Typography variant="caption" color="text.secondary">{c.autor} · {formatearFecha(c.fecha)}</Typography>
                        <Typography variant="body2">{c.texto}</Typography>
                    </Box>
                ))}
                <TextField fullWidth autoFocus size="small" multiline minRows={3} label="Nuevo comentario" value={texto} onChange={(e) => setTexto(e.target.value)} inputProps={{ maxLength: 1000 }} sx={{ mt: 1 }} />
                <Typography variant="caption" color="text.secondary">Los comentarios quedan en el historial con tu nombre y la hora; no se editan ni se borran. El cliente no los ve.</Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cerrar</Button>
                <Button variant="contained" disabled={guardando || !texto.trim()} onClick={async () => { setGuardando(true); await onGuardar(solicitud, texto); setGuardando(false) }}>Guardar comentario</Button>
            </DialogActions>
        </Dialog>
    )
}

export default function DevolucionDetalle() {
    const { codigoEvento } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("devoluciones")
    const [datos, setDatos] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [actualizando, setActualizando] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState(null)
    const [activo, setActivo] = useState(false)
    const [motivo, setMotivo] = useState("")
    const [instrucciones, setInstrucciones] = useState("")
    const [limite, setLimite] = useState("")
    const [filtro, setFiltro] = useState("")
    const [buscar, setBuscar] = useState("")
    const [editando, setEditando] = useState(null)
    const [comentando, setComentando] = useState(null)
    const [anulando, setAnulando] = useState(null)

    const cargar = useCallback(async (soloLista = false) => {
        soloLista ? setActualizando(true) : setCargando(true)
        try {
            const r = await DevolucionAdmin(codigoEvento)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo cargar" }); return }
            setDatos((prev) => (soloLista && prev ? { ...prev, solicitudes: r.solicitudes, resumen: r.resumen } : r))
            if (!soloLista) { setActivo(r.config.activo); setMotivo(r.config.motivo); setInstrucciones(r.config.instrucciones); setLimite(r.config.fecha_limite) }
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo cargar") })
        } finally {
            setCargando(false); setActualizando(false)
        }
    }, [codigoEvento])

    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])

    const guardar = async () => {
        setGuardando(true); setMensaje(null)
        try {
            const r = await GuardarDevolucion(codigoEvento, { activo, motivo, instrucciones, fecha_limite: limite })
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar" }); return }
            setDatos((prev) => ({ ...prev, config: r.config }))
            setMensaje({ tipo: "success", texto: "Configuración guardada." })
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo guardar") })
        } finally {
            setGuardando(false)
        }
    }

    const cambiarEstado = async (s, estado, nota) => {
        try {
            const r = await CambiarEstadoDevolucion(codigoEvento, s.id, estado, nota)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo actualizar" }); return }
            setEditando(null)
            cargar(true)
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo actualizar") })
        }
    }

    const anularCompra = async (s) => {
        try {
            const r = await AnularCompraDevolucion(codigoEvento, s.id)
            setAnulando(null)
            setMensaje({ tipo: r?.success && r.completa ? "success" : "warning", texto: r?.message || "No se pudo anular la compra" })
            cargar(true)
        } catch (err) {
            setAnulando(null)
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo anular la compra") })
        }
    }

    const comentar = async (s, texto) => {
        try {
            const r = await ComentarDevolucion(codigoEvento, s.id, texto)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar el comentario" }); return }
            setDatos((prev) => ({ ...prev, solicitudes: prev.solicitudes.map((x) => (x.id === s.id ? { ...x, comentarios: [...(x.comentarios || []), r.comentario] } : x)) }))
            setComentando((c) => (c && c.id === s.id ? { ...c, comentarios: [...(c.comentarios || []), r.comentario] } : c))
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo guardar el comentario") })
        }
    }

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return (datos?.solicitudes || []).filter((s) => (!filtro || s.estado === filtro)
            && (!q || [s.codigo, s.cedula, s.nombre, s.email, s.telefono, s.numero_cuenta, s.cedula_titular].some((v) => String(v || "").toLowerCase().includes(q))))
    }, [datos, filtro, buscar])

    const descargar = () => {
        const blob = new Blob([solicitudesACsv(visibles)], { type: "text/csv;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url; a.download = `devoluciones-${codigoEvento}.csv`; a.click()
        URL.revokeObjectURL(url)
    }

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Devoluciones.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    if (!datos) return <Box p={2}><Alert severity="error">{mensaje?.texto || "No se pudo cargar"}</Alert><Button sx={{ mt: 1 }} onClick={() => navigate("/admin/Devoluciones")}>Volver</Button></Box>

    const { evento, resumen, config } = datos
    const cambios = activo !== config.activo || motivo !== config.motivo || instrucciones !== config.instrucciones || limite !== config.fecha_limite
    const enlace = `${window.location.origin}/devolucion/${codigoEvento}`

    return (
        <Box p={2}>
            <Button size="small" startIcon={<ArrowBackIcon />} onClick={() => navigate("/admin/Devoluciones")} sx={{ mb: 1 }}>Eventos</Button>
            <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                {evento.imagen ? <img src={evento.imagen} alt="" style={{ width: 64, height: 44, objectFit: "cover", borderRadius: 4 }} /> : null}
                <Box>
                    <Typography variant="h5">{evento.nombre}</Typography>
                    <Typography variant="body2" color="text.secondary">{evento.codigoEvento} · {evento.estado} · {[evento.lugar, evento.ciudad].filter(Boolean).join(", ")}</Typography>
                </Box>
            </Box>

            {mensaje ? <Alert severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}

            <Paper variant="outlined" sx={{ p: 2, mb: 3, maxWidth: 760 }}>
                <Typography variant="h6" gutterBottom>Página de devolución</Typography>
                <FormControlLabel control={<Switch checked={activo} onChange={(e) => setActivo(e.target.checked)} />} label={activo ? "Habilitada: los clientes pueden pedir su devolución" : "Apagada"} />
                <TextField fullWidth size="small" label="Motivo (lo ve el cliente, ej. El evento fue cancelado)" value={motivo} onChange={(e) => setMotivo(e.target.value)} inputProps={{ maxLength: 500 }} sx={{ mt: 1.5 }} />
                <TextField fullWidth size="small" multiline minRows={3} label="Instrucciones (plazos, tiempo de la devolución, contacto)" value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} inputProps={{ maxLength: 3000 }} sx={{ mt: 1.5 }} />
                <TextField size="small" type="date" label="Último día para solicitarla (opcional)" value={limite} onChange={(e) => setLimite(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ mt: 1.5, width: 280 }} />
                {config.activo && config.vencida ? <Alert severity="warning" sx={{ mt: 1.5 }}>El plazo ya venció: la página muestra que terminó. Cambia la fecha para reabrirla.</Alert> : null}
                <Alert severity="info" sx={{ mt: 2 }}>
                    El cliente pone su cédula y el sistema revisa que tenga entradas <b>pagadas</b> en este evento (compras anuladas o pendientes no cuentan). Solo así se le piden los datos de la cuenta.
                    Una persona solo puede tener una solicitud vigente; si la rechazas, puede enviar otra.
                </Alert>
                <Box display="flex" gap={1.5} mt={2} flexWrap="wrap">
                    <Button variant="contained" onClick={guardar} disabled={guardando || !cambios}>{guardando ? "Guardando…" : "Guardar"}</Button>
                    <Button variant="outlined" startIcon={<OpenInNewIcon />} disabled={!config.activo || cambios} onClick={() => window.open(`/devolucion/${codigoEvento}`, "_blank")}>Abrir página</Button>
                    <Button variant="outlined" disabled={!config.activo || cambios} onClick={() => navigator.clipboard?.writeText(enlace).then(() => setMensaje({ tipo: "success", texto: "Enlace copiado." }))}>Copiar enlace</Button>
                </Box>
                {config.activo ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Enlace para compartir: {enlace}</Typography> : null}
            </Paper>

            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Typography variant="h6">Solicitudes</Typography>
                <Chip size="small" label={`${resumen.total} en total`} variant="outlined" />
                {ESTADOS.map((e) => resumen.por_estado[e] ? <Chip key={e} size="small" color={COLOR[e]} variant={filtro === e ? "filled" : "outlined"} label={`${e}: ${resumen.por_estado[e]}`} onClick={() => setFiltro(filtro === e ? "" : e)} /> : null)}
                <Chip size="small" color="success" variant="outlined" label={`Devuelto: ${dinero(resumen.valor_devuelto)}`} />
                <Chip size="small" color="warning" variant="outlined" label={`Por devolver: ${dinero(resumen.valor_por_devolver)}`} />
                <Box flexGrow={1} />
                <TextField size="small" placeholder="Buscar cédula, nombre, cuenta…" value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ minWidth: 220 }} />
                <Button size="small" variant="outlined" startIcon={actualizando ? <CircularProgress size={14} /> : <RefreshIcon />} disabled={actualizando} onClick={() => cargar(true)}>Actualizar</Button>
                <Button size="small" variant="outlined" startIcon={<DownloadIcon />} disabled={!visibles.length} onClick={descargar}>Descargar CSV</Button>
            </Box>

            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>Código</TableCell><TableCell>Cliente</TableCell><TableCell>Contacto</TableCell><TableCell align="right">Entradas</TableCell>
                            <TableCell align="right">Valor</TableCell><TableCell>Cuenta para devolver</TableCell><TableCell>Estado</TableCell><TableCell>Fecha</TableCell><TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {!visibles.length ? <TableRow><TableCell colSpan={9} align="center">Todavía no hay solicitudes</TableCell></TableRow> : visibles.map((s) => (
                            <TableRow key={s.id} hover>
                                <TableCell><strong>{s.codigo}</strong></TableCell>
                                <TableCell>{s.nombre}<Typography variant="caption" display="block" color="text.secondary">{s.cedula}</Typography></TableCell>
                                <TableCell>{s.telefono}<Typography variant="caption" display="block" color="text.secondary">{s.email}</Typography></TableCell>
                                <TableCell align="right">{s.cantidad}</TableCell>
                                <TableCell align="right">{dinero(s.valor)}</TableCell>
                                <TableCell>
                                    {s.banco} · {s.tipo_cuenta}
                                    <Typography variant="body2" fontWeight={600}>{s.numero_cuenta}</Typography>
                                    <Typography variant="caption" display="block" color="text.secondary">{s.titular} · {s.cedula_titular}</Typography>
                                    {s.titular_distinto ? <Tooltip title="La cuenta es de otra persona (la cédula del titular no es la del comprador). Confirma antes de transferir."><Chip size="small" color="warning" icon={<WarningAmberIcon />} label="Titular distinto" sx={{ mt: 0.5 }} /></Tooltip> : null}
                                    {s.observacion ? <Typography variant="caption" display="block">Comentario del cliente: {s.observacion}</Typography> : null}
                                </TableCell>
                                <TableCell><Chip size="small" color={COLOR[s.estado]} label={s.estado === "Devuelta" ? "Devuelta ✓" : s.estado} />
                                    {s.estado === "Devuelta" ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Compra anulada · QR cambiado" : "Compra sin anular"} sx={{ ml: 0.5 }} /> : null}{s.nota ? <Typography variant="caption" display="block" color="text.secondary">{s.nota}</Typography> : null}
                                    {(s.comentarios || []).slice(-2).map((c, i) => <Typography key={i} variant="caption" display="block" color="text.secondary">💬 {c.autor}: {c.texto}</Typography>)}
                                    {(s.comentarios || []).length > 2 ? <Typography variant="caption" color="text.secondary">…{s.comentarios.length} comentarios en total</Typography> : null}</TableCell>
                                <TableCell>{formatearFecha(s.fecha)}</TableCell>
                                <TableCell><Button size="small" onClick={() => setEditando(s)}>Cambiar estado</Button>
                                    {s.estado === "Devuelta" && !s.compra_anulada ? <Tooltip title="Libera los asientos y cambia el QR para que el boleto no pase en los escáneres"><Button size="small" color="error" onClick={() => setAnulando(s)}>Anular compra</Button></Tooltip> : null}<Button size="small" onClick={() => setComentando(s)}>Comentar{(s.comentarios || []).length ? ` (${s.comentarios.length})` : ""}</Button></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            <DialogoEstado solicitud={editando} onCerrar={() => setEditando(null)} onGuardar={cambiarEstado} />
            <DialogoAnularCompra solicitud={anulando} onCerrar={() => setAnulando(null)} onConfirmar={anularCompra} />
            <DialogoComentario solicitud={comentando} onCerrar={() => setComentando(null)} onGuardar={comentar} />
        </Box>
    )
}
