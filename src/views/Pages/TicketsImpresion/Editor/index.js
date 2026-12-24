import { textoFechaEvento } from "utils/fechaEvento";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, Divider, FormControlLabel, IconButton, List, ListItemButton, ListItemIcon,
    ListItemText, Menu, MenuItem, Paper, Snackbar, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import SaveIcon from "@mui/icons-material/Save";
import PrintIcon from "@mui/icons-material/Print";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import FitScreenIcon from "@mui/icons-material/FitScreen";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import ImageIcon from "@mui/icons-material/Image";
import CropSquareIcon from "@mui/icons-material/CropSquare";
import HorizontalRuleIcon from "@mui/icons-material/HorizontalRule";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { puedoVer } from "utils/permisosPaginas";
import { GuardarDisenoBoleto, LocalidadesEvento, ObtenerDisenoBoleto, ObtenerEvento } from "utils/DisenoBoletoQuery";
import { ElegirCorrelativo, LocalidadesImpresion } from "utils/ImpresionBoletosQuery";
import { codigoDeMuestra } from "./codigoMuestra";
import {
    CAMPOS, TAMANOS, crearElemento, datosBoleto, duplicarElemento, nombreElemento, normalizarDiseno, plantillaInicial, rotarElemento,
} from "../diseno";
import { useImpresionBoletos } from "../Impresion";
import { CONFIG_PRECIO_INICIAL, calcularPrecio } from "../precios";
import Lienzo, { PX_POR_MM } from "./Lienzo";
import Propiedades, { Num } from "./Propiedades";

const MAX_HISTORIAL = 100;
const ICONO = { texto: TextFieldsIcon, qr: QrCode2Icon, imagen: ImageIcon, rect: CropSquareIcon, linea: HorizontalRuleIcon };

// Atajos de "Agregar campo": los mas usados primero, luego todos los campos sueltos
const ATAJOS_CAMPO = [
    {
        texto: "Cuadro de reservada", plantilla: "{reservada}", w: 40, h: 8,
        extra: { grosorBorde: 0.4, radio: 1, alineacion: "center", mayusculas: true, ocultarVacio: true },
    },
    {
        texto: "Cuadro de cortesía", plantilla: "{cortesia}", w: 40, h: 8,
        extra: { grosorBorde: 0.4, radio: 1, alineacion: "center", mayusculas: true, ocultarVacio: true },
    },
    { texto: "Nombre del titular (reservada / cortesía)", plantilla: "{nombre}", w: 40, extra: { ocultarVacio: true } },
    {
        texto: "Precio desglosado", plantilla: "Precio: {precio_base}\nServicio: {comision}\nIVA: {iva}\nComisión: {comision_bancaria}\nTOTAL: {precio}", w: 40, h: 22,
        extra: { multilinea: true, negrita: false, tamano: 7, vertical: "top" },
    },
    { texto: "Fila y silla", plantilla: "Fila {fila}, Silla {silla}", w: 30 },
    { texto: "Localidad y precio", plantilla: "{localidad}  {precio}", w: 50 },
    ...CAMPOS.map((c) => ({ texto: c.texto, plantilla: `{${c.clave}}`, w: 30 })),
];

// Vista previa del editor: precio de la localidad con IVA y comision por boleto (sin metodo de pago)
const CONFIG_VISTA = { ...CONFIG_PRECIO_INICIAL, metodo: "" }

const mensajeError = (err, porDefecto) => {
    const status = err?.response?.status
    if (status === 401 || status === 403) return err?.response?.data?.message || "Tu sesión expiró o no tienes permiso. Extiende la sesión o vuelve a iniciarla."
    if (status === 404) return "El servidor todavía no tiene el módulo de diseño de boletos."
    return err?.response?.data?.message || porDefecto
}

