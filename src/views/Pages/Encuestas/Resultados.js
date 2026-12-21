import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, Paper, Switch, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PrintIcon from "@mui/icons-material/Print";
import RefreshIcon from "@mui/icons-material/Refresh";
import { puedoVer } from "utils/permisosPaginas";
import { EstadoEncuesta, RespuestasEncuesta, ResultadosEncuesta, enlaceEncuesta, mensajeEncuesta } from "utils/EncuestasQuery";
import { BarrasH, Columnas, Dona, Linea, PALETA, fmtPct } from "./graficos";
import { descargarExcel } from "./exportar";
import { nombreTipo } from "../Encuesta/temas";

/* Admin > Encuestas > estadisticas: totales, respuestas por dia, y por pregunta barras o pastel (opciones), columnas (escala),
   lista de textos. Filtro por fechas, tabla de respuestas individuales, Excel y PDF (imprimir). */

const fechaHora = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" }) : "—" }
const CSS_IMPRIMIR = `
@media print {
  body * { visibility: hidden !important; }
  #enc-reporte, #enc-reporte * { visibility: visible !important; }
  #enc-reporte { position: absolute; left: 0; top: 0; width: 100%; }
  .enc-no-imprimir { display: none !important; }
  .enc-pregunta-res { break-inside: avoid; page-break-inside: avoid; }
}`

function PreguntaResultado({ r, n }) {
    const [vista, setVista] = useState("barras")
    const [verTodas, setVerTodas] = useState(false)
    const [q, setQ] = useState("")
    const cuerpo = (() => {
        if (r.respuestas) {
            const lista = r.respuestas.filter((x) => !q || x.valor.toLowerCase().includes(q.toLowerCase()))
            const mostrar = verTodas ? lista : lista.slice(0, 8)
            return (
                <>
                    {r.respuestas.length > 8 ? <TextField className="enc-no-imprimir" size="small" placeholder="Buscar en las respuestas" value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 1.5, maxWidth: 320 }} /> : null}
                    {!r.respuestas.length ? <Typography variant="body2" color="text.secondary">Nadie respondió esta pregunta todavía.</Typography> : null}
                    <Box display="grid" gap={1}>
                        {mostrar.map((x, i) => <Box key={i} sx={{ p: 1.25, borderRadius: 1.5, bgcolor: "action.hover", borderLeft: "3px solid", borderLeftColor: PALETA[0] }}><Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.valor}</Typography></Box>)}
                    </Box>
                    {lista.length > 8 ? <Button className="enc-no-imprimir" size="small" sx={{ mt: 1 }} onClick={() => setVerTodas(!verTodas)}>{verTodas ? "Ver menos" : `Ver las ${lista.length} respuestas`}</Button> : null}
                    {r.respondieron > r.respuestas.length ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Se muestran las últimas {r.respuestas.length}; todas están en el Excel.</Typography> : null}
                </>
            )
        }
        if (r.valores) {
            const datos = r.valores.map((v) => ({ etiqueta: String(v.valor), n: v.n, pct: v.pct }))
            return (
                <>
                    <Box display="flex" gap={2} flexWrap="wrap" mb={2}>
                        <Paper variant="outlined" sx={{ p: 1.5, minWidth: 140 }}><Typography variant="caption" color="text.secondary">Promedio</Typography><Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1.1 }}>{r.promedio ?? "—"}</Typography><Typography variant="caption" color="text.secondary">de {r.max}</Typography></Paper>
                        {r.nps ? (
                            <Paper variant="outlined" sx={{ p: 1.5, minWidth: 220 }}>
                                <Typography variant="caption" color="text.secondary">Índice NPS</Typography>
                                <Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1.1, color: r.nps.indice >= 50 ? "success.main" : r.nps.indice >= 0 ? "warning.main" : "error.main" }}>{r.nps.indice}</Typography>
                                <Typography variant="caption" color="text.secondary">{r.nps.promotores} promotores · {r.nps.pasivos} pasivos · {r.nps.detractores} detractores</Typography>
                            </Paper>
                        ) : null}
                    </Box>
                    <Columnas datos={datos.map((d, i) => ({ ...d, color: r.nps ? (i >= 9 ? "#10b981" : i >= 7 ? "#eab308" : "#ef4444") : PALETA[0] }))} />
                </>
            )
        }
        const datos = r.opciones.map((o) => ({ etiqueta: o.opcion, n: o.n, pct: o.pct }))
        return (
            <>
                <ToggleButtonGroup className="enc-no-imprimir" size="small" exclusive value={vista} onChange={(_e, v) => v && setVista(v)} sx={{ mb: 2 }}>
                    <ToggleButton value="barras">Barras</ToggleButton><ToggleButton value="pastel">Pastel</ToggleButton>
                </ToggleButtonGroup>
                {vista === "barras" ? <BarrasH datos={datos} /> : <Dona datos={datos} centro={r.respondieron} />}
                {r.otros?.length ? <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>«Otro»: {r.otros.map((o) => `${o.valor}${o.n > 1 ? ` (${o.n})` : ""}`).join(" · ")}</Typography> : null}
                {r.tipo === "varias" ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Se podían marcar varias: los porcentajes son sobre las {r.respondieron} personas que respondieron y pueden sumar más de 100%.</Typography> : null}
            </>
        )
    })()
    return (
        <Paper variant="outlined" className="enc-pregunta-res" sx={{ p: 2.5, mb: 2 }}>
            <Box display="flex" gap={1} alignItems="flex-start" flexWrap="wrap" mb={0.5}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1, minWidth: 220, overflowWrap: "anywhere" }}>{n}. {r.texto}</Typography>
                <Chip size="small" variant="outlined" label={nombreTipo(r.tipo)} />
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" mb={2}>{r.respondieron} respondieron · {r.omitieron} omitieron</Typography>
            {cuerpo}
        </Paper>
    )
}

