import { textoFechaEvento } from "utils/fechaEvento";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, List, ListItem,
    ListItemIcon, ListItemText, Snackbar, Tab, Tabs, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditIcon from "@mui/icons-material/Edit";
import RefreshIcon from "@mui/icons-material/Refresh";
import { puedoVer } from "utils/permisosPaginas";
import { ObtenerDisenoBoleto, ObtenerEvento } from "utils/DisenoBoletoQuery";
import { ActualizarImpresiones, LocalidadesImpresion, RegistrarImpresion, ReporteImpresiones, mensajeErrorApi } from "utils/ImpresionBoletosQuery";
import { ListarMetodosPagoActivos } from "utils/ConfiguracionPagosQuery";
import { ListarDescuentosEvento } from "utils/DescuentosEventoQuery";
import { datosBoleto, datosDeImpresion, normalizarDiseno } from "../diseno";
import { distribuir, leerConfigImpresora } from "../configImpresora";
import { useImpresionBoletos } from "../Impresion";
import SelectorAsientos from "./SelectorAsientos";
import Reporte from "./Reporte";
import AgregarEntradas from "./AgregarEntradas";
import Impresora from "./Impresora";
import Rifa from "./Rifa";

// Admin > Tickets > Imprimir: imprimir asientos de un evento con el diseno guardado, ver y
// gestionar lo impreso, agregar entradas y ajustar la impresora de esta PC.

const asientoTexto = (p) => [p.localidad, p.fila ? `Fila ${p.fila}` : null, p.silla ? `Silla ${p.silla}` : (p.numero ? `N° ${p.numero}` : null)].filter(Boolean).join(" · ")

