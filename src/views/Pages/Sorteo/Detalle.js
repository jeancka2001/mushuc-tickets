import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, FormControl, FormControlLabel, FormLabel, Paper, Radio, RadioGroup, Switch, Table, TableBody,
    TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { puedoVer } from "utils/permisosPaginas";
import { AnularResultado, GuardarSorteo, SorteoAdmin, mensajeSorteo } from "utils/SorteoQuery";

// Admin > Rifa / Sorteo > evento: configuracion y lista completa de lo que ha salido.
// El sorteo en vivo se hace en otra pagina (/sorteo/<codigo>); aqui se actualiza la lista con el boton.

const formatearFecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}

export default function SorteoDetalle() {
    const { codigoEvento } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("sorteo")
    const [datos, setDatos] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [actualizando, setActualizando] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState(null)
    const [activo, setActivo] = useState(false)
    const [modo, setModo] = useState("vendidos")
    const [campo, setCampo] = useState("boleto")
    const [premio, setPremio] = useState("")

    const cargar = useCallback(async (soloLista = false) => {
        soloLista ? setActualizando(true) : setCargando(true)
        try {
            const r = await SorteoAdmin(codigoEvento)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo cargar el sorteo" }); return }
            setDatos((prev) => (soloLista && prev ? { ...prev, resultados: r.resultados, resumen: r.resumen } : r))
            if (!soloLista) {
                setActivo(!!r.config.activo); setModo(r.config.modo); setCampo(r.config.campo); setPremio(r.config.premio || "")
            }
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeSorteo(err, "No se pudo cargar el sorteo") })
        } finally {
            setCargando(false); setActualizando(false)
        }
    }, [codigoEvento])

    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])

    const guardar = async () => {
        setGuardando(true); setMensaje(null)
        try {
            const r = await GuardarSorteo(codigoEvento, { activo, modo, campo, premio })
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar" }); return }
            setDatos((prev) => ({ ...prev, config: r.config, resumen: r.resumen }))
            setMensaje({ tipo: "success", texto: "Sorteo guardado." })
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeSorteo(err, "No se pudo guardar") })
        } finally {
            setGuardando(false)
        }
    }

    const anular = async (r) => {
        if (!window.confirm(`¿Anular el resultado #${r.ronda} (${r.numero})? Ese boleto volverá a participar.`)) return
        try {
            const resp = await AnularResultado(codigoEvento, r.id)
            if (!resp?.success) { setMensaje({ tipo: "error", texto: resp?.message || "No se pudo anular" }); return }
            cargar(true)
        } catch (err) {
            setMensaje({ tipo: "error", texto: mensajeSorteo(err, "No se pudo anular") })
        }
    }

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Rifa / Sorteo.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    if (!datos) return <Box p={2}><Alert severity="error">{mensaje?.texto || "No se pudo cargar el sorteo"}</Alert><Button sx={{ mt: 1 }} onClick={() => navigate("/admin/Rifa-Sorteo")}>Volver</Button></Box>

    const { evento, resumen, resultados } = datos
    const cambios = activo !== !!datos.config.activo || modo !== datos.config.modo || campo !== datos.config.campo || (premio || "") !== (datos.config.premio || "")
    const terminadas = resultados.filter((r) => r.completo !== false)
    const ganadores = terminadas.filter((r) => r.tipo === "ganador").length

    return (
        <Box p={2}>
            <Button size="small" startIcon={<ArrowBackIcon />} onClick={() => navigate("/admin/Rifa-Sorteo")} sx={{ mb: 1 }}>Eventos</Button>
            <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                {evento.imagen ? <img src={evento.imagen} alt="" style={{ width: 64, height: 44, objectFit: "cover", borderRadius: 4 }} /> : null}
                <Box>
                    <Typography variant="h5">{evento.nombre}</Typography>
                    <Typography variant="body2" color="text.secondary">{evento.codigoEvento} · {[evento.lugar, evento.ciudad].filter(Boolean).join(", ")}</Typography>
                </Box>
            </Box>

            {mensaje ? <Alert severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}

            <Paper variant="outlined" sx={{ p: 2, mb: 3, maxWidth: 760 }}>
                <Typography variant="h6" gutterBottom>Configuración</Typography>
                <FormControlLabel control={<Switch checked={activo} onChange={(e) => setActivo(e.target.checked)} />} label={activo ? "Sorteo activo" : "Sorteo apagado"} />

                <FormControl sx={{ display: "block", mt: 1.5 }}>
                    <FormLabel>¿Qué boletos participan?</FormLabel>
                    <RadioGroup value={modo} onChange={(e) => setModo(e.target.value)}>
                        <FormControlLabel value="vendidos" control={<Radio size="small" />} label="Solo los vendidos" />
                        <FormControlLabel value="todos" control={<Radio size="small" />} label="Todos (vendidos y sin vender): si sale uno sin vender, la página avisa que no se vendió" />
                    </RadioGroup>
                </FormControl>

                <FormControl sx={{ display: "block", mt: 1.5 }}>
                    <FormLabel>¿Por qué número se sortea?</FormLabel>
                    <RadioGroup value={campo} onChange={(e) => setCampo(e.target.value)}>
                        <FormControlLabel value="boleto" control={<Radio size="small" />} label="Número de boleto" />
                        <FormControlLabel value="codigo" control={<Radio size="small" />} label="Número del código (QR). Si a la venta le asignaste un boleto físico, cuenta el código del físico" />
                    </RadioGroup>
                </FormControl>

                <TextField size="small" fullWidth label="Premio (opcional, se muestra en la página)" value={premio} onChange={(e) => setPremio(e.target.value)} inputProps={{ maxLength: 200 }} sx={{ mt: 2 }} />

                <Alert severity="info" sx={{ mt: 2 }}>
                    Los boletos físicos cuentan como vendidos solo cuando están asignados a una venta en la página (así queda registrado quién es el dueño).
                    Un boleto impreso sin asignar a una venta se considera sin vender.
                </Alert>

                <Box display="flex" gap={1.5} mt={2} flexWrap="wrap">
                    <Button variant="contained" onClick={guardar} disabled={guardando || !cambios}>{guardando ? "Guardando…" : "Guardar"}</Button>
                    <Button variant="outlined" startIcon={<OpenInNewIcon />} disabled={!datos.config.activo || cambios}
                        onClick={() => window.open(`/sorteo/${codigoEvento}`, "_blank")}>
                        Abrir página del sorteo
                    </Button>
                </Box>
                {cambios ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Guarda los cambios para abrir la página del sorteo.</Typography> : null}
                {datos.config.activo ? <Typography variant="caption" color="text.secondary" display="block" mt={1}>Dirección para compartir: {window.location.origin}/sorteo/{codigoEvento}</Typography> : null}
            </Paper>

            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Typography variant="h6">Números que han salido</Typography>
                <Chip size="small" label={`${ganadores} ganador(es)`} color="success" variant="outlined" />
                <Chip size="small" label={`${terminadas.length - ganadores} sin vender`} variant="outlined" />
                <Chip size="small" label={`Quedan ${resumen.quedan} de ${resumen.participan}`} variant="outlined" />
                <Box flexGrow={1} />
                <Button size="small" variant="outlined" startIcon={actualizando ? <CircularProgress size={14} /> : <RefreshIcon />} disabled={actualizando} onClick={() => cargar(true)}>Actualizar lista</Button>
            </Box>

            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>#</TableCell><TableCell>Número</TableCell><TableCell>Localidad</TableCell><TableCell>Resultado</TableCell>
                            <TableCell>Ganador</TableCell><TableCell>Cédula</TableCell><TableCell>Celular</TableCell><TableCell>Correo</TableCell>
                            <TableCell>Compra</TableCell><TableCell>Hora</TableCell><TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {!resultados.length ? <TableRow><TableCell colSpan={11} align="center">Todavía no ha salido ningún número</TableCell></TableRow> : [...resultados].reverse().map((r) => (
                            <TableRow key={r.id} hover>
                                <TableCell>{r.ronda}</TableCell>
                                <TableCell><strong>{r.numero}</strong></TableCell>
                                <TableCell>{r.localidad}</TableCell>
                                <TableCell>{r.completo === false
                                    ? <Chip size="small" color="info" label={`En curso (${r.reveladas}/${r.digitos} dígitos)`} />
                                    : <Chip size="small" color={r.tipo === "ganador" ? "success" : "default"} label={r.tipo === "ganador" ? "Ganador" : "No vendido"} />}</TableCell>
                                <TableCell>{r.nombre || ""}</TableCell>
                                <TableCell>{r.cedula || ""}</TableCell>
                                <TableCell>{r.movil || ""}</TableCell>
                                <TableCell>{r.email || ""}</TableCell>
                                <TableCell>{r.compra || ""}</TableCell>
                                <TableCell>{formatearFecha(r.fecha)}</TableCell>
                                <TableCell><Button size="small" color="error" onClick={() => anular(r)}>Anular</Button></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    )
}
