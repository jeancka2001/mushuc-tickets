import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, MenuItem, Paper, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditIcon from "@mui/icons-material/Edit";
import FileCopyIcon from "@mui/icons-material/FileCopy";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import { puedoVer } from "utils/permisosPaginas";
import { BorrarEncuesta, DuplicarEncuesta, EncuestasLista, EstadoEncuesta, enlaceEncuesta, mensajeEncuesta } from "utils/EncuestasQuery";

/* Admin > Encuestas: todas las encuestas, con su estado y respuestas. Desde aqui se habilitan o deshabilitan, se editan,
   se comparte su enlace y se entra a las estadisticas. */

const ESTADOS = {
    activa: { texto: "Recibiendo respuestas", color: "success" },
    pausada: { texto: "Deshabilitada", color: "default" },
    no_abre: { texto: "Aún no abre", color: "info" },
    cerrada: { texto: "Cerrada por fecha", color: "warning" },
    llena: { texto: "Meta de respuestas lograda", color: "secondary" },
}
const fecha = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" }) : "—" }

export default function Encuestas() {
    const navigate = useNavigate()
    const permitido = puedoVer("encuestas")
    const [lista, setLista] = useState([])
    const [cargando, setCargando] = useState(true)
    const [mensaje, setMensaje] = useState(null)
    const [buscar, setBuscar] = useState("")
    const [filtro, setFiltro] = useState("")
    const [borrando, setBorrando] = useState(null)
    const [ocupado, setOcupado] = useState(0)

    const cargar = useCallback(async () => {
        setCargando(true)
        try {
            const r = await EncuestasLista()
            if (r?.success) setLista(r.encuestas || [])
            else setMensaje({ tipo: "error", texto: r?.message || "No se pudieron cargar las encuestas" })
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudieron cargar las encuestas") })
        } finally { setCargando(false) }
    }, [])
    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return lista.filter((e) => (!filtro || (filtro === "activa" ? e.estado === "activa" : filtro === "deshabilitada" ? !e.activa : e.estado === filtro))
            && (!q || [e.titulo, e.nombre_evento, e.codigoEvento, e.slug].some((v) => String(v || "").toLowerCase().includes(q))))
    }, [lista, buscar, filtro])

    const total = lista.reduce((t, e) => t + e.respuestas, 0)
    const alternar = async (e) => {
        setOcupado(e.id)
        try {
            const r = await EstadoEncuesta(e.id, !e.activa)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo cambiar" }); return }
            await cargar()
            setMensaje({ tipo: "success", texto: r.activa ? `«${e.titulo}» habilitada: ya recibe respuestas.` : `«${e.titulo}» deshabilitada: ya no recibe respuestas.` })
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo cambiar") }) } finally { setOcupado(0) }
    }
    const duplicar = async (e) => {
        setOcupado(e.id)
        try {
            const r = await DuplicarEncuesta(e.id)
            if (r?.success) navigate(`/admin/Encuestas/editar/${r.id}`)
            else setMensaje({ tipo: "error", texto: r?.message || "No se pudo duplicar" })
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo duplicar") }) } finally { setOcupado(0) }
    }
    const borrar = async () => {
        const e = borrando
        setOcupado(e.id)
        try {
            const r = await BorrarEncuesta(e.id)
            setBorrando(null)
            if (r?.success) { setMensaje({ tipo: "success", texto: `«${e.titulo}» se borró con sus respuestas.` }); cargar() } else setMensaje({ tipo: "error", texto: r?.message || "No se pudo borrar" })
        } catch (err) { setBorrando(null); setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo borrar") }) } finally { setOcupado(0) }
    }
    const copiar = (e) => navigator.clipboard?.writeText(enlaceEncuesta(e.slug)).then(() => setMensaje({ tipo: "success", texto: "Enlace copiado: " + enlaceEncuesta(e.slug) }))

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Encuestas. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>

    return (
        <Box p={2}>
            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={0.5}>
                <Typography variant="h5">Encuestas</Typography>
                <Box flexGrow={1} />
                <Tooltip title="Volver a cargar"><span><IconButton onClick={cargar} disabled={cargando}><RefreshIcon /></IconButton></span></Tooltip>
                <Button variant="contained" disableElevation startIcon={<AddIcon />} onClick={() => navigate("/admin/Encuestas/editar/nueva")}>Nueva encuesta</Button>
            </Box>
            <Typography variant="body2" color="text.secondary" mb={2} sx={{ maxWidth: 820 }}>
                Crea formularios como en Google Forms, con tu propio diseño, compártelos con un enlace y mira las estadísticas. Una encuesta puede ir ligada a un evento o llevar solo un nombre.
            </Typography>

            {mensaje ? <Alert severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}

            <Box display="grid" gap={1.5} mb={2} sx={{ gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
                {[["Encuestas", lista.length], ["Recibiendo respuestas", lista.filter((e) => e.estado === "activa").length], ["Deshabilitadas", lista.filter((e) => !e.activa).length], ["Respuestas en total", total]].map(([t, v]) => (
                    <Paper key={t} variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">{t}</Typography><Typography variant="h5" fontWeight={700}>{v}</Typography></Paper>
                ))}
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, mb: 2, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <TextField size="small" placeholder="Buscar encuesta o evento" value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ flex: "1 1 260px", maxWidth: 380 }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
                <TextField select size="small" label="Estado" value={filtro} onChange={(e) => setFiltro(e.target.value)} sx={{ minWidth: 220 }} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}>
                    <MenuItem value="">Todas</MenuItem>
                    <MenuItem value="activa">Recibiendo respuestas</MenuItem>
                    <MenuItem value="deshabilitada">Deshabilitadas</MenuItem>
                    <MenuItem value="cerrada">Cerradas por fecha</MenuItem>
                </TextField>
                <Typography variant="body2" color="text.secondary">Mostrando <b>{visibles.length}</b> de {lista.length}</Typography>
            </Paper>

            {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : !visibles.length ? (
                <Paper variant="outlined" sx={{ p: 5, textAlign: "center" }}>
                    <Typography variant="h6" gutterBottom>{lista.length ? "Ninguna encuesta coincide" : "Todavía no hay encuestas"}</Typography>
                    {!lista.length ? <Button variant="contained" disableElevation startIcon={<AddIcon />} onClick={() => navigate("/admin/Encuestas/editar/nueva")}>Crear la primera</Button> : null}
                </Paper>
            ) : (
                <Box display="grid" gap={1.5}>
                    {visibles.map((e) => {
                        const est = ESTADOS[e.estado] || ESTADOS.pausada
                        return (
                            <Paper key={e.id} variant="outlined" sx={{ p: 2, borderLeft: "5px solid", borderLeftColor: e.diseno?.colorPrimario || "primary.main", opacity: ocupado === e.id ? 0.6 : 1 }}>
                                <Box display="flex" gap={2} flexWrap="wrap" alignItems="center">
                                    <Box flex="1 1 280px" minWidth={0}>
                                        <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mb={0.5}>
                                            <Typography variant="subtitle1" fontWeight={700} sx={{ overflowWrap: "anywhere" }}>{e.titulo}</Typography>
                                            <Chip size="small" color={est.color} label={est.texto} />
                                        </Box>
                                        <Typography variant="body2" color="text.secondary">
                                            {e.nombre_evento ? `Evento: ${e.nombre_evento}` : "Sin evento"} · {e.preguntas} pregunta(s) · creada {fecha(e.creado_en)}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>/encuesta/{e.slug}</Typography>
                                    </Box>
                                    <Box textAlign="center" minWidth={92}>
                                        <Typography variant="h5" fontWeight={800} sx={{ lineHeight: 1 }}>{e.respuestas}</Typography>
                                        <Typography variant="caption" color="text.secondary">respuestas{e.max_respuestas ? ` de ${e.max_respuestas}` : ""}</Typography>
                                        {e.ultima ? <Typography variant="caption" display="block" color="text.secondary">última {fecha(e.ultima)}</Typography> : null}
                                    </Box>
                                    <Box textAlign="center">
                                        <Switch checked={e.activa} disabled={ocupado === e.id} onChange={() => alternar(e)} inputProps={{ "aria-label": e.activa ? "Deshabilitar la encuesta" : "Habilitar la encuesta" }} />
                                        <Typography variant="caption" display="block" color="text.secondary">{e.activa ? "Habilitada" : "Deshabilitada"}</Typography>
                                    </Box>
                                </Box>
                                <Box display="flex" gap={1} flexWrap="wrap" mt={1.5}>
                                    <Button size="small" variant="contained" disableElevation startIcon={<BarChartIcon />} onClick={() => navigate(`/admin/Encuestas/resultados/${e.id}`)}>Estadísticas</Button>
                                    <Button size="small" variant="outlined" startIcon={<EditIcon />} onClick={() => navigate(`/admin/Encuestas/editar/${e.id}`)}>Editar</Button>
                                    <Button size="small" variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => copiar(e)}>Copiar enlace</Button>
                                    <Button size="small" variant="outlined" startIcon={<OpenInNewIcon />} onClick={() => window.open(`/encuesta/${e.slug}?vista=1`, "_blank")}>Ver</Button>
                                    <Button size="small" startIcon={<FileCopyIcon />} onClick={() => duplicar(e)}>Duplicar</Button>
                                    <Box flexGrow={1} />
                                    <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} onClick={() => setBorrando(e)}>Borrar</Button>
                                </Box>
                            </Paper>
                        )
                    })}
                </Box>
            )}

            <Dialog open={!!borrando} onClose={() => setBorrando(null)} maxWidth="xs" fullWidth>
                <DialogTitle>¿Borrar la encuesta?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">«{borrando?.titulo}» se borra junto con sus <b>{borrando?.respuestas} respuesta(s)</b>. No se puede deshacer. Si solo quieres que deje de recibir respuestas, mejor deshabilítala.</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBorrando(null)}>Cancelar</Button>
                    <Button color="error" variant="contained" disableElevation onClick={borrar}>Borrar todo</Button>
                </DialogActions>
            </Dialog>
        </Box>
    )
}
