import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, InputAdornment, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import { puedoVer } from "utils/permisosPaginas";
import { EventosActivos } from "utils/Querypanel";

// Admin > Rifa / Sorteo: eventos activos o en proceso. Desde aqui se configura el sorteo de cada uno.
const ESTADOS = ["ACTIVO", "PROCESO"];

export default function SorteoLista() {
    const navigate = useNavigate()
    const permitido = puedoVer("sorteo")
    const [eventos, setEventos] = useState([])
    const [cargando, setCargando] = useState(true)
    const [buscar, setBuscar] = useState("")

    useEffect(() => {
        if (!permitido) return
        Promise.all(ESTADOS.map((estado) => EventosActivos(estado))).then((listas) => {
            const porCodigo = new Map()
            listas.forEach((r) => (Array.isArray(r?.data) ? r.data : []).forEach((ev) => porCodigo.set(ev.codigoEvento, ev)))
            setEventos([...porCodigo.values()].sort((a, b) => String(a.fechaConcierto).localeCompare(String(b.fechaConcierto))))
        }).finally(() => setCargando(false))
    }, [permitido])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return eventos.filter((ev) => !q || [ev.nombreConcierto, ev.codigoEvento, ev.lugarConcierto, ev.cuidadConcert].some((v) => String(v || "").toLowerCase().includes(q)))
    }, [eventos, buscar])

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Rifa / Sorteo. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>

    return (
        <Box p={2}>
            <Typography variant="h5">Rifa / Sorteo</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Elige un evento para configurar su sorteo (qué boletos participan y por qué número se sortea), abrir la página del sorteo en vivo y ver los números que van saliendo.
            </Typography>
            <Box mb={2}>
                <TextField size="small" placeholder="Buscar evento, código o lugar" value={buscar} onChange={(e) => setBuscar(e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} sx={{ minWidth: 280 }} />
            </Box>
            {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow><TableCell>Evento</TableCell><TableCell>Fecha</TableCell><TableCell>Lugar</TableCell><TableCell>Estado</TableCell><TableCell align="right" /></TableRow>
                        </TableHead>
                        <TableBody>
                            {!visibles.length ? <TableRow><TableCell colSpan={5} align="center">No hay eventos activos o en proceso</TableCell></TableRow> : visibles.map((ev) => (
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
                                    <TableCell>{ev.fechaConcierto} {ev.horaConcierto ? String(ev.horaConcierto).slice(0, 5) : ""}</TableCell>
                                    <TableCell>{[ev.lugarConcierto, ev.cuidadConcert].filter(Boolean).join(", ")}</TableCell>
                                    <TableCell><Chip size="small" variant="outlined" color="primary" label={ev.estado} /></TableCell>
                                    <TableCell align="right">
                                        <Button size="small" variant="contained" startIcon={<SettingsIcon />} onClick={() => navigate(`/admin/Rifa-Sorteo/${ev.codigoEvento}`)}>Configurar</Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    )
}