export default function Resultados() {
    const { id } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("encuestas")
    const [datos, setDatos] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [mensaje, setMensaje] = useState(null)
    const [desde, setDesde] = useState("")
    const [hasta, setHasta] = useState("")
    const [pestana, setPestana] = useState(0)
    const [filas, setFilas] = useState(null)
    const [exportando, setExportando] = useState(false)
    const [pagina, setPagina] = useState(0)

    const cargar = useCallback(async () => {
        setCargando(true); setFilas(null)
        try {
            const r = await ResultadosEncuesta(id, desde, hasta)
            if (r?.success) setDatos(r); else setMensaje({ tipo: "error", texto: r?.message || "No se pudieron cargar las estadísticas" })
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudieron cargar las estadísticas") }) } finally { setCargando(false) }
    }, [id, desde, hasta])
    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])
    // La tabla de respuestas individuales solo se pide al abrir esa pestaña
    useEffect(() => {
        if (pestana !== 1 || filas || !permitido) return
        RespuestasEncuesta(id, desde, hasta).then((r) => { if (r?.success) setFilas(r) }).catch(() => setMensaje({ tipo: "error", texto: "No se pudieron cargar las respuestas" }))
    }, [pestana, filas, id, desde, hasta, permitido])

    const maxDia = useMemo(() => Math.max(0, ...(datos?.por_dia || []).map((d) => d.n)), [datos])
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" })
    const deHoy = (datos?.por_dia || []).find((d) => d.dia === hoy)?.n || 0

    const alternar = async () => {
        try {
            const r = await EstadoEncuesta(datos.encuesta.id, !datos.encuesta.activa)
            if (r?.success) { setDatos((x) => ({ ...x, encuesta: { ...x.encuesta, activa: r.activa } })); setMensaje({ tipo: "success", texto: r.activa ? "Encuesta habilitada." : "Encuesta deshabilitada." }) } else setMensaje({ tipo: "error", texto: r?.message || "No se pudo cambiar" })
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo cambiar") }) }
    }
    const excel = async () => {
        setExportando(true)
        try {
            const resp = filas || (await RespuestasEncuesta(id, desde, hasta))
            await descargarExcel({ encuesta: datos.encuesta, resultados: datos.resultados, total: datos.total, porDia: datos.por_dia, respuestas: resp?.success ? resp : null, desde, hasta, enlace: enlaceEncuesta(datos.encuesta.slug) })
        } catch (_e) { setMensaje({ tipo: "error", texto: "No se pudo crear el Excel. Inténtalo de nuevo." }) } finally { setExportando(false) }
    }

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Encuestas.</Alert></Box>
    if (!datos) return <Box p={4} display="flex" justifyContent="center">{cargando ? <CircularProgress /> : <Alert severity="error">{mensaje?.texto || "No se pudo cargar"}</Alert>}</Box>
    const e = datos.encuesta

    return (
        <Box p={2}>
            <style>{CSS_IMPRIMIR}</style>
            <Box className="enc-no-imprimir" display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Button size="small" startIcon={<ArrowBackIcon />} onClick={() => navigate("/admin/Encuestas")}>Encuestas</Button>
                <Box flexGrow={1} />
                <Button size="small" variant="outlined" startIcon={<EditIcon />} onClick={() => navigate(`/admin/Encuestas/editar/${e.id}`)}>Editar</Button>
                <Button size="small" variant="outlined" startIcon={<OpenInNewIcon />} onClick={() => window.open(`/encuesta/${e.slug}?vista=1`, "_blank")}>Ver encuesta</Button>
                <Button size="small" variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>Imprimir / PDF</Button>
                <Button size="small" variant="contained" disableElevation startIcon={exportando ? <CircularProgress size={14} color="inherit" /> : <DownloadIcon />} disabled={exportando} onClick={excel}>Descargar Excel</Button>
            </Box>

            {mensaje ? <Alert className="enc-no-imprimir" severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}

            <div id="enc-reporte">
                <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={0.5}>
                    <Typography variant="h5" sx={{ overflowWrap: "anywhere" }}>{e.titulo}</Typography>
                    <Chip size="small" color={e.activa ? "success" : "default"} label={e.activa ? "Habilitada" : "Deshabilitada"} />
                    <Box className="enc-no-imprimir" display="flex" alignItems="center"><Switch checked={e.activa} onChange={alternar} inputProps={{ "aria-label": "Habilitar o deshabilitar" }} /><Typography variant="caption" color="text.secondary">{e.activa ? "Recibiendo respuestas" : "No recibe respuestas"}</Typography></Box>
                </Box>
                <Typography variant="body2" color="text.secondary" mb={2}>{e.nombre_evento ? `Evento: ${e.nombre_evento} · ` : ""}{enlaceEncuesta(e.slug)}{desde || hasta ? ` · del ${desde || "inicio"} al ${hasta || "hoy"}` : ""}</Typography>

                <Box className="enc-no-imprimir" display="flex" gap={1.5} flexWrap="wrap" alignItems="center" mb={2}>
                    <TextField size="small" type="date" label="Desde" value={desde} onChange={(x) => setDesde(x.target.value)} InputLabelProps={{ shrink: true }} />
                    <TextField size="small" type="date" label="Hasta" value={hasta} onChange={(x) => setHasta(x.target.value)} InputLabelProps={{ shrink: true }} />
                    {desde || hasta ? <Button size="small" onClick={() => { setDesde(""); setHasta("") }}>Quitar fechas</Button> : null}
                    <Button size="small" startIcon={cargando ? <CircularProgress size={14} /> : <RefreshIcon />} disabled={cargando} onClick={cargar}>Actualizar</Button>
                </Box>

                <Box display="grid" gap={1.5} mb={2} sx={{ gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
                    {[["Respuestas", datos.total], ["Hoy", deHoy], ["Mejor día", maxDia], ["Preguntas", datos.resultados.length]].map(([t, v]) => (
                        <Paper key={t} variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">{t}</Typography><Typography variant="h4" fontWeight={800} sx={{ lineHeight: 1.15 }}>{v}</Typography></Paper>
                    ))}
                </Box>
                {datos.total ? <Typography variant="caption" color="text.secondary" display="block" mb={2}>Primera respuesta: {fechaHora(datos.primera)} · Última: {fechaHora(datos.ultima)}</Typography> : null}

                <Tabs className="enc-no-imprimir" value={pestana} onChange={(_x, v) => setPestana(v)} sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}>
                    <Tab label="Estadísticas" /><Tab label="Respuestas una por una" />
                </Tabs>

                {pestana === 0 ? (
                    <>
                        <Paper variant="outlined" className="enc-pregunta-res" sx={{ p: 2.5, mb: 2 }}>
                            <Typography variant="subtitle1" fontWeight={700} mb={1}>Respuestas por día</Typography>
                            <Linea puntos={datos.por_dia} />
                        </Paper>
                        {!datos.total ? <Alert severity="info" className="enc-no-imprimir">Todavía no hay respuestas{desde || hasta ? " en esas fechas" : ""}. Comparte el enlace y aquí verás los resultados.</Alert> : null}
                        {datos.resultados.map((r, i) => <PreguntaResultado key={r.id} r={r} n={i + 1} />)}
                    </>
                ) : (
                    <Paper variant="outlined">
                        {!filas ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : (
                            <>
                                <TableContainer sx={{ maxHeight: "65vh" }}>
                                    <Table size="small" stickyHeader>
                                        <TableHead><TableRow><TableCell>#</TableCell><TableCell>Fecha</TableCell>{filas.preguntas.map((p, i) => <TableCell key={p.id} sx={{ minWidth: 160 }}>{i + 1}. {p.texto}</TableCell>)}</TableRow></TableHead>
                                        <TableBody>
                                            {!filas.filas.length ? <TableRow><TableCell colSpan={filas.preguntas.length + 2} align="center" sx={{ py: 4, color: "text.secondary" }}>Sin respuestas</TableCell></TableRow> : filas.filas.slice(pagina * 25, pagina * 25 + 25).map((f, n) => (
                                                <TableRow key={f.id} hover>
                                                    <TableCell>{filas.filas.length - (pagina * 25 + n)}</TableCell><TableCell sx={{ whiteSpace: "nowrap" }}>{fechaHora(f.fecha)}</TableCell>
                                                    {filas.preguntas.map((p) => { const v = f.valores[p.id]; return <TableCell key={p.id} sx={{ overflowWrap: "anywhere" }}>{v === undefined ? <span style={{ opacity: 0.4 }}>—</span> : Array.isArray(v) ? v.join(", ") : v}</TableCell> })}
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                                <TablePagination component="div" count={filas.filas.length} page={pagina} onPageChange={(_x, p) => setPagina(p)} rowsPerPage={25} rowsPerPageOptions={[25]} labelRowsPerPage="Por página" />
                                {filas.recortada ? <Alert severity="warning" sx={{ m: 1 }}>Se muestran las últimas 10.000 respuestas. Usa el filtro de fechas para ver las demás.</Alert> : null}
                            </>
                        )}
                    </Paper>
                )}
                <Typography variant="caption" color="text.secondary" display="block" mt={2}>Porcentajes calculados sobre quienes respondieron cada pregunta ({fmtPct(100)} = todos ellos).</Typography>
            </div>
        </Box>
    )
}
