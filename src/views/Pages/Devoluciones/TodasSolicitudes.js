import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import { puedoVer } from "utils/permisosPaginas";
import { DevolucionesTodas, mensajeDevolucion } from "utils/DevolucionQuery";
import { COLOR, ESTADOS, FILTROS_DOCS, coincideDocs, dinero, etiqueta, formatearFecha, resumenDocs } from "./estados";
import { POR_ATENDER, descargarExcel, diaDe, diasEsperando, totales } from "./reporte";
import { solicitudesACsv } from "./csv";

/* Admin > Devoluciones > Solicitudes: todas las devoluciones de todos los eventos. Abre en "Por atender", con las mas
   antiguas primero; cada una se gestiona en la pagina de su evento (se abre directamente). */

const Cifra = ({ titulo, valor, activo, onClick }) => (
    <Paper variant="outlined" component={onClick ? "button" : "div"} type={onClick ? "button" : undefined} onClick={onClick}
        sx={{ p: 1.5, textAlign: "left", font: "inherit", cursor: onClick ? "pointer" : "default", borderColor: activo ? "primary.main" : "divider", borderWidth: activo ? 2 : 1, bgcolor: "background.paper" }}>
        <Typography variant="caption" color="text.secondary" display="block">{titulo}</Typography>
        <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.3 }}>{valor}</Typography>
    </Paper>
)

