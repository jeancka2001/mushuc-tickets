import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, InputAdornment, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import { puedoVer } from "utils/permisosPaginas";
import { EventosActivos } from "utils/Querypanel";

// Admin > Devoluciones: eventos (tambien los cancelados). Desde aqui se habilita la pagina de devolucion de cada uno.
const ESTADOS = ["ACTIVO", "PROCESO", "PROXIMO", "CANCELADO"];

export default function DevolucionesLista() {
    const navigate = useNavigate()
    const permitido = puedoVer("devoluciones")
    const [eventos, setEventos] = useState([])
    const [cargando, setCargando] = useState(true)
    const [buscar, setBuscar] = useState("")

    useEffect(() => {
        if (!permitido) return
        Promise.all(ESTADOS.map((estado) => EventosActivos(estado))).then((listas) => {
            const porCodigo = new Map()
            listas.forEach((r) => (Array.isArray(r?.data) ? r.data : []).forEach((ev) => porCodigo.set(ev.codigoEvento, ev)))
            // Los cancelados primero: son los que normalmente piden devolucion
            setEventos([...porCodigo.values()].sort((a, b) => (b.estado === "CANCELADO") - (a.estado === "CANCELADO") || String(b.fechaConcierto).localeCompare(String(a.fechaConcierto))))
        }).finally(() => setCargando(false))
    }, [permitido])

    const visibles = useMemo(() => {
        const q = buscar.trim().toLowerCase()
        return eventos.filter((ev) => !q || [ev.nombreConcierto, ev.codigoEvento, ev.lugarConcierto, ev.cuidadConcert].some((v) => String(v || "").toLowerCase().includes(q)))
    }, [eventos, buscar])

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Devoluciones. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>

    return (
        <Box p={2}>
            <Typography variant="h5">Devoluciones</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Si un evento se cancela, habilita su página de devolución: los clientes ponen su cédula, se verifica que compraron y dejan los datos de su cuenta. Aquí ves y gestionas las solicitudes.
            </Typography>
            <Box mb={2}>
                <TextField size="small" placeholder="Buscar evento, código o lugar" value={buscar} onChange={(e) => setBuscar(e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} sx={{ minWidth: 280 }} />
            </Box>
            {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead><TableRow><TableCell>Evento</TableCell><TableCell>Fecha</TableCell><TableCell>Lugar</TableCell><TableCell>Estado</TableCell><TableCell align="right" /></TableRow></TableHead>
                        <TableBody>
                            {!visibles.length ? <TableRow><TableCell colSpan={5} align="center">No hay eventos</TableCell></TableRow> : visibles.map((ev) => (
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
                                    <TableCell><Chip size="small" variant="outlined" color={ev.estado === "CANCELADO" ? "error" : "primary"} label={ev.estado} /></TableCell>
                                    <TableCell align="right"><Button size="small" variant="contained" startIcon={<SettingsIcon />} onClick={() => navigate(`/admin/Devoluciones/${ev.codigoEvento}`)}>Gestionar</Button></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    )
}
