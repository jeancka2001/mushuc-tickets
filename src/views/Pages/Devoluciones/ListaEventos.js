import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination,
    TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import { EventosActivos } from "utils/Querypanel";

/* Lista de eventos del panel (Devoluciones y Rifa / Sorteo): buscar, filtrar por estado del evento y por el estado propio del modulo,
   ver de un vistazo si esta habilitado y entrar a gestionarlo. Cada modulo pone sus filtros y sus etiquetas. */

const COLOR_ESTADO = { ACTIVO: "success", PROCESO: "info", PROXIMO: "warning", CANCELADO: "error", FINALIZADO: "default" }
const NOMBRE_ESTADO = { ACTIVO: "Activo", PROCESO: "En proceso", PROXIMO: "Próximo", CANCELADO: "Cancelado", FINALIZADO: "Finalizado" }

export default function ListaEventos({ titulo, descripcion, permitido, sinAcceso, estadosCarga, ordenar, cargarResumen, describir, filtros, boton, vacio, arriba = null }) {
    const navigate = useNavigate()
    const [eventos, setEventos] = useState([])
    const [resumen, setResumen] = useState({})
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState("")
    const [buscar, setBuscar] = useState("")
    const [estado, setEstado] = useState("")
    const [extra, setExtra] = useState("")
    const [pagina, setPagina] = useState(0)
    const [porPagina, setPorPagina] = useState(25)

    const cargar = useCallback(async () => {
        setCargando(true); setError("")
        try {
            const [listas, res] = await Promise.all([
                Promise.all(estadosCarga.map((e) => EventosActivos(e).catch(() => null))),
                cargarResumen ? cargarResumen().catch(() => null) : Promise.resolve(null),
            ])
            const porCodigo = new Map()
            listas.forEach((r) => (Array.isArray(r?.data) ? r.data : []).forEach((ev) => porCodigo.set(ev.codigoEvento, ev)))
            setEventos([...porCodigo.values()].sort(ordenar))
            setResumen(res?.data || {})
            if (!porCodigo.size && listas.every((r) => r === null)) setError("No se pudieron cargar los eventos. Revisa tu conexión e inténtalo de nuevo.")
        } finally { setCargando(false) }
    }, [estadosCarga, cargarResumen, ordenar])

    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])
    useEffect(() => { setPagina(0) }, [buscar, estado, extra, porPagina])

    const cuentaEstado = useMemo(() => {
        const c = {}
        eventos.forEach((ev) => { c[ev.estado] = (c[ev.estado] || 0) + 1 })
        return c
    }, [eventos])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        const f = filtros.find((x) => x.valor === extra)
        return eventos.filter((ev) => (!estado || ev.estado === estado)
            && (!f || !f.valor || f.coincide(ev, resumen[ev.codigoEvento]))
            && (!q || [ev.nombreConcierto, ev.codigoEvento, ev.lugarConcierto, ev.cuidadConcert].some((v) => String(v || "").toLowerCase().includes(q))))
    }, [eventos, resumen, buscar, estado, extra, filtros])

    if (!permitido) return <Box p={2}><Alert severity="error">{sinAcceso}</Alert></Box>

    const hayFiltros = buscar || estado || extra
    const pagVisible = visibles.slice(pagina * porPagina, pagina * porPagina + porPagina)

    return (
        <Box p={2}>
            <Typography variant="h5">{titulo}</Typography>
            <Typography variant="body2" color="text.secondary" mb={2} sx={{ maxWidth: 820 }}>{descripcion}</Typography>

            {arriba}

            <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <TextField size="small" placeholder="Buscar evento, código o lugar" value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ flex: "1 1 260px", maxWidth: 380 }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
                <TextField select size="small" label="Estado del evento" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ minWidth: 200 }}>
                    <MenuItem value="">Todos ({eventos.length})</MenuItem>
                    {Object.keys(COLOR_ESTADO).filter((e) => cuentaEstado[e]).map((e) => <MenuItem key={e} value={e}>{NOMBRE_ESTADO[e]} ({cuentaEstado[e]})</MenuItem>)}
                </TextField>
                <TextField select size="small" label={filtros[0] ? filtros[0].titulo : ""} value={extra} onChange={(e) => setExtra(e.target.value)} sx={{ minWidth: 230 }}>
                    {filtros.map((f) => <MenuItem key={f.valor || "todos"} value={f.valor}>{f.texto}{f.valor ? ` (${eventos.filter((ev) => f.coincide(ev, resumen[ev.codigoEvento])).length})` : ""}</MenuItem>)}
                </TextField>
                {hayFiltros ? <Button size="small" onClick={() => { setBuscar(""); setEstado(""); setExtra("") }}>Quitar filtros</Button> : null}
                <Box flexGrow={1} />
                <Typography variant="body2" color="text.secondary">Mostrando <b>{visibles.length}</b> de {eventos.length}</Typography>
                <Tooltip title="Volver a cargar"><span><IconButton size="small" onClick={cargar} disabled={cargando}><RefreshIcon fontSize="small" /></IconButton></span></Tooltip>
            </Paper>

            {error ? <Alert severity="error" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={cargar}>Reintentar</Button>}>{error}</Alert> : null}

            {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : (
                <Paper variant="outlined">
                    <TableContainer sx={{ maxHeight: "68vh" }}>
                        <Table size="small" stickyHeader>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Evento</TableCell>
                                    <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>Fecha</TableCell>
                                    <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Lugar</TableCell>
                                    <TableCell>Estado</TableCell>
                                    <TableCell align="right" />
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {!visibles.length ? (
                                    <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: "text.secondary" }}>{hayFiltros ? "Ningún evento coincide con los filtros." : vacio}</TableCell></TableRow>
                                ) : pagVisible.map((ev) => {
                                    const d = describir(ev, resumen[ev.codigoEvento]) || {}
                                    const ir = () => navigate(boton.ruta(ev))
                                    return (
                                        <TableRow key={ev.codigoEvento} hover sx={{ cursor: "pointer" }} onClick={ir}>
                                            <TableCell sx={{ maxWidth: 360 }}>
                                                <Box display="flex" alignItems="center" gap={1.5}>
                                                    {ev.imagenConcierto ? <img src={ev.imagenConcierto} alt="" loading="lazy" style={{ width: 56, height: 38, objectFit: "cover", borderRadius: 4, flex: "none", background: "#e9edf3" }} /> : <Box sx={{ width: 56, height: 38, borderRadius: 0.5, bgcolor: "action.hover", flex: "none" }} />}
                                                    <Box minWidth={0}>
                                                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere" }}>{ev.nombreConcierto}</Typography>
                                                        <Typography variant="caption" color="text.secondary">{ev.codigoEvento}</Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: "none", sm: "table-cell" }, whiteSpace: "nowrap" }}>{ev.fechaConcierto}{ev.horaConcierto ? ` · ${String(ev.horaConcierto).slice(0, 5)}` : ""}</TableCell>
                                            <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>{[ev.lugarConcierto, ev.cuidadConcert].filter(Boolean).join(", ")}</TableCell>
                                            <TableCell>
                                                <Box display="flex" gap={0.75} flexWrap="wrap">
                                                    <Chip size="small" variant="outlined" color={COLOR_ESTADO[ev.estado] || "default"} label={NOMBRE_ESTADO[ev.estado] || ev.estado} />
                                                    {(d.chips || []).map((c, i) => <Chip key={i} size="small" color={c.color || "default"} variant={c.variante || "filled"} label={c.texto} />)}
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                                <Button size="small" variant="contained" disableElevation startIcon={<SettingsIcon />} onClick={ir}>{boton.texto}</Button>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                    {visibles.length > 10 ? (
                        <TablePagination component="div" count={visibles.length} page={pagina} onPageChange={(_e, p) => setPagina(p)} rowsPerPage={porPagina}
                            onRowsPerPageChange={(e) => setPorPagina(parseInt(e.target.value, 10))} rowsPerPageOptions={[10, 25, 50, 100]} labelRowsPerPage="Por página" />
                    ) : null}
                </Paper>
            )}
        </Box>
    )
}
