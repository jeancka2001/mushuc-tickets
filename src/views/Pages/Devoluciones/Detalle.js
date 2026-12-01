import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Switch, Table,
    TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { puedoVer } from "utils/permisosPaginas";
import {
    AnularCompraDevolucion, CambiarEstadoDevolucion, CambiarEstadoMasivo, ComentarDevolucion, DevolucionAdmin, GuardarDevolucion, ResolverDevolucion, mensajeDevolucion,
} from "utils/DevolucionQuery";
import { solicitudesACsv } from "./csv";
import { AYUDA_ESTADO, COLOR, ESTADOS, coincideDocs, dinero, etiqueta, FILTROS_DOCS, formatearFecha, resumenDocs } from "./estados";
import DocumentosFirma from "./DocumentosFirma";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import VerSolicitud from "./VerSolicitud";
import AutoDocumentos from "./AutoDocumentos";

// Admin > Devoluciones > evento: habilitar la pagina publica y gestionar las solicitudes (ver una en grande, cambiar estados, anular compras).

// Anular la compra de una solicitud ya devuelta: libera asientos y cambia el QR de cada entrada.
// Con varias compras pregunta primero cuales (una, varias o todas).
function DialogoAnularCompra({ solicitud, onCerrar, onConfirmar }) {
    const [anulando, setAnulando] = useState(false)
    const [sel, setSel] = useState(() => new Set())
    useEffect(() => { setSel(new Set()); setAnulando(false) }, [solicitud?.id])
    if (!solicitud) return null
    const ventas = solicitud.ventas || []
    const pendientes = (ventas.length ? ventas.map((v) => ({ id: Number(v.id), entradas: v.entradas, anulada: v.liberada ?? v.estado_pago === "Anulado", mixta: v.incluye_otros_eventos })) : (solicitud.compra_ids || []).map((id) => ({ id: Number(id), anulada: false })))
        .filter((c) => !c.anulada)
    const varias = pendientes.length > 1
    const elegidas = varias ? pendientes.filter((c) => sel.has(c.id)).map((c) => c.id) : pendientes.map((c) => c.id)
    const todas = varias && elegidas.length === pendientes.length
    const alternar = (id) => setSel((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
    return (
        <Dialog open onClose={(_e, motivo) => { if (!anulando && motivo !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm">
            <DialogTitle>Devolución completada: {solicitud.nombre}</DialogTitle>
            <DialogContent dividers>
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Como ya se devolvió el dinero, la compra queda en estado <b>Devuelto</b>: sus asientos quedan libres y <b>cada entrada recibe un QR nuevo</b>,
                    así el boleto que tiene el cliente (PDF o impreso) <b>ya no pasa en los escáneres</b>, ni siquiera si el asiento se vuelve a vender.
                </Alert>
                {varias ? (
                    <>
                        <Typography variant="body2" fontWeight={600}>Este cliente tiene {pendientes.length} compras. ¿Cuál das por completada?</Typography>
                        <FormControlLabel sx={{ display: "block", mt: 0.5 }} label={<b>Completar todas ({pendientes.length})</b>}
                            control={<Checkbox checked={todas} indeterminate={!todas && elegidas.length > 0} onChange={() => setSel(todas ? new Set() : new Set(pendientes.map((c) => c.id)))} />} />
                        {pendientes.map((c) => (
                            <FormControlLabel key={c.id} sx={{ display: "block", ml: 2 }} control={<Checkbox checked={sel.has(c.id)} onChange={() => alternar(c.id)} />}
                                label={<span>Compra <b>{c.id}</b>{c.entradas ? ` · ${c.entradas} entrada(s) de este evento` : ""}{c.mixta ? " · incluye otro evento (no se anula aquí)" : ""}</span>} />
                        ))}
                    </>
                ) : <Typography variant="body2">Compra a completar: <b>{pendientes.map((c) => c.id).join(", ") || "—"}</b></Typography>}
                <Typography variant="body2" mt={1.5}>Después de completar la devolución, vuelve a descargar los códigos para los escáneres (Evento → Boletos físicos / escáner). Esta acción no se puede deshacer.</Typography>
                <Typography variant="caption" color="text.secondary" display="block" mt={1}>Si una compra incluye entradas de otro evento no se anula aquí: se te avisará para que la anules a mano.</Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar} disabled={anulando}>Cancelar</Button>
                <Button color="error" variant="contained" disabled={anulando || !elegidas.length} onClick={async () => { setAnulando(true); await onConfirmar(solicitud, varias ? elegidas : undefined); setAnulando(false) }}>
                    {anulando ? "Completando…" : elegidas.length > 1 ? `Completar ${elegidas.length} devoluciones y cambiar el QR` : "Devolución completada: cambiar el QR"}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

// Cambiar el estado de varias solicitudes a la vez
function DialogoMasivo({ cantidad, abierto, onCerrar, onConfirmar }) {
    const [estado, setEstado] = useState("En proceso")
    const [nota, setNota] = useState("")
    const [guardando, setGuardando] = useState(false)
    useEffect(() => { if (abierto) { setEstado("En proceso"); setNota("") } }, [abierto])
    if (!abierto) return null
    return (
        <Dialog open onClose={(_e, motivo) => { if (!guardando && motivo !== "backdropClick") onCerrar() }} fullWidth maxWidth="xs">
            <DialogTitle>Cambiar el estado de {cantidad} solicitud(es)</DialogTitle>
            <DialogContent dividers>
                <TextField select fullWidth size="small" label="Nuevo estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ mb: 2 }}>
                    {ESTADOS.map((e) => <MenuItem key={e} value={e}>{etiqueta(e)}</MenuItem>)}
                </TextField>
                <TextField fullWidth size="small" multiline minRows={2} label="Nota para todas (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} helperText="Si la dejas vacía, cada solicitud conserva su nota." />
                <Alert severity={estado === "Devuelta" ? "success" : "info"} sx={{ mt: 2 }}>{AYUDA_ESTADO[estado]}</Alert>
                {estado === "Devuelta" ? <Alert severity="warning" sx={{ mt: 1 }}>Al marcarlas como resueltas, sus compras pasan al estado <b>Devuelto</b>: dejan de sumar en las ventas y quedan registradas en la Factura Final. Para liberar los asientos y cambiar el QR, anula cada compra abriendo la solicitud con "Ver".</Alert> : null}
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
                <Button variant="contained" disabled={guardando} onClick={async () => { setGuardando(true); await onConfirmar(estado, nota); setGuardando(false) }}>{guardando ? "Guardando…" : `Pasar a ${etiqueta(estado)}`}</Button>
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
    const [buscar, setBuscar] = useState(() => new URLSearchParams(window.location.search).get("buscar") || "") // llega asi desde la ficha del cliente
    const [viendoId, setViendoId] = useState(() => Number(new URLSearchParams(window.location.search).get("ver")) || null) // desde la lista general
    const [versionDocs, setVersionDocs] = useState(0)
    const [anulando, setAnulando] = useState(null)
    const [elegidas, setElegidas] = useState(() => new Set())
    const [masivo, setMasivo] = useState(false)
    const [filtroDocs, setFiltroDocs] = useState("")
    const [docs, setDocs] = useState(null) // null = cerrado | arreglo con las solicitudes a las que se enviara (vacio = solo administrar documentos)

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

    // Los correos de documentos salen en segundo plano (uno por uno): mientras haya alguno "Pendiente" se vuelve a consultar solo
    const hayPendientes = (datos?.solicitudes || []).some((x) => x.docs_estado === "Pendiente" || x.res_correo_estado === "Pendiente")
    useEffect(() => {
        if (!hayPendientes) return undefined
        let veces = 0 // tope: si un envio se quedo trabado, no se consulta para siempre
        const t = setInterval(() => { veces += 1; if (veces > 24) clearInterval(t); else cargar(true) }, 5000)
        return () => clearInterval(t)
    }, [hayPendientes, cargar])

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
            setMensaje({ tipo: r.compras_omitidas?.length ? "warning" : "success", texto: `${s.codigo} pasó a ${estado}.${r.compras_marcadas ? ` ${r.compras_marcadas} compra(s) quedaron en estado Devuelto.` : ""}${r.compras_omitidas?.length ? ` La compra ${r.compras_omitidas.join(", ")} incluye otro evento y NO se marcó Devuelto: revísala a mano.` : ""}` })
            await cargar(true)
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo actualizar") })
        }
    }

    // Resolver: pasa a Resuelto con valor, comprobante y aviso por correo opcionales. Devuelve true si salio bien o el texto del problema.
    const resolver = async (s, datos) => {
        try {
            const r = await ResolverDevolucion(codigoEvento, s.id, datos)
            if (!r?.success) return r?.message || "No se pudo completar"
            setMensaje({ tipo: r.compras_omitidas?.length ? "warning" : "success", texto: `${s.codigo} está resuelto${r.compras_marcadas ? `, ${r.compras_marcadas} compra(s) en estado Devuelto` : ""}${r.compras_omitidas?.length ? ` (la compra ${r.compras_omitidas.join(", ")} incluye otro evento y NO se marcó: revísala a mano)` : ""}${datos.notificar ? ". Se está enviando el aviso al cliente (pulsa Actualizar para ver el resultado)" : ""}.` })
            await cargar(true)
            return true
        } catch (err) {
            return mensajeDevolucion(err, "No se pudo completar. Revisa tu conexión e inténtalo de nuevo.")
        }
    }

    const cambiarMasivo = async (estado, nota) => {
        try {
            const r = await CambiarEstadoMasivo(codigoEvento, elegidasVisibles, estado, nota)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudieron actualizar" }); return }
            setMasivo(false)
            setElegidas(new Set())
            setMensaje({ tipo: "success", texto: `${r.actualizadas} solicitud(es) pasaron a ${estado}.${r.compras_marcadas ? ` ${r.compras_marcadas} compra(s) quedaron en estado Devuelto.` : ""}` })
            await cargar(true)
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudieron actualizar") })
        }
    }

    const anularCompra = async (s, compras) => {
        try {
            const r = await AnularCompraDevolucion(codigoEvento, s.id, compras)
            setAnulando(null)
            setMensaje({ tipo: r?.success && r.completa ? "success" : "warning", texto: r?.message || "No se pudo completar la devolución" })
            await cargar(true)
        } catch (err) {
            setAnulando(null)
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo anular la compra") })
        }
    }

    // Devuelve false si fallo, para que el cuadro no borre lo escrito
    const comentar = async (s, texto) => {
        try {
            const r = await ComentarDevolucion(codigoEvento, s.id, texto)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar el comentario" }); return false }
            setDatos((prev) => ({ ...prev, solicitudes: prev.solicitudes.map((x) => (x.id === s.id ? { ...x, comentarios: [...(x.comentarios || []), r.comentario] } : x)) }))
            return true
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo guardar el comentario") })
            return false
        }
    }

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return (datos?.solicitudes || []).filter((s) => (!filtro || s.estado === filtro)
            && (!filtroDocs || coincideDocs(s, filtroDocs))
            && (!q || [s.codigo, s.cedula, s.nombre, s.email, s.telefono, s.numero_cuenta, s.cedula_titular, ...(s.compra_ids || [])].some((v) => String(v || "").toLowerCase().includes(q))))
    }, [datos, filtro, filtroDocs, buscar])

    // La seleccion solo cuenta lo que existe (si se filtra o se actualiza, lo que ya no esta se descarta al usar)
    const idsVisibles = useMemo(() => visibles.map((s) => s.id), [visibles])
    const elegidasVisibles = idsVisibles.filter((id) => elegidas.has(id))
    const todasMarcadas = idsVisibles.length > 0 && elegidasVisibles.length === idsVisibles.length
    const alternarTodas = () => setElegidas(todasMarcadas ? new Set([...elegidas].filter((id) => !idsVisibles.includes(id))) : new Set([...elegidas, ...idsVisibles]))
    const alternar = (id) => setElegidas((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })

    const indiceVer = visibles.findIndex((s) => s.id === viendoId)
    const viendo = viendoId ? (datos?.solicitudes || []).find((s) => s.id === viendoId) || null : null

    const descargar = () => {
        const lista = elegidasVisibles.length ? visibles.filter((s) => elegidas.has(s.id)) : visibles
        const blob = new Blob([solicitudesACsv(lista)], { type: "text/csv;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url; a.download = `devoluciones-${codigoEvento}.csv`; a.click()
        URL.revokeObjectURL(url)
    }

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Devoluciones.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    if (!datos) return <Box p={2}><Alert severity="error">{mensaje?.texto || "No se pudo cargar"}</Alert><Button sx={{ mt: 1 }} onClick={() => navigate("/admin/Devoluciones")}>Volver</Button></Box>

    const { evento, resumen, config, auto } = datos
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
                    Una persona solo puede tener una solicitud vigente; si la rechazas o se cancela, puede enviar otra.
                </Alert>
                <Box display="flex" gap={1.5} mt={2} flexWrap="wrap">
                    <Button variant="contained" onClick={guardar} disabled={guardando || !cambios}>{guardando ? "Guardando…" : "Guardar"}</Button>
                    <Button variant="outlined" startIcon={<OpenInNewIcon />} disabled={!config.activo || cambios} onClick={() => window.open(`/devolucion/${codigoEvento}`, "_blank")}>Abrir página</Button>
                    <Button variant="outlined" disabled={!config.activo || cambios} onClick={() => navigator.clipboard?.writeText(enlace).then(() => setMensaje({ tipo: "success", texto: "Enlace copiado." }))}>Copiar enlace</Button>
                </Box>
                {config.activo ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Enlace para compartir: {enlace}</Typography> : null}
            </Paper>

            <AutoDocumentos key={codigoEvento} codigoEvento={codigoEvento} auto={auto} solicitudes={datos.solicitudes} version={versionDocs}
                onAdministrarDocumentos={() => setDocs({ ids: [], nuevaRonda: false })} onMensaje={setMensaje}
                onGuardado={(nuevo) => { if (nuevo) setDatos((prev) => ({ ...prev, auto: nuevo })); else setTimeout(() => cargar(true), 3000) }} />

            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Typography variant="h6">Solicitudes</Typography>
                <Chip size="small" label={`${resumen.total} en total`} variant="outlined" />
                {ESTADOS.map((e) => resumen.por_estado[e] ? <Chip key={e} size="small" color={COLOR[e]} variant={filtro === e ? "filled" : "outlined"} label={`${etiqueta(e)}: ${resumen.por_estado[e]}`} onClick={() => setFiltro(filtro === e ? "" : e)} /> : null)}
                <Chip size="small" color="success" variant="outlined" label={`Devuelto: ${dinero(resumen.valor_devuelto)}`} />
                <Chip size="small" color="warning" variant="outlined" label={`Por devolver: ${dinero(resumen.valor_por_devolver)}`} />
                <Box flexGrow={1} />
                <TextField size="small" placeholder="Buscar cédula, nombre, cuenta, compra…" value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ minWidth: 240 }} />
                <Button size="small" variant="outlined" startIcon={actualizando ? <CircularProgress size={14} /> : <RefreshIcon />} disabled={actualizando} onClick={() => cargar(true)}>Actualizar</Button>
                <Button size="small" variant="outlined" onClick={() => setDocs({ ids: [], nuevaRonda: false })}>Documentos para firmar</Button>
                <Button size="small" variant="outlined" startIcon={<DownloadIcon />} disabled={!visibles.length} onClick={descargar}>
                    {elegidasVisibles.length ? `Descargar CSV (${elegidasVisibles.length} elegidas)` : "Descargar CSV"}
                </Button>
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <TextField select size="small" label="Filtrar por estado" value={filtro} onChange={(e) => setFiltro(e.target.value)} sx={{ minWidth: 230 }}>
                    <MenuItem value="">Todos los estados ({resumen.total})</MenuItem>
                    {ESTADOS.map((e) => <MenuItem key={e} value={e}>{etiqueta(e)} ({resumen.por_estado[e] || 0})</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Filtrar por documentos" value={filtroDocs} onChange={(e) => setFiltroDocs(e.target.value)} sx={{ minWidth: 240 }}>
                    {FILTROS_DOCS.map((f) => <MenuItem key={f.valor || "todos"} value={f.valor}>{f.texto}</MenuItem>)}
                </TextField>
                <Typography variant="body2" color="text.secondary">Mostrando <b>{visibles.length}</b> de {resumen.total}</Typography>
                {filtro || filtroDocs || buscar ? <Button size="small" onClick={() => { setFiltro(""); setFiltroDocs(""); setBuscar("") }}>Quitar filtros</Button> : null}
            </Paper>

            {elegidasVisibles.length ? (
                <Alert severity="info" sx={{ mb: 1.5 }} action={
                    <>
                        <Button color="inherit" size="small" onClick={() => setMasivo(true)}>Cambiar estado</Button>
                        <Button color="inherit" size="small" onClick={() => setDocs({ ids: elegidasVisibles, nuevaRonda: false })}>Enviar documentos</Button>
                        <Button color="inherit" size="small" onClick={() => setElegidas(new Set())}>Quitar selección</Button>
                    </>
                }>
                    <b>{elegidasVisibles.length}</b> solicitud(es) elegida(s){todasMarcadas ? " (todas las de la lista)" : ""}.
                    {!todasMarcadas ? <Button size="small" onClick={() => setElegidas(new Set([...elegidas, ...idsVisibles]))}>Elegir las {idsVisibles.length} de la lista</Button> : null}
                </Alert>
            ) : null}

            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell padding="checkbox"><Checkbox size="small" checked={todasMarcadas} indeterminate={!todasMarcadas && elegidasVisibles.length > 0} disabled={!visibles.length} onChange={alternarTodas} inputProps={{ "aria-label": "Elegir todas las solicitudes de la lista" }} /></TableCell>
                            <TableCell>Código</TableCell><TableCell>Cliente</TableCell><TableCell>Contacto</TableCell><TableCell align="right">Entradas</TableCell>
                            <TableCell align="right">Valor entradas</TableCell><TableCell>Cuenta para devolver</TableCell><TableCell>Estado</TableCell><TableCell>Fecha</TableCell><TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {!visibles.length ? <TableRow><TableCell colSpan={10} align="center">Todavía no hay solicitudes</TableCell></TableRow> : visibles.map((s) => (
                            <TableRow key={s.id} hover selected={elegidas.has(s.id)} sx={s.estado === "Devuelta" ? { bgcolor: "rgba(46, 125, 50, 0.10)", "&:hover": { bgcolor: "rgba(46, 125, 50, 0.16)" }, "& > td:first-of-type": { borderLeft: "4px solid #2e7d32" } } : undefined}>
                                <TableCell padding="checkbox"><Checkbox size="small" checked={elegidas.has(s.id)} onChange={() => alternar(s.id)} inputProps={{ "aria-label": `Elegir ${s.codigo}` }} /></TableCell>
                                <TableCell><strong>{s.codigo}</strong></TableCell>
                                <TableCell>{s.nombre}<Typography variant="caption" display="block" color="text.secondary">{s.cedula}</Typography></TableCell>
                                <TableCell>{s.telefono}<Typography variant="caption" display="block" color="text.secondary">{s.email}</Typography></TableCell>
                                <TableCell align="right">{s.cantidad}</TableCell>
                                <TableCell align="right">{dinero(s.valor)}<Typography variant="caption" display="block" color="text.secondary">Total pagado {dinero(s.total_pagado)}</Typography></TableCell>
                                <TableCell>
                                    {s.banco} · {s.tipo_cuenta}
                                    <Typography variant="body2" fontWeight={600}>{s.numero_cuenta}</Typography>
                                    <Typography variant="caption" display="block" color="text.secondary">{s.titular} · {s.cedula_titular}</Typography>
                                    {s.titular_distinto ? <Chip size="small" color="warning" icon={<WarningAmberIcon />} label="Titular distinto" sx={{ mt: 0.5 }} /> : null}
                                </TableCell>
                                <TableCell>
                                    <Chip size="small" color={COLOR[s.estado]} label={s.estado === "Devuelta" ? "Resuelto ✓" : etiqueta(s.estado)} />
                                    {s.estado === "Devuelta" ? <Chip size="small" variant="outlined" color={s.compra_anulada ? "success" : "warning"} label={s.compra_anulada ? "Devolución completada" : "Falta completar"} sx={{ ml: 0.5 }} /> : null}
                                    {s.estado === "Devuelta" && s.res_correo_estado ? <Chip size="small" variant="outlined" color={s.res_correo_estado === "Enviado" ? "success" : s.res_correo_estado === "Pendiente" ? "info" : "warning"} label={s.res_correo_estado === "Enviado" ? "Cliente avisado" : s.res_correo_estado === "Pendiente" ? "Avisando…" : "Aviso falló"} sx={{ ml: 0.5, mt: 0.5 }} /> : null}
                                    {(() => { const d = resumenDocs(s); return (
                                        <Box mt={0.5} display="flex" gap={0.5} flexWrap="wrap">
                                            <Chip size="small" variant="outlined" color={d.color} label={d.texto} />
                                            {d.recibidos ? <Chip size="small" color="success" clickable onClick={() => setViendoId(s.id)} label={`Recibió ${d.recibidos} archivo(s) · ver`} /> : (s.docs_estado === "Enviado" ? <Chip size="small" variant="outlined" label="Sin archivos aún" /> : null)}
                                        </Box>) })()}
                                    {s.nota ? <Typography variant="caption" display="block" color="text.secondary">{s.nota}</Typography> : null}
                                    {(s.comentarios || []).length ? <Typography variant="caption" display="block" color="text.secondary">💬 {s.comentarios.length} comentario(s)</Typography> : null}
                                </TableCell>
                                <TableCell>{formatearFecha(s.fecha)}</TableCell>
                                <TableCell><Button size="small" variant="outlined" startIcon={<VisibilityIcon fontSize="small" />} onClick={() => setViendoId(s.id)}>Ver</Button></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            <VerSolicitud solicitud={viendo} onCerrar={() => setViendoId(null)} onGuardarEstado={cambiarEstado} onResolver={resolver} onComentar={comentar} onAnularCompra={setAnulando} onActualizar={() => cargar(true)} actualizando={actualizando} onDocumentos={(s, nueva) => setDocs({ ids: [s.id], nuevaRonda: !!nueva })} codigoEvento={codigoEvento}
                onCopiado={(texto) => setMensaje({ tipo: "success", texto })}
                anterior={indiceVer > 0 ? () => setViendoId(visibles[indiceVer - 1].id) : null}
                siguiente={indiceVer >= 0 && indiceVer < visibles.length - 1 ? () => setViendoId(visibles[indiceVer + 1].id) : null} />
            <DialogoAnularCompra solicitud={anulando} onCerrar={() => setAnulando(null)} onConfirmar={anularCompra} />
            {docs ? <DocumentosFirma codigoEvento={codigoEvento} ids={docs.ids} nuevaRonda={docs.nuevaRonda} esAdmin={["admin", "super_admin"].includes(String(clienteInfo()?.perfil || "").toLowerCase())} onCerrar={() => { setDocs(null); setVersionDocs((v) => v + 1) }}
                onEnviado={(texto) => { setDocs(null); setMensaje({ tipo: "success", texto }); setTimeout(() => cargar(true), 4000) }} /> : null}
            <DialogoMasivo abierto={masivo} cantidad={elegidasVisibles.length} onCerrar={() => setMasivo(false)} onConfirmar={cambiarMasivo} />
        </Box>
    )
}