export default function EditorBoleto() {
    const { codigoEvento } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("tickets")

    const [evento, setEvento] = useState(null)
    const [localidades, setLocalidades] = useState([])
    const [diseno, setDiseno] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [errorCarga, setErrorCarga] = useState(null)
    const [seleccion, setSeleccion] = useState(null)
    const [zoom, setZoom] = useState(2)
    const [grilla, setGrilla] = useState(true)
    const [contornos, setContornos] = useState(false)
    const [paso, setPaso] = useState(0.5)
    const [verCampos, setVerCampos] = useState(false)
    const [muestra, setMuestra] = useState({ localidad: 0, fila: "A", silla: "1", numero: "0001", reservada: "", nombre: "", cortesia: "" })
    const [sucio, setSucio] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [aviso, setAviso] = useState(null)
    const [menuCampos, setMenuCampos] = useState(null)
    const [, setVersionHistorial] = useState(0)
    const historial = useRef({ pasado: [], futuro: [] })
    const ultimoGrupo = useRef({ clave: null, t: 0 })
    const disenoRef = useRef(null)
    disenoRef.current = diseno
    const areaLienzo = useRef(null)
    const { imprimir, hoja, imprimiendo } = useImpresionBoletos()
    const notificar = useCallback((texto, tipo = "info") => setAviso({ texto, tipo }), [])

    const ajustarZoom = useCallback((d = disenoRef.current) => {
        const area = areaLienzo.current
        if (!area || !d) return
        const disponible = area.clientWidth - 48
        setZoom(Math.max(0.5, Math.min(5, Math.floor((disponible / (d.ancho * PX_POR_MM)) * 10) / 10)))
    }, [])

    useEffect(() => {
        if (!permitido) return
        let vigente = true
        const cargar = async () => {
            setCargando(true)
            try {
                const [ev, locs, dis] = await Promise.all([ObtenerEvento(codigoEvento), LocalidadesEvento(codigoEvento), ObtenerDisenoBoleto(codigoEvento)])
                if (!vigente) return
                if (!ev?.success || !ev.data) { setErrorCarga(ev?.message || "No se encontró el evento"); return }
                setEvento(ev.data)
                setLocalidades(locs)
                const inicial = dis?.data?.diseno ? normalizarDiseno(dis.data.diseno) : plantillaInicial(ev.data)
                setDiseno(inicial)
                setSucio(!dis?.data?.diseno)
                requestAnimationFrame(() => ajustarZoom(inicial))
            } catch (err) {
                if (vigente) setErrorCarga(mensajeError(err, "No se pudo cargar el diseño del boleto"))
            } finally {
                if (vigente) setCargando(false)
            }
        }
        cargar()
        return () => { vigente = false }
    }, [codigoEvento, permitido, ajustarZoom])

    // Aviso del navegador si se cierra la pestana con cambios sin guardar
    useEffect(() => {
        if (!sucio) return
        const avisar = (e) => { e.preventDefault(); e.returnValue = "" }
        window.addEventListener("beforeunload", avisar)
        return () => window.removeEventListener("beforeunload", avisar)
    }, [sucio])

    // ---------- historial (deshacer / rehacer) ----------
    const guardarHistoria = useCallback((grupo) => {
        const ahora = Date.now()
        const ultimo = ultimoGrupo.current
        if (grupo && ultimo.clave === grupo && ahora - ultimo.t < 1200) { ultimo.t = ahora; return }
        ultimoGrupo.current = { clave: grupo || null, t: ahora }
        const h = historial.current
        h.pasado.push(disenoRef.current)
        if (h.pasado.length > MAX_HISTORIAL) h.pasado.shift()
        h.futuro = []
        setVersionHistorial((v) => v + 1)
        setSucio(true)
    }, [])

    const aplicar = useCallback((cambio, grupo) => {
        guardarHistoria(grupo)
        setDiseno((d) => cambio(d))
    }, [guardarHistoria])

    const deshacer = useCallback(() => {
        const h = historial.current
        if (!h.pasado.length) return
        h.futuro.push(disenoRef.current)
        setDiseno(h.pasado.pop())
        ultimoGrupo.current = { clave: null, t: 0 }
        setVersionHistorial((v) => v + 1)
        setSucio(true)
    }, [])

    const rehacer = useCallback(() => {
        const h = historial.current
        if (!h.futuro.length) return
        h.pasado.push(disenoRef.current)
        setDiseno(h.futuro.pop())
        ultimoGrupo.current = { clave: null, t: 0 }
        setVersionHistorial((v) => v + 1)
        setSucio(true)
    }, [])

    // ---------- operaciones sobre elementos ----------
    const cambiarElemento = useCallback((id, cambios, grupo) => aplicar((d) => ({
        ...d, elementos: d.elementos.map((el) => (el.id === id ? { ...el, ...cambios } : el)),
    }), grupo), [aplicar])

    // Durante un arrastre: el historial se guarda una vez al empezar (onInicioCambio)
    const moverElemento = useCallback((id, caja) => setDiseno((d) => ({
        ...d, elementos: d.elementos.map((el) => (el.id === id ? { ...el, ...caja } : el)),
    })), [])

    const agregar = (tipo, propiedades = {}) => {
        const base = crearElemento(tipo, propiedades)
        const d = disenoRef.current
        const el = {
            ...base,
            x: Math.round(Math.max(0, (d.ancho - base.w) / 2) * 2) / 2,
            y: Math.round(Math.max(0, (d.alto - base.h) / 2) * 2) / 2,
        }
        if (tipo === "linea") el.y = 0
        if (tipo === "linea" && el.orientacion === "h") { el.x = 0; el.y = Math.round(d.alto / 2) }
        aplicar((dd) => ({ ...dd, elementos: [...dd.elementos, el] }))
        setSeleccion(el.id)
    }

    const conSeleccion = (fn) => () => {
        const el = disenoRef.current?.elementos.find((e) => e.id === seleccion)
        if (el) fn(el)
    }
    const eliminar = conSeleccion((el) => {
        aplicar((d) => ({ ...d, elementos: d.elementos.filter((e) => e.id !== el.id) }))
        setSeleccion(null)
    })
    const duplicar = conSeleccion((el) => {
        const copia = duplicarElemento(el)
        aplicar((d) => {
            const i = d.elementos.findIndex((e) => e.id === el.id)
            const elementos = [...d.elementos]
            elementos.splice(i + 1, 0, copia)
            return { ...d, elementos }
        })
        setSeleccion(copia.id)
    })
    const rotar = conSeleccion((el) => cambiarElemento(el.id, rotarElemento(el)))
    const moverCapa = (id, hacia) => aplicar((d) => {
        const elementos = [...d.elementos]
        const i = elementos.findIndex((e) => e.id === id)
        if (i < 0) return d
        const [el] = elementos.splice(i, 1)
        const destino = { frente: elementos.length, fondo: 0, subir: Math.min(elementos.length, i + 1), bajar: Math.max(0, i - 1) }[hacia]
        elementos.splice(destino, 0, el)
        return { ...d, elementos }
    })
    const ordenar = (hacia) => seleccion && moverCapa(seleccion, hacia)

    const restablecer = () => {
        if (!window.confirm("¿Reemplazar todo el diseño por la plantilla inicial? Puedes deshacerlo con Ctrl+Z.")) return
        aplicar((d) => plantillaInicial(evento, d.ancho, d.alto))
        setSeleccion(null)
    }

    // ---------- teclado ----------
    const teclado = useRef({})
    teclado.current = { deshacer, rehacer, eliminar, duplicar, rotar, cambiarElemento, seleccion, paso }
    useEffect(() => {
        const alPresionar = (e) => {
            const t = e.target
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return
            const k = teclado.current
            const ctrl = e.ctrlKey || e.metaKey
            const tecla = e.key.toLowerCase()
            if (ctrl && tecla === "z" && !e.shiftKey) { e.preventDefault(); k.deshacer(); return }
            if (ctrl && (tecla === "y" || (tecla === "z" && e.shiftKey))) { e.preventDefault(); k.rehacer(); return }
            if (!k.seleccion) return
            if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); k.eliminar(); return }
            if (ctrl && tecla === "d") { e.preventDefault(); k.duplicar(); return }
            if (ctrl && tecla === "r") { e.preventDefault(); k.rotar(); return }
            if (e.key === "Escape") { setSeleccion(null); return }
            const flechas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
            if (flechas[e.key]) {
                e.preventDefault()
                const el = disenoRef.current?.elementos.find((x) => x.id === k.seleccion)
                if (!el || el.bloqueado) return
                const salto = e.shiftKey ? 5 : (k.paso || 0.5)
                const [dx, dy] = flechas[e.key]
                k.cambiarElemento(el.id, { x: Math.round((el.x + dx * salto) * 100) / 100, y: Math.round((el.y + dy * salto) * 100) / 100 }, `${el.id}:flechas`)
            }
        }
        window.addEventListener("keydown", alPresionar)
        return () => window.removeEventListener("keydown", alPresionar)
    }, [])

    // ---------- datos de prueba ----------
    const localidad = localidades[muestra.localidad]

    // Codigo (QR) de muestra: el de un asiento REAL de esa localidad, para ver el boleto como saldra. Si no se puede traer
    // (sin permiso, sin asientos libres) se usa uno con el mismo formato que los reales.
    const [codigosReales, setCodigosReales] = useState({})
    const nombreLocalidad = localidad?.localidad
    useEffect(() => {
        if (!permitido || !nombreLocalidad || codigosReales[nombreLocalidad] !== undefined) return
        let vigente = true
        ;(async () => {
            let codigo = null
            try {
                const r = await LocalidadesImpresion(codigoEvento)
                const loc = (r?.data || []).find((l) => String(l.localidad).trim() === String(nombreLocalidad).trim())
                if (loc) {
                    const e = await ElegirCorrelativo(codigoEvento, loc.id_localidades, { siguientes: 1 })
                    codigo = e?.data?.[0]?.codigo || null
                }
            } catch (_e) { /* se usa el de muestra */ }
            if (vigente) setCodigosReales((prev) => ({ ...prev, [nombreLocalidad]: codigo }))
        })()
        return () => { vigente = false }
    }, [permitido, codigoEvento, nombreLocalidad, codigosReales])
    const datosPrueba = useMemo(() => datosBoleto(evento, {
        localidad: localidad?.localidad || "General",
        precio: localidad ? localidad.precio_normal : 0,
        fila: muestra.fila,
        silla: muestra.silla,
        numero: muestra.numero,
        codigo: codigosReales[localidad?.localidad] || codigoDeMuestra(`${codigoEvento}-${localidad?.localidad || ""}`),
        reservada: muestra.reservada,
        nombre: muestra.nombre,
        cortesia: muestra.cortesia,
        cortesiaEnPrecio: !!muestra.cortesia,
        detalle: calcularPrecio({ localidad, evento, config: CONFIG_VISTA, cortesia: !!muestra.cortesia }),
    }), [evento, localidad, muestra, codigoEvento, codigosReales])
    // Sin datos, rellenar() deja los {campos} tal cual: asi se ve que campo va en cada lugar
    const datos = verCampos ? {} : datosPrueba

    const guardar = async () => {
        setGuardando(true)
        try {
            const r = await GuardarDisenoBoleto(codigoEvento, disenoRef.current)
            if (r?.success) { setSucio(false); notificar("Diseño guardado", "success") }
            else notificar(r?.message || "No se pudo guardar", "error")
        } catch (err) {
            notificar(mensajeError(err, "No se pudo guardar el diseño"), "error")
        } finally {
            setGuardando(false)
        }
    }

    // Usa la configuracion de impresora de esta PC (Tickets > Imprimir > Impresora)
    const imprimirPrueba = () => imprimir(diseno, [datosPrueba]).catch((err) => notificar(err.message, "error"))

    const cambiarTamano = (ancho, alto) => aplicar((d) => ({ ...d, ancho, alto }), "papel")

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Tickets. Pídele a un administrador que te dé la página en Ajustes → Permisos de páginas.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    if (errorCarga || !diseno) {
        return (
            <Box p={2}>
                <Alert severity="error" sx={{ mb: 2 }}>{errorCarga || "No se pudo cargar el diseño"}</Alert>
                <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/admin/Tickets-Impresion")}>Volver a eventos</Button>
            </Box>
        )
    }

    const seleccionado = diseno.elementos.find((el) => el.id === seleccion) || null
    const tamanoActual = TAMANOS.findIndex((t) => t.ancho === diseno.ancho && t.alto === diseno.alto)
    const h = historial.current

    return (
        <Box p={2}>
            {/* Encabezado */}
            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" mb={1}>
                <IconButton onClick={() => {
                    if (sucio && !window.confirm("Hay cambios sin guardar. ¿Salir de todos modos?")) return
                    navigate("/admin/Tickets-Impresion")
                }}><ArrowBackIcon /></IconButton>
                <Box flex={1} minWidth={200}>
                    <Typography variant="h5" lineHeight={1.2}>Boleto: {evento?.nombreConcierto}</Typography>
                    <Typography variant="body2" color="text.secondary">
                        {[textoFechaEvento(evento), evento?.lugarConcierto, evento?.cuidadConcert].filter(Boolean).join(" · ")} · {codigoEvento}
                    </Typography>
                </Box>
                <Chip size="small" color={sucio ? "warning" : "success"} label={sucio ? "Cambios sin guardar" : "Guardado"} />
                <Tooltip title="Deshacer (Ctrl+Z)"><span><IconButton onClick={deshacer} disabled={!h.pasado.length}><UndoIcon /></IconButton></span></Tooltip>
                <Tooltip title="Rehacer (Ctrl+Y)"><span><IconButton onClick={rehacer} disabled={!h.futuro.length}><RedoIcon /></IconButton></span></Tooltip>
                <Button variant="outlined" startIcon={<PrintIcon />} onClick={imprimirPrueba} disabled={imprimiendo}>Imprimir prueba</Button>
                <Button variant="outlined" onClick={() => {
                    if (sucio && !window.confirm("Hay cambios sin guardar. ¿Ir a imprimir de todos modos? Se imprimirá el último diseño guardado.")) return
                    navigate(`/admin/Tickets-Impresion/${codigoEvento}/imprimir`)
                }}>Ir a imprimir boletos</Button>
                <Button variant="contained" startIcon={guardando ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />} onClick={guardar} disabled={guardando}>
                    Guardar
                </Button>
            </Box>

            {/* Papel, vista y datos de prueba */}
            <Paper variant="outlined" sx={{ p: 1.5, mb: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                <TextField size="small" select label="Tamaño del boleto" sx={{ minWidth: 250 }} value={tamanoActual}
                    onChange={(e) => { const t = TAMANOS[e.target.value]; if (t) { cambiarTamano(t.ancho, t.alto); requestAnimationFrame(() => ajustarZoom()) } }}>
                    {TAMANOS.map((t, i) => <MenuItem key={t.nombre} value={i}>{t.nombre}</MenuItem>)}
                    <MenuItem value={-1} disabled>Personalizado</MenuItem>
                </TextField>
                <Num label="Ancho" sufijo="mm" min={20} max={500} step={1} value={diseno.ancho} onChange={(v) => cambiarTamano(v, diseno.alto)} width={100} />
                <Num label="Alto" sufijo="mm" min={20} max={500} step={1} value={diseno.alto} onChange={(v) => cambiarTamano(diseno.ancho, v)} width={100} />
                <Divider orientation="vertical" flexItem />
                <Box display="flex" alignItems="center">
                    <IconButton size="small" onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}><ZoomOutIcon /></IconButton>
                    <Typography variant="body2" sx={{ width: 48, textAlign: "center" }}>{Math.round(zoom * 100)}%</Typography>
                    <IconButton size="small" onClick={() => setZoom((z) => Math.min(6, Math.round((z + 0.25) * 100) / 100))}><ZoomInIcon /></IconButton>
                    <Tooltip title="Ajustar a la pantalla"><IconButton size="small" onClick={() => ajustarZoom()}><FitScreenIcon /></IconButton></Tooltip>
                </Box>
                <FormControlLabel control={<Switch size="small" checked={grilla} onChange={(e) => setGrilla(e.target.checked)} />} label="Cuadrícula" />
                <FormControlLabel control={<Switch size="small" checked={contornos} onChange={(e) => setContornos(e.target.checked)} />} label="Contornos" />
                <TextField size="small" select label="Imán" value={paso} onChange={(e) => setPaso(Number(e.target.value))} sx={{ width: 110 }}>
                    <MenuItem value={0}>Libre</MenuItem>
                    <MenuItem value={0.5}>0.5 mm</MenuItem>
                    <MenuItem value={1}>1 mm</MenuItem>
                    <MenuItem value={2.5}>2.5 mm</MenuItem>
                </TextField>
            </Paper>

            {/* Agregar */}
            <Paper variant="outlined" sx={{ p: 1, mb: 2, display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
                <Typography variant="subtitle2" mx={1}>Agregar:</Typography>
                <Button size="small" variant="outlined" startIcon={<TextFieldsIcon />} onClick={() => agregar("texto")}>Texto</Button>
                <Button size="small" variant="outlined" startIcon={<TextFieldsIcon />} onClick={(e) => setMenuCampos(e.currentTarget)}>Campo</Button>
                <Button size="small" variant="outlined" startIcon={<QrCode2Icon />} onClick={() => agregar("qr")}>QR</Button>
                <Button size="small" variant="outlined" startIcon={<ImageIcon />} onClick={() => agregar("imagen")}>Imagen</Button>
                <Button size="small" variant="outlined" startIcon={<CropSquareIcon />} onClick={() => agregar("rect")}>Recuadro</Button>
                <Button size="small" variant="outlined" startIcon={<HorizontalRuleIcon sx={{ transform: "rotate(90deg)" }} />}
                    onClick={() => agregar("linea", { h: diseno.alto })}>Línea de corte</Button>
                <Button size="small" variant="outlined" startIcon={<HorizontalRuleIcon />}
                    onClick={() => agregar("linea", { orientacion: "h", w: diseno.ancho, h: 2, estiloLinea: "solid" })}>Línea</Button>
                <Box flex={1} />
                <Button size="small" color="warning" startIcon={<RestartAltIcon />} onClick={restablecer}>Restablecer plantilla</Button>
                <Menu anchorEl={menuCampos} open={!!menuCampos} onClose={() => setMenuCampos(null)}>
                    {ATAJOS_CAMPO.map((a) => (
                        <MenuItem key={a.texto} dense onClick={() => {
                            setMenuCampos(null)
                            agregar("texto", { texto: a.plantilla, w: a.w, h: a.h || 6, negrita: true, ...a.extra })
                        }}>
                            <ListItemText primary={a.texto} secondary={a.plantilla} />
                        </MenuItem>
                    ))}
                </Menu>
            </Paper>

            <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) 340px" }, alignItems: "start" }}>
                {/* Lienzo */}
                <Box minWidth={0}>
                    <Paper variant="outlined" ref={areaLienzo} sx={{ p: 3, overflow: "auto", background: "#e9ecef", display: "flex", justifyContent: "safe center", minHeight: 260 }}>
                        <Lienzo
                            diseno={diseno} datos={datos} zoom={zoom} seleccion={seleccion} onSeleccionar={setSeleccion}
                            onInicioCambio={() => guardarHistoria(null)} onCambio={moverElemento}
                            grilla={grilla} paso={paso} contornos={contornos}
                        />
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 1.5, mt: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                        <Typography variant="subtitle2">Vista previa con:</Typography>
                        <TextField size="small" select label="Localidad" sx={{ minWidth: 180 }} value={localidades.length ? muestra.localidad : ""}
                            disabled={!localidades.length || verCampos} onChange={(e) => setMuestra({ ...muestra, localidad: Number(e.target.value) })}>
                            {localidades.map((l, i) => <MenuItem key={`${l.localidad}-${i}`} value={i}>{l.localidad}</MenuItem>)}
                        </TextField>
                        <TextField size="small" label="Fila" value={muestra.fila} disabled={verCampos} onChange={(e) => setMuestra({ ...muestra, fila: e.target.value })} sx={{ width: 80 }} />
                        <TextField size="small" label="Silla" value={muestra.silla} disabled={verCampos} onChange={(e) => setMuestra({ ...muestra, silla: e.target.value })} sx={{ width: 80 }} />
                        <TextField size="small" label="Numeración" value={muestra.numero} disabled={verCampos} onChange={(e) => setMuestra({ ...muestra, numero: e.target.value })} sx={{ width: 110 }} />
                        <TextField size="small" label="Reservada" placeholder="(boleto normal)" value={muestra.reservada} disabled={verCampos}
                            onChange={(e) => setMuestra({ ...muestra, reservada: e.target.value })} sx={{ width: 140 }} />
                        <TextField size="small" label="Cortesía" placeholder="(no)" value={muestra.cortesia} disabled={verCampos}
                            onChange={(e) => setMuestra({ ...muestra, cortesia: e.target.value })} sx={{ width: 120 }} />
                        <TextField size="small" label="Nombre" value={muestra.nombre} disabled={verCampos}
                            onChange={(e) => setMuestra({ ...muestra, nombre: e.target.value })} sx={{ width: 140 }} />
                        <FormControlLabel control={<Switch size="small" checked={verCampos} onChange={(e) => setVerCampos(e.target.checked)} />} label="Ver nombres de campos" />
                    </Paper>
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        Atajos: flechas mueven 0.5 mm (Shift: 5 mm) · Supr elimina · Ctrl+D duplica · Ctrl+R gira 90° · Ctrl+Z / Ctrl+Y deshacer y rehacer.
                        Los campos entre llaves, como {"{localidad}"} o {"{silla}"}, se reemplazan por los datos de cada boleto al imprimir.
                    </Typography>
                </Box>

                {/* Propiedades y capas */}
                <Box display="flex" flexDirection="column" gap={2}>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="subtitle2" mb={1.5}>{seleccionado ? `Propiedades: ${nombreElemento(seleccionado)}` : "Propiedades"}</Typography>
                        <Propiedades
                            el={seleccionado} diseno={diseno} notificar={notificar}
                            cambiar={(cambios, grupo) => seleccionado && cambiarElemento(seleccionado.id, cambios, grupo)}
                            acciones={{ rotar, duplicar, eliminar, ordenar }}
                        />
                        {!seleccionado ? (
                            <Box mt={2}>
                                <Typography variant="caption" display="block" mb={0.5}>Color de fondo del boleto</Typography>
                                <input type="color" value={diseno.fondo || "#ffffff"} onChange={(e) => aplicar((d) => ({ ...d, fondo: e.target.value }), "fondo")} />
                            </Box>
                        ) : null}
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="subtitle2">Capas</Typography>
                        <Typography variant="caption" color="text.secondary">Las de arriba se dibujan encima.</Typography>
                        <List dense disablePadding sx={{ maxHeight: 420, overflowY: "auto", mt: 1 }}>
                            {[...diseno.elementos].reverse().map((el) => {
                                const Icono = ICONO[el.tipo] || TextFieldsIcon
                                return (
                                    <ListItemButton key={el.id} selected={el.id === seleccion} onClick={() => setSeleccion(el.id)} sx={{ pr: 0, opacity: el.visible === false ? 0.5 : 1 }}>
                                        <ListItemIcon sx={{ minWidth: 28 }}><Icono fontSize="small" /></ListItemIcon>
                                        <ListItemText primary={nombreElemento(el)} primaryTypographyProps={{ noWrap: true, variant: "body2" }} />
                                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); cambiarElemento(el.id, { visible: el.visible === false }) }}>
                                            {el.visible === false ? <VisibilityOffIcon sx={{ fontSize: 16 }} /> : <VisibilityIcon sx={{ fontSize: 16 }} />}
                                        </IconButton>
                                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); cambiarElemento(el.id, { bloqueado: !el.bloqueado }) }}>
                                            {el.bloqueado ? <LockIcon sx={{ fontSize: 16 }} /> : <LockOpenIcon sx={{ fontSize: 16 }} />}
                                        </IconButton>
                                        <Box display="flex" flexDirection="column">
                                            <IconButton size="small" sx={{ p: 0 }} onClick={(e) => { e.stopPropagation(); moverCapa(el.id, "subir") }}><KeyboardArrowUpIcon sx={{ fontSize: 16 }} /></IconButton>
                                            <IconButton size="small" sx={{ p: 0 }} onClick={(e) => { e.stopPropagation(); moverCapa(el.id, "bajar") }}><KeyboardArrowDownIcon sx={{ fontSize: 16 }} /></IconButton>
                                        </Box>
                                    </ListItemButton>
                                )
                            })}
                        </List>
                    </Paper>
                </Box>
            </Box>

            {hoja}
            <Snackbar open={!!aviso} autoHideDuration={5000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
                {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)} variant="filled">{aviso.texto}</Alert> : <span />}
            </Snackbar>
        </Box>
    )
}