// Despues de imprimir: el usuario confirma si salieron bien o marca cuales fallaron
function ConfirmarImpresion({ impresiones, onCerrar, onFallidas }) {
    const [malas, setMalas] = useState(() => new Set())
    useEffect(() => setMalas(new Set()), [impresiones])
    if (!impresiones) return null
    const marcar = (id) => setMalas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
    const elegidas = impresiones.filter((p) => malas.has(p.id))
    return (
        <Dialog open onClose={(_e, motivo) => { if (motivo !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm">
            <DialogTitle>¿Salieron bien los {impresiones.length} boleto(s)?</DialogTitle>
            <DialogContent dividers>
                <Alert severity="warning" sx={{ mb: 1.5 }}
                    action={<Button color="inherit" size="small" onClick={() => onFallidas(impresiones, true)}>Reimprimir todos</Button>}>
                    ¿Cancelaste la impresión o no salió ninguno? Pulsa <b>"No se imprimieron"</b>: quedan como fallidos y vuelven a salir primero en "Siguientes libres", sin saltar números.
                </Alert>
                <Typography variant="body2" mb={1}>
                    Ya quedaron registrados como impresos. Si alguno salió mal (atascado, cortado, sin tinta), márcalo para reimprimirlo:
                </Typography>
                <List dense sx={{ maxHeight: 320, overflowY: "auto" }}>
                    {impresiones.map((p) => (
                        <ListItem key={p.id} button onClick={() => marcar(p.id)}>
                            <ListItemIcon><Checkbox edge="start" size="small" checked={malas.has(p.id)} tabIndex={-1} /></ListItemIcon>
                            <ListItemText primary={asientoTexto(p)} secondary={p.tipo === "reservada" ? `${p.texto_reservada || "Reservada"} · ${p.nombre || ""}` : null} />
                        </ListItem>
                    ))}
                </List>
            </DialogContent>
            <DialogActions>
                <Button color="warning" onClick={() => onFallidas(impresiones, false)}>No se imprimieron (cancelé)</Button>
                <Button disabled={!elegidas.length} onClick={() => onFallidas(elegidas, false)}>Marcar fallidos (reimprimir luego)</Button>
                <Button disabled={!elegidas.length} variant="outlined" onClick={() => onFallidas(elegidas, true)}>Reimprimir los marcados</Button>
                <Button variant="contained" onClick={onCerrar}>Todo salió bien</Button>
            </DialogActions>
        </Dialog>
    )
}

export default function ImprimirBoletos() {
    const { codigoEvento } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("tickets")
    const [evento, setEvento] = useState(null)
    const [diseno, setDiseno] = useState(null)
    const [localidades, setLocalidades] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState(null)
    const [pestana, setPestana] = useState(0)
    const [recarga, setRecarga] = useState(0)
    const [preseleccion, setPreseleccion] = useState(null)
    const [ocupado, setOcupado] = useState(false)
    const [confirmar, setConfirmar] = useState(null)
    const [aviso, setAviso] = useState(null)
    const [metodos, setMetodos] = useState([])
    const [descuentos, setDescuentos] = useState([])
    const [fisicos, setFisicos] = useState([])
    const { imprimir, hoja, imprimiendo } = useImpresionBoletos()
    const notificar = useCallback((texto, tipo = "info") => setAviso({ texto, tipo }), [])

    useEffect(() => {
        if (!permitido) return
        let vigente = true
        const cargar = async () => {
            setCargando(true)
            try {
                const [ev, dis] = await Promise.all([ObtenerEvento(codigoEvento), ObtenerDisenoBoleto(codigoEvento)])
                if (!vigente) return
                if (!ev?.success || !ev.data) { setError(ev?.message || "No se encontró el evento"); return }
                setEvento(ev.data)
                setDiseno(dis?.data?.diseno ? normalizarDiseno(dis.data.diseno) : null)
            } catch (err) {
                if (vigente) setError(mensajeErrorApi(err, "No se pudo cargar el evento"))
            } finally {
                if (vigente) setCargando(false)
            }
        }
        cargar()
        return () => { vigente = false }
    }, [codigoEvento, permitido])

    useEffect(() => {
        if (!permitido) return
        LocalidadesImpresion(codigoEvento)
            // Tipo en minusculas ("Correlativo" -> "correlativo"); sin tipo reconocido queda null
            .then((r) => { setFisicos(Array.isArray(r?.fisicos) ? r.fisicos : []); return r })
            .then((r) => setLocalidades((Array.isArray(r?.data) ? r.data : []).map((l) => {
                const tipo = String(l.tipo || "").trim().toLowerCase()
                return { ...l, tipo: ["correlativo", "fila", "mesa"].includes(tipo) ? tipo : null }
            })))
            .catch((err) => notificar(mensajeErrorApi(err, "No se pudieron cargar las localidades"), "error"))
    }, [codigoEvento, permitido, recarga, notificar])

    // Comisiones por metodo de pago (con el ajuste de este evento) y descuentos del evento, para el precio impreso
    useEffect(() => {
        if (!permitido) return
        ListarMetodosPagoActivos(codigoEvento).then((r) => setMetodos(Array.isArray(r?.data) ? r.data : [])).catch(() => setMetodos([]))
        ListarDescuentosEvento(codigoEvento).then((r) => setDescuentos(Array.isArray(r?.data) ? r.data : [])).catch(() => setDescuentos([]))
    }, [codigoEvento, permitido])

    const datosMuestra = useMemo(() => {
        const l = localidades[0]
        return datosBoleto(evento, { localidad: l?.localidad || "GENERAL", precio: l?.precio_normal, fila: "A", silla: "1", numero: "1", codigo: "PRUEBA" })
    }, [evento, localidades])

    // Registrar (aparta asientos y trae el QR de cada uno) -> imprimir -> preguntar si salieron bien
    // impresion: { cortesiaEnPrecio } -> si en las cortesias {precio} dice el texto ("CORTESÍA") en vez de "$ 0.00"
    const imprimirAsientos = useCallback(async (ids, opciones = {}, impresion = {}) => {
        if (!diseno) return
        const config = leerConfigImpresora()
        const plan = distribuir(diseno, [datosMuestra], config)
        if (plan.error) { notificar(`${plan.error}. Revisa la pestaña Impresora.`, "error"); return }
        setOcupado(true)
        try {
            const r = await RegistrarImpresion(codigoEvento, ids, opciones)
            const resultados = r?.resultados || []
            const listos = resultados.filter((x) => x.ok).map((x) => x.impresion)
            const fallos = resultados.filter((x) => !x.ok)
            if (fallos.length) {
                const motivos = [...new Set(fallos.map((x) => x.message))].join(" ")
                notificar(`${fallos.length} no se imprimieron: ${motivos}`, listos.length ? "warning" : "error")
            }
            if (!listos.length) { if (!fallos.length) notificar(r?.message || "No se pudo registrar la impresión", "error"); return }
            await imprimir(diseno, listos.map((p) => datosDeImpresion(evento, p, impresion)), config)
            setConfirmar(listos)
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo imprimir"), "error")
        } finally {
            setOcupado(false)
            setRecarga((n) => n + 1)
        }
    }, [codigoEvento, diseno, evento, datosMuestra, imprimir, notificar])

    // Vuelve a imprimir el ultimo lote (lo que se cancelo o salio mal), con los mismos QR
    const reimprimirUltima = useCallback(async () => {
        if (!diseno) { notificar("Primero guarda el diseño del boleto", "warning"); return }
        try {
            const r = await ReporteImpresiones(codigoEvento)
            const vigentes = (r?.data || []).filter((p) => p.estado === "Impreso" || p.estado === "Fallida")
            if (!vigentes.length) { notificar("Todavía no hay impresiones para repetir", "info"); return }
            const lote = vigentes[0].lote
            const delLote = vigentes.filter((p) => p.lote === lote)
            if (!window.confirm(`Se volverán a imprimir los ${delLote.length} boleto(s) de la última impresión, con el mismo QR. ¿Continuar?`)) return
            await imprimirAsientos(delLote.map((p) => p.id_localidades_items), { reimprimir: true })
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo reimprimir"), "error")
        }
    }, [codigoEvento, diseno, imprimirAsientos, notificar])

    const marcarFallidas = async (impresiones, reimprimirYa) => {
        setConfirmar(null)
        try {
            await ActualizarImpresiones(codigoEvento, impresiones.map((p) => p.id), { estado: "Fallida" })
            if (reimprimirYa) await imprimirAsientos(impresiones.map((p) => p.id_localidades_items), { reimprimir: true })
            else notificar(`${impresiones.length} marcado(s) como fallidos. Reimprímelos desde Impresiones.`, "warning")
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudieron marcar como fallidos"), "error")
        } finally {
            setRecarga((n) => n + 1)
        }
    }

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Tickets. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    if (error) {
        return (
            <Box p={2}>
                <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
                <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/admin/Tickets-Impresion")}>Volver a eventos</Button>
            </Box>
        )
    }

    return (
        <Box p={2}>
            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" mb={1}>
                <IconButton onClick={() => navigate("/admin/Tickets-Impresion")}><ArrowBackIcon /></IconButton>
                <Box flex={1} minWidth={200}>
                    <Typography variant="h5" lineHeight={1.2}>Imprimir: {evento?.nombreConcierto}</Typography>
                    <Typography variant="body2" color="text.secondary">
                        {[textoFechaEvento(evento), evento?.lugarConcierto, evento?.cuidadConcert].filter(Boolean).join(" · ")} · {codigoEvento}
                    </Typography>
                </Box>
                <Button startIcon={<RefreshIcon />} onClick={() => setRecarga((n) => n + 1)}>Actualizar</Button>
                <Button variant="outlined" startIcon={<EditIcon />} onClick={() => navigate(`/admin/Tickets-Impresion/${codigoEvento}`)}>Editar diseño</Button>
            </Box>

            {!diseno ? (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate(`/admin/Tickets-Impresion/${codigoEvento}`)}>Diseñar</Button>}>
                    Este evento todavía no tiene un boleto guardado. Diséñalo y guárdalo antes de imprimir.
                </Alert>
            ) : null}

            <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}>
                <Tab label="Imprimir" />
                <Tab label="Impresiones" />
                <Tab label="Agregar entradas" />
                <Tab label="Impresora" />
                <Tab label="Rifa" />
            </Tabs>

            {pestana === 0 && diseno ? (
                <SelectorAsientos codigoEvento={codigoEvento} evento={evento} diseno={diseno} localidades={localidades} metodos={metodos} descuentos={descuentos}
                    recarga={recarga} preseleccion={preseleccion} fisicos={fisicos} onReimprimirUltima={reimprimirUltima}
                    imprimiendo={ocupado || imprimiendo} notificar={notificar} onImprimir={imprimirAsientos} />
            ) : null}
            {pestana === 1 ? (
                <Reporte codigoEvento={codigoEvento} localidades={localidades} recarga={recarga} notificar={notificar}
                    onCambio={() => setRecarga((n) => n + 1)}
                    onReimprimir={(ids) => (diseno ? imprimirAsientos(ids, { reimprimir: true }) : notificar("Primero guarda el diseño del boleto", "warning"))} />
            ) : null}
            {pestana === 2 ? (
                <AgregarEntradas codigoEvento={codigoEvento} localidades={localidades} notificar={notificar}
                    onAgregadas={(sel) => { setRecarga((n) => n + 1); setPreseleccion(sel); setPestana(0) }} />
            ) : null}
            {pestana === 4 ? <Rifa codigoEvento={codigoEvento} notificar={notificar} onCambio={() => setRecarga((n) => n + 1)} /> : null}
            {pestana === 3 && diseno ? <Impresora diseno={diseno} datosMuestra={datosMuestra} imprimir={imprimir} notificar={notificar} /> : null}

            <ConfirmarImpresion impresiones={confirmar} onCerrar={() => setConfirmar(null)} onFallidas={marcarFallidas} />
            {hoja}
            <Snackbar open={!!aviso} autoHideDuration={7000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
                {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)} variant="filled">{aviso.texto}</Alert> : <span />}
            </Snackbar>
        </Box>
    )
}