export default function TodasSolicitudes() {
    const navigate = useNavigate()
    const permitido = puedoVer("devoluciones")
    const [lista, setLista] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState("")
    const [estado, setEstado] = useState("por_atender")
    const [evento, setEvento] = useState("")
    const [docs, setDocs] = useState("")
    const [desde, setDesde] = useState("")
    const [hasta, setHasta] = useState("")
    const [buscar, setBuscar] = useState("")
    const [pagina, setPagina] = useState(0)
    const [porPagina, setPorPagina] = useState(50)

    const cargar = useCallback(async () => {
        setCargando(true); setError("")
        try {
            const r = await DevolucionesTodas()
            if (!r?.success) { setError(r?.message || "No se pudieron cargar las devoluciones"); return }
            setLista(r.solicitudes || [])
        } catch (err) {
            setError(mensajeDevolucion(err, "No se pudieron cargar las devoluciones"))
        } finally {
            setCargando(false)
        }
    }, [])
    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])
    useEffect(() => { setPagina(0) }, [estado, evento, docs, desde, hasta, buscar, porPagina])

    const eventos = useMemo(() => {
        const m = new Map()
        lista.forEach((s) => m.set(s.codigoEvento, { codigo: s.codigoEvento, nombre: s.evento, n: (m.get(s.codigoEvento)?.n || 0) + 1 }))
        return [...m.values()].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)))
    }, [lista])

    // Las cifras de arriba respetan el evento y las fechas elegidas, no el filtro de estado
    const base = useMemo(() => lista.filter((s) => {
        const dia = diaDe(s.fecha)
        return (!evento || s.codigoEvento === evento) && (!desde || dia >= desde) && (!hasta || dia <= hasta)
    }), [lista, evento, desde, hasta])
    const t = useMemo(() => totales(base), [base])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        const filtradas = base.filter((s) => (estado === "" || (estado === "por_atender" ? POR_ATENDER.includes(s.estado) : s.estado === estado))
            && (!docs || coincideDocs(s, docs))
            && (!q || [s.codigo, s.cedula, s.nombre, s.email, s.telefono, s.numero_cuenta, s.cedula_titular, s.evento, ...(s.compra_ids || [])].some((v) => String(v || "").toLowerCase().includes(q))))
        // Por atender: primero la que mas lleva esperando
        return estado === "por_atender" ? [...filtradas].sort((a, b) => a.id - b.id) : filtradas
    }, [base, estado, docs, buscar])

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Devoluciones.</Alert></Box>

    const nombreArchivo = `devoluciones-${evento || "todas"}-${new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" })}`
    const descargarCsv = () => {
        const url = URL.createObjectURL(new Blob([solicitudesACsv(visibles)], { type: "text/csv;charset=utf-8" }))
        const a = document.createElement("a")
        a.href = url; a.download = `${nombreArchivo}.csv`; a.click()
        URL.revokeObjectURL(url)
    }
    const abrir = (s) => navigate(`/admin/Devoluciones/${s.codigoEvento}?ver=${s.id}`)
    const hayFiltros = estado !== "por_atender" || evento || docs || desde || hasta || buscar

    return (
        <Box p={2}>
            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Typography variant="h5">Solicitudes de devolución</Typography>
                <Box flexGrow={1} />
                <Button size="small" variant="outlined" startIcon={cargando ? <CircularProgress size={14} /> : <RefreshIcon />} disabled={cargando} onClick={cargar}>Actualizar</Button>
                <Button size="small" variant="contained" disableElevation startIcon={<DownloadIcon />} disabled={!visibles.length}
                    onClick={() => descargarExcel(visibles, nombreArchivo).catch(() => setError("No se pudo crear el archivo de Excel"))}>Reporte Excel ({visibles.length})</Button>
                <Button size="small" variant="outlined" disabled={!visibles.length} onClick={descargarCsv}>CSV</Button>
            </Box>

            {error ? <Alert severity="error" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={cargar}>Reintentar</Button>}>{error}</Alert> : null}

            <Box display="grid" gap={1.5} mb={1.5} sx={{ gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" } }}>
                <Cifra titulo="Por atender" valor={t.porAtender} activo={estado === "por_atender" && !docs} onClick={() => { setEstado("por_atender"); setDocs("") }} />
                <Cifra titulo="Con documentos recibidos" valor={t.conDocumentos} activo={estado === "Documentos recibidos"} onClick={() => { setEstado("Documentos recibidos"); setDocs("") }} />
                <Cifra titulo="Sin documentos enviados" valor={t.sinEnviar} activo={docs === "sin_enviar"} onClick={() => { setEstado("por_atender"); setDocs("sin_enviar") }} />
                <Cifra titulo="Valor por devolver" valor={dinero(t.valorPorDevolver)} />
                <Cifra titulo="Valor devuelto" valor={dinero(t.valorDevuelto)} activo={estado === "Devuelta"} onClick={() => { setEstado("Devuelta"); setDocs("") }} />
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <TextField select size="small" label="Evento" value={evento} onChange={(e) => setEvento(e.target.value)} sx={{ minWidth: 240, maxWidth: 360 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
                    <MenuItem value="">Todos los eventos ({lista.length})</MenuItem>
                    {eventos.map((e) => <MenuItem key={e.codigo} value={e.codigo}>{e.nombre} ({e.n})</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ minWidth: 200 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
                    <MenuItem value="por_atender">Por atender</MenuItem>
                    <MenuItem value="">Todos</MenuItem>
                    {ESTADOS.map((e) => <MenuItem key={e} value={e}>{etiqueta(e)}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Documentos" value={docs} onChange={(e) => setDocs(e.target.value)} sx={{ minWidth: 220 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
                    {FILTROS_DOCS.map((f) => <MenuItem key={f.valor || "todos"} value={f.valor}>{f.texto}</MenuItem>)}
                </TextField>
                <TextField size="small" type="date" label="Desde" value={desde} onChange={(e) => setDesde(e.target.value)} InputLabelProps={{ shrink: true }} />
                <TextField size="small" type="date" label="Hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} InputLabelProps={{ shrink: true }} />
                <TextField size="small" placeholder="Buscar cédula, nombre, cuenta, compra…" value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ flex: "1 1 240px" }} />
                {hayFiltros ? <Button size="small" onClick={() => { setEstado("por_atender"); setEvento(""); setDocs(""); setDesde(""); setHasta(""); setBuscar("") }}>Quitar filtros</Button> : null}
            </Paper>

            <Paper variant="outlined">
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Solicitud</TableCell><TableCell>Evento</TableCell><TableCell>Cliente</TableCell><TableCell align="right">Valor</TableCell>
                                <TableCell>Cuenta</TableCell><TableCell>Estado</TableCell><TableCell>Registrada</TableCell><TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {!visibles.length ? (
                                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4, color: "text.secondary" }}>{cargando ? "Cargando…" : hayFiltros ? "Ninguna solicitud coincide con los filtros." : "No hay devoluciones por atender."}</TableCell></TableRow>
                            ) : visibles.slice(pagina * porPagina, pagina * porPagina + porPagina).map((s) => {
                                const d = resumenDocs(s)
                                const dias = diasEsperando(s.fecha)
                                return (
                                    <TableRow key={s.id} hover sx={{ cursor: "pointer" }} onClick={() => abrir(s)}>
                                        <TableCell><strong>{s.codigo}</strong></TableCell>
                                        <TableCell sx={{ maxWidth: 240 }}>{s.evento}</TableCell>
                                        <TableCell>{s.nombre}<Typography variant="caption" display="block" color="text.secondary">{s.cedula} · {s.telefono}</Typography></TableCell>
                                        <TableCell align="right">{dinero(s.valor)}<Typography variant="caption" display="block" color="text.secondary">{s.cantidad} entrada(s)</Typography></TableCell>
                                        <TableCell>{s.banco}<Typography variant="caption" display="block" color="text.secondary">{s.numero_cuenta}</Typography>
                                            {s.titular_distinto ? <Chip size="small" color="warning" label="Titular distinto" /> : null}</TableCell>
                                        <TableCell>
                                            <Box display="flex" gap={0.5} flexWrap="wrap">
                                                <Chip size="small" color={COLOR[s.estado]} label={etiqueta(s.estado)} />
                                                <Chip size="small" variant="outlined" color={d.color} label={d.recibidos ? `${d.recibidos} archivo(s)` : d.texto} />
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ whiteSpace: "nowrap" }}>{formatearFecha(s.fecha)}
                                            {POR_ATENDER.includes(s.estado) ? <Typography variant="caption" display="block" color={dias >= 7 ? "error" : "text.secondary"}>{dias === 0 ? "hoy" : `hace ${dias} día(s)`}</Typography> : null}</TableCell>
                                        <TableCell align="right"><Button size="small" variant="outlined" onClick={(e) => { e.stopPropagation(); abrir(s) }}>Gestionar</Button></TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
                {visibles.length > 25 ? (
                    <TablePagination component="div" count={visibles.length} page={pagina} onPageChange={(_e, p) => setPagina(p)} rowsPerPage={porPagina}
                        onRowsPerPageChange={(e) => setPorPagina(parseInt(e.target.value, 10))} rowsPerPageOptions={[25, 50, 100, 200]} labelRowsPerPage="Por página" />
                ) : null}
            </Paper>
        </Box>
    )
}
