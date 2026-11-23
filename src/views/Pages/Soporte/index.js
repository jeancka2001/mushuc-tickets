import { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert, Box, Chip, CircularProgress, InputAdornment, MenuItem, Pagination, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { puedoVer } from "utils/permisosPaginas";
import { ListaSoporte, mensajeSoporte } from "utils/SoporteQuery";
import { CATEGORIAS, COLOR, ESTADOS, hace } from "./estados";
import Detalle from "./Detalle";

// Admin > Soporte: tickets que los clientes crean desde el bot de WhatsApp ("Pagos y problemas"). Se actualiza solo cada minuto.
const POR_PAGINA = 25
const PESTANAS = [{ valor: "activos", texto: "Por atender" }, ...ESTADOS.map((e) => ({ valor: e, texto: e })), { valor: "", texto: "Todos" }]

export default function Soporte() {
    const permitido = puedoVer("soporte")
    const [estado, setEstado] = useState("activos")
    const [categoria, setCategoria] = useState("")
    const [texto, setTexto] = useState("")
    const [busqueda, setBusqueda] = useState("")
    const [pagina, setPagina] = useState(1)
    const [datos, setDatos] = useState(null)
    const [error, setError] = useState("")
    const [abierto, setAbierto] = useState(null)
    const peticion = useRef(0)

    // La busqueda espera un instante a que termine de escribir
    useEffect(() => { const t = setTimeout(() => { setBusqueda(texto.trim()); setPagina(1) }, 350); return () => clearTimeout(t) }, [texto])

    const cargar = useCallback(async () => {
        const mia = ++peticion.current
        try {
            const r = await ListaSoporte({ estado, categoria, q: busqueda, pagina, limite: POR_PAGINA, canal: "sin_web" }) // los chats de la pagina estan en Admin > Chats
            if (mia === peticion.current) { setDatos(r); setError("") }
        } catch (e) { if (mia === peticion.current) setError(mensajeSoporte(e, "No se pudieron cargar los tickets")) }
    }, [estado, categoria, busqueda, pagina])
    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])
    useEffect(() => { if (!permitido) return undefined; const i = setInterval(cargar, 60000); return () => clearInterval(i) }, [permitido, cargar])

    if (!permitido) return <Box sx={{ p: 3 }}><Alert severity="info">No tienes acceso a Soporte. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>

    const conteos = (datos && datos.conteos) || {}
    const numero = (valor) => (valor === "activos" ? (conteos.Abierto || 0) + (conteos["En proceso"] || 0) : valor === "" ? Object.values(conteos).reduce((a, b) => a + b, 0) : conteos[valor] || 0)
    const paginas = datos ? Math.max(Math.ceil(datos.total / POR_PAGINA), 1) : 1

    return (
        <Box sx={{ p: { xs: 1.5, md: 3 } }}>
            <Typography variant="h5" gutterBottom>Soporte</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 720 }}>
                Tickets que los clientes crean desde el chat de WhatsApp. Toma uno, escribe al cliente por WhatsApp o correo y cambia su estado cuando lo resuelvas. Las conversaciones del botón de soporte de la página están en Chats.
            </Typography>

            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 2 }}>
                {PESTANAS.map((p) => (
                    <Chip key={p.valor || "todos"} clickable color={estado === p.valor ? "primary" : "default"} variant={estado === p.valor ? "filled" : "outlined"}
                        label={`${p.texto} · ${numero(p.valor)}`} onClick={() => { setEstado(p.valor); setPagina(1) }} />
                ))}
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mb: 2 }}>
                <TextField size="small" placeholder="Buscar por código, nombre, cédula, celular o texto" value={texto} onChange={(e) => setTexto(e.target.value)} sx={{ minWidth: { xs: "100%", md: 380 } }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
                <TextField select size="small" label="Tipo" value={categoria} onChange={(e) => { setCategoria(e.target.value); setPagina(1) }} sx={{ minWidth: 190 }}>
                    <MenuItem value="">Todos los tipos</MenuItem>
                    {Object.entries(CATEGORIAS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                </TextField>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {!datos && !error && <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress size={28} /></Box>}
            {datos && datos.tickets.length === 0 && (
                <Alert severity="info">{busqueda || categoria || estado !== "activos" ? "No hay tickets con ese filtro." : "No hay tickets por atender. 🎉"}</Alert>
            )}
            {datos && datos.tickets.length > 0 && (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Ticket</TableCell><TableCell>Cliente</TableCell><TableCell>Tipo</TableCell>
                                <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Lo que escribió</TableCell>
                                <TableCell>Estado</TableCell><TableCell>Llegó</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {datos.tickets.map((t) => (
                                <TableRow key={t.id} hover tabIndex={0} onClick={() => setAbierto(t.id)} onKeyDown={(e) => { if (e.key === "Enter") setAbierto(t.id) }} sx={{ cursor: "pointer" }}>
                                    <TableCell sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{t.codigo}{t.canal === "web" && <Chip size="small" variant="outlined" label="Chat web" sx={{ ml: 0.75, height: 20, fontSize: "0.68rem" }} />}</TableCell>
                                    <TableCell>
                                        <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>{t.nombre || "Sin nombre"}</Typography>
                                        <Typography variant="caption" color="text.secondary">{t.telefono || t.cedula || ""}</Typography>
                                    </TableCell>
                                    <TableCell>{t.categoria_texto}</TableCell>
                                    <TableCell sx={{ display: { xs: "none", md: "table-cell" }, maxWidth: 360 }}><Typography variant="body2" noWrap>{t.descripcion}</Typography></TableCell>
                                    <TableCell><Chip size="small" color={COLOR[t.estado]} label={t.estado} />{t.esperando_equipo && <Chip size="small" color="error" label="Espera respuesta" sx={{ ml: 0.75 }} />}{t.operador && <Typography variant="caption" color="text.secondary" display="block">{t.operador}</Typography>}</TableCell>
                                    <TableCell sx={{ whiteSpace: "nowrap" }}>{hace(t.creado_en)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            {paginas > 1 && <Box sx={{ mt: 2, display: "flex", justifyContent: "center" }}><Pagination count={paginas} page={pagina} onChange={(_e, p) => setPagina(p)} /></Box>}

            {abierto && <Detalle id={abierto} onCerrar={() => setAbierto(null)} onCambio={cargar} />}
        </Box>
    )
}
