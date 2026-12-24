import { eventoVigente, horaEvento, textoFechaEvento } from "utils/fechaEvento";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, FormControlLabel, InputAdornment, Paper, Switch, Table, TableBody, TableCell,
    TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import PrintIcon from "@mui/icons-material/Print";
import SearchIcon from "@mui/icons-material/Search";
import { puedoVer } from "utils/permisosPaginas";
import { EventosActivos } from "utils/Querypanel";
import { ListarDisenosBoleto } from "utils/DisenoBoletoQuery";

// Admin > Tickets: eventos con el diseno de su boleto impreso. Desde aqui se entra al editor.
const ESTADOS = ["ACTIVO", "PROCESO", "PROXIMO", "CANCELADO", "FINALIZADO"];
const finalizado = (ev) => !eventoVigente(ev)

const formatearFecha = (valor) => {
    const fecha = valor ? new Date(valor) : null
    return fecha && !isNaN(fecha.getTime())
        ? fecha.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
        : ""
}

export default function TicketsImpresionView() {
    const navigate = useNavigate()
    const permitido = puedoVer("tickets")
    const [eventos, setEventos] = useState([])
    const [disenos, setDisenos] = useState({})
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState(null)
    const [buscar, setBuscar] = useState("")
    const [verFinalizados, setVerFinalizados] = useState(false)

    useEffect(() => {
        if (!permitido) return
        const cargar = async () => {
            setCargando(true)
            const [listas, disenosResp] = await Promise.all([
                Promise.all(ESTADOS.map((estado) => EventosActivos(estado))),
                ListarDisenosBoleto().catch((err) => ({ error: err })),
            ])
            const porCodigo = new Map()
            listas.forEach((r) => (Array.isArray(r?.data) ? r.data : []).forEach((ev) => porCodigo.set(ev.codigoEvento, ev)))
            setEventos([...porCodigo.values()].sort((a, b) => String(b.fechaConcierto).localeCompare(String(a.fechaConcierto))))
            if (disenosResp?.error) {
                const status = disenosResp.error?.response?.status
                setError(status === 401 || status === 403
                    ? "Tu sesión expiró. Vuelve a iniciar sesión para ver los diseños."
                    : "No se pudo saber qué eventos ya tienen boleto diseñado.")
            } else {
                setDisenos(Object.fromEntries((disenosResp?.data || []).map((d) => [d.codigoEvento, d])))
            }
            setCargando(false)
        }
        cargar()
    }, [permitido])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return eventos.filter((ev) => (verFinalizados || !finalizado(ev))
            && (!q || [ev.nombreConcierto, ev.codigoEvento, ev.lugarConcierto, ev.cuidadConcert].some((v) => String(v || "").toLowerCase().includes(q))))
    }, [eventos, buscar, verFinalizados])

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Tickets. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>

    return (
        <Box p={2}>
            <Typography variant="h5">Tickets</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Diseña el boleto impreso de cada evento y después imprímelo: todos, por fila, por rango o uno por uno, normales o reservados a nombre de alguien.
            </Typography>

            <Box display="flex" gap={2} alignItems="center" flexWrap="wrap" mb={2}>
                <TextField size="small" placeholder="Buscar evento, código o lugar" value={buscar} onChange={(e) => setBuscar(e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} sx={{ minWidth: 280 }} />
                <FormControlLabel control={<Switch checked={verFinalizados} onChange={(e) => setVerFinalizados(e.target.checked)} />} label="Mostrar eventos finalizados" />
            </Box>

            {error ? <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert> : null}

            {cargando ? (
                <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
            ) : (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Evento</TableCell>
                                <TableCell>Fecha</TableCell>
                                <TableCell>Lugar</TableCell>
                                <TableCell>Estado</TableCell>
                                <TableCell>Boleto</TableCell>
                                <TableCell align="right" />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {visibles.length === 0 ? (
                                <TableRow><TableCell colSpan={6} align="center">No hay eventos para mostrar</TableCell></TableRow>
                            ) : visibles.map((ev) => {
                                const d = disenos[ev.codigoEvento]
                                return (
                                    <TableRow key={ev.codigoEvento} hover>
                                        <TableCell>
                                            <Box display="flex" alignItems="center" gap={1.5}>
                                                {ev.imagenConcierto ? <img src={ev.imagenConcierto} alt="" style={{ width: 48, height: 32, objectFit: "cover", borderRadius: 4 }} /> : null}
                                                <Box>
                                                    <Typography variant="body2" fontWeight={600}>{ev.nombreConcierto}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{ev.codigoEvento}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        <TableCell>{textoFechaEvento(ev)} {horaEvento(ev) ? String(horaEvento(ev)).slice(0, 5) : ""}</TableCell>
                                        <TableCell>{[ev.lugarConcierto, ev.cuidadConcert].filter(Boolean).join(", ")}</TableCell>
                                        <TableCell>
                                            <Chip size="small" variant="outlined" label={finalizado(ev) ? "FINALIZÓ" : ev.estado} color={finalizado(ev) ? "default" : "primary"} />
                                        </TableCell>
                                        <TableCell>
                                            {d ? (
                                                <Box>
                                                    <Chip size="small" color="success" label={`Diseñado · ${Number(d.ancho_mm)} x ${Number(d.alto_mm)} mm`} />
                                                    <Typography variant="caption" display="block" color="text.secondary">{formatearFecha(d.fechaActualizacion)}</Typography>
                                                </Box>
                                            ) : <Chip size="small" label="Sin diseño" />}
                                        </TableCell>
                                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                            <Button size="small" variant={d ? "outlined" : "contained"} startIcon={<EditIcon />}
                                                onClick={() => navigate(`/admin/Tickets-Impresion/${ev.codigoEvento}`)}>
                                                {d ? "Editar boleto" : "Diseñar boleto"}
                                            </Button>
                                            <Tooltip title={d ? "Elegir localidad, mesas, filas o sillas e imprimir" : "Primero diseña y guarda el boleto"}>
                                                <span>
                                                    <Button size="small" variant="contained" startIcon={<PrintIcon />} disabled={!d} sx={{ ml: 1 }}
                                                        onClick={() => navigate(`/admin/Tickets-Impresion/${ev.codigoEvento}/imprimir`)}>
                                                        Imprimir
                                                    </Button>
                                                </span>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    )
}
