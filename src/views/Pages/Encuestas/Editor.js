import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, FormControlLabel, IconButton, MenuItem, Paper, Slider, Switch, Tab, Tabs, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import BarChartIcon from "@mui/icons-material/BarChart";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { puedoVer } from "utils/permisosPaginas";
import { EventosActivos, Obtenerlinkimagen } from "utils/Querypanel";
import { EncuestaDetalle, GuardarEncuesta, enlaceEncuesta, mensajeEncuesta } from "utils/EncuestasQuery";
import Vista from "../Encuesta/Vista";
import { CON_OPCIONES, DISENO_BASE, FUENTES, TEMAS, TIPOS, cargarFuente, familia, preguntaNueva } from "../Encuesta/temas";

/* Admin > Encuestas > crear o editar. Tres pestañas (Preguntas, Diseño, Ajustes) y, al lado, la vista previa en vivo
   de como la ve el cliente. */

const VACIA = {
    id: null, slug: "", titulo: "", descripcion: "", codigoEvento: "", nombre_evento: "", activa: false, abre_en: "", cierra_en: "", max_respuestas: "",
    una_por_dispositivo: true, mensaje_final: "¡Gracias por responder! Tu opinión nos ayuda a mejorar.", texto_boton: "Enviar respuestas", diseno: DISENO_BASE,
}
const conClave = (p) => ({ ...p, clave: p.clave || `p${p.id}` })

function SubirImagen({ titulo, valor, onCambio, ayuda, ancho = 1920 }) {
    const [subiendo, setSubiendo] = useState(false)
    const [error, setError] = useState("")
    const ref = useRef(null)
    const elegir = async (e) => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ""
        if (!f) return
        if (!/^image\//.test(f.type)) { setError("Elige una imagen (JPG, PNG o WebP)."); return }
        setError(""); setSubiendo(true)
        const url = await Obtenerlinkimagen(f, { comprimir: true, maxAncho: ancho, calidad: 0.85 })
        setSubiendo(false)
        if (!url || !/^https:\/\//.test(url)) setError("No se pudo subir la imagen. Inténtalo de nuevo.")
        else onCambio(url)
    }
    return (
        <Box>
            <Typography variant="body2" fontWeight={600}>{titulo}</Typography>
            {ayuda ? <Typography variant="caption" color="text.secondary" display="block">{ayuda}</Typography> : null}
            <Box display="flex" alignItems="center" gap={1.5} mt={0.75}>
                {valor ? <Box component="img" src={valor} alt="" sx={{ width: 96, height: 56, objectFit: "cover", borderRadius: 1, border: "1px solid", borderColor: "divider" }} /> : null}
                <input ref={ref} type="file" accept="image/*" hidden onChange={elegir} />
                <Button size="small" variant="outlined" disabled={subiendo} onClick={() => ref.current?.click()}>{subiendo ? "Subiendo…" : valor ? "Cambiar" : "Subir imagen"}</Button>
                {valor ? <Button size="small" color="inherit" onClick={() => onCambio("")}>Quitar</Button> : null}
            </Box>
            {error ? <Typography variant="caption" color="error" display="block">{error}</Typography> : null}
        </Box>
    )
}

function Color({ titulo, valor, onCambio }) {
    return (
        <Box display="flex" alignItems="center" gap={1.25}>
            <input type="color" value={valor} onChange={(e) => onCambio(e.target.value)} aria-label={titulo} style={{ width: 44, height: 36, border: "1px solid #cbd5e1", borderRadius: 6, padding: 2, background: "none", cursor: "pointer" }} />
            <Box><Typography variant="body2" fontWeight={600} lineHeight={1.2}>{titulo}</Typography><Typography variant="caption" color="text.secondary">{valor}</Typography></Box>
        </Box>
    )
}

function TarjetaPregunta({ p, n, total, onCambio, onMover, onDuplicar, onBorrar }) {
    const conOpciones = CON_OPCIONES.includes(p.tipo)
    const cambiarTipo = (tipo) => onCambio({
        ...p, tipo,
        opciones: CON_OPCIONES.includes(tipo) ? (p.opciones.length >= 2 ? p.opciones : ["Opción 1", "Opción 2"]) : [],
        config: tipo === "escala" ? { min: 1, max: 5, etiquetaMin: "", etiquetaMax: "" } : CON_OPCIONES.includes(tipo) ? { otra: !!p.config?.otra && tipo !== "lista" } : {},
    })
    const opciones = p.opciones
    const setOpcion = (i, v) => onCambio({ ...p, opciones: opciones.map((o, k) => (k === i ? v : o)) })
    const cfg = p.config || {}
    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderLeft: "5px solid", borderLeftColor: "primary.main" }}>
            <Box display="flex" gap={1} alignItems="center" mb={1.5}>
                <Chip size="small" label={`Pregunta ${n + 1}`} color="primary" />
                <Box flexGrow={1} />
                <Tooltip title="Subir"><span><IconButton size="small" disabled={n === 0} onClick={() => onMover(-1)}><ArrowUpwardIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Bajar"><span><IconButton size="small" disabled={n === total - 1} onClick={() => onMover(1)}><ArrowDownwardIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Duplicar"><IconButton size="small" onClick={onDuplicar}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Borrar la pregunta"><IconButton size="small" color="error" onClick={onBorrar}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>
            </Box>
            <Box display="grid" gap={1.5} sx={{ gridTemplateColumns: { xs: "1fr", sm: "1fr 230px" } }}>
                <TextField size="small" label="Pregunta" value={p.texto} onChange={(e) => onCambio({ ...p, texto: e.target.value })} inputProps={{ maxLength: 500 }} />
                <TextField select size="small" label="Tipo de respuesta" value={p.tipo} onChange={(e) => cambiarTipo(e.target.value)}>
                    {TIPOS.map((t) => <MenuItem key={t.valor} value={t.valor}>{t.icono} {t.nombre}</MenuItem>)}
                </TextField>
            </Box>
            <TextField size="small" fullWidth label="Texto de ayuda (opcional)" value={p.ayuda} onChange={(e) => onCambio({ ...p, ayuda: e.target.value })} inputProps={{ maxLength: 500 }} sx={{ mt: 1.5 }} />

            {conOpciones ? (
                <Box mt={1.5}>
                    <Typography variant="body2" fontWeight={600} mb={0.75}>Opciones</Typography>
                    {opciones.map((o, i) => (
                        <Box key={i} display="flex" alignItems="center" gap={0.5} mb={0.75}>
                            <Typography variant="body2" color="text.secondary" sx={{ width: 22, textAlign: "right" }}>{p.tipo === "varias" ? "☐" : p.tipo === "lista" ? `${i + 1}.` : "○"}</Typography>
                            <TextField size="small" fullWidth value={o} onChange={(e) => setOpcion(i, e.target.value)} inputProps={{ maxLength: 120 }} />
                            <IconButton size="small" disabled={i === 0} onClick={() => { const c = [...opciones]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; onCambio({ ...p, opciones: c }) }}><ArrowUpwardIcon fontSize="inherit" /></IconButton>
                            <IconButton size="small" disabled={i === opciones.length - 1} onClick={() => { const c = [...opciones]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; onCambio({ ...p, opciones: c }) }}><ArrowDownwardIcon fontSize="inherit" /></IconButton>
                            <IconButton size="small" disabled={opciones.length <= 2} onClick={() => onCambio({ ...p, opciones: opciones.filter((_x, k) => k !== i) })}><CloseIcon fontSize="inherit" /></IconButton>
                        </Box>
                    ))}
                    <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                        <Button size="small" startIcon={<AddIcon />} disabled={opciones.length >= 40} onClick={() => onCambio({ ...p, opciones: [...opciones, `Opción ${opciones.length + 1}`] })}>Agregar opción</Button>
                        {p.tipo !== "lista" ? <FormControlLabel control={<Checkbox size="small" checked={!!cfg.otra} onChange={(e) => onCambio({ ...p, config: { ...cfg, otra: e.target.checked } })} />} label={<Typography variant="body2">Permitir "Otro: …"</Typography>} /> : null}
                    </Box>
                </Box>
            ) : null}

            {p.tipo === "escala" ? (
                <Box mt={1.5} display="flex" gap={1.5} flexWrap="wrap">
                    <TextField select size="small" label="Desde" value={cfg.min ?? 1} onChange={(e) => onCambio({ ...p, config: { ...cfg, min: Number(e.target.value) } })} sx={{ width: 100 }}>
                        <MenuItem value={0}>0</MenuItem><MenuItem value={1}>1</MenuItem>
                    </TextField>
                    <TextField select size="small" label="Hasta" value={cfg.max ?? 5} onChange={(e) => onCambio({ ...p, config: { ...cfg, max: Number(e.target.value) } })} sx={{ width: 100 }}>
                        {[3, 4, 5, 6, 7, 8, 9, 10].filter((v) => v > (cfg.min ?? 1) + 1).map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                    </TextField>
                    <TextField size="small" label="Etiqueta del mínimo" placeholder="Nada probable" value={cfg.etiquetaMin || ""} onChange={(e) => onCambio({ ...p, config: { ...cfg, etiquetaMin: e.target.value } })} inputProps={{ maxLength: 40 }} sx={{ flex: "1 1 160px" }} />
                    <TextField size="small" label="Etiqueta del máximo" placeholder="Muy probable" value={cfg.etiquetaMax || ""} onChange={(e) => onCambio({ ...p, config: { ...cfg, etiquetaMax: e.target.value } })} inputProps={{ maxLength: 40 }} sx={{ flex: "1 1 160px" }} />
                    {(cfg.min ?? 1) === 0 && (cfg.max ?? 5) === 10 ? <Alert severity="info" sx={{ width: "100%" }}>Escala de 0 a 10: en las estadísticas verás también el índice NPS.</Alert> : null}
                </Box>
            ) : null}

            <Box mt={1.5}><FormControlLabel control={<Switch checked={p.obligatoria} onChange={(e) => onCambio({ ...p, obligatoria: e.target.checked })} />} label="Obligatoria" /></Box>
        </Paper>
    )
}

export default function Editor() {
    const { id } = useParams()
    const navigate = useNavigate()
    const permitido = puedoVer("encuestas")
    const esNueva = id === "nueva"
    const [enc, setEnc] = useState(VACIA)
    const [preguntas, setPreguntas] = useState([])
    const [respuestas, setRespuestas] = useState(0)
    const [cargando, setCargando] = useState(!esNueva)
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState(null)
    const [pestana, setPestana] = useState(0)
    const [eventos, setEventos] = useState([])
    const [sucio, setSucio] = useState(false)
    const inicial = useRef(true)

    const cargar = useCallback(async () => {
        if (esNueva) { setEnc(VACIA); setPreguntas([preguntaNueva("una")]); setCargando(false); return }
        setCargando(true)
        try {
            const r = await EncuestaDetalle(id)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo cargar" }); return }
            setEnc({ ...VACIA, ...r.encuesta, max_respuestas: r.encuesta.max_respuestas || "", abre_en: r.encuesta.abre_en || "", cierra_en: r.encuesta.cierra_en || "", diseno: { ...DISENO_BASE, ...r.encuesta.diseno } })
            setPreguntas(r.preguntas.map(conClave)); setRespuestas(r.respuestas || 0)
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo cargar la encuesta") }) } finally { setCargando(false); inicial.current = true; setSucio(false) }
    }, [id, esNueva])
    useEffect(() => { if (permitido) cargar() }, [permitido, cargar])
    useEffect(() => {
        EventosActivos("ACTIVO").then((r) => setEventos(Array.isArray(r?.data) ? r.data : [])).catch(() => setEventos([]))
    }, [])
    // Cualquier cambio despues de cargar marca "sin guardar" y avisa al salir
    useEffect(() => { if (inicial.current) { inicial.current = false; return } setSucio(true) }, [enc, preguntas]) // eslint-disable-line
    useEffect(() => {
        if (!sucio) return undefined
        const f = (e) => { e.preventDefault(); e.returnValue = "" }
        window.addEventListener("beforeunload", f)
        return () => window.removeEventListener("beforeunload", f)
    }, [sucio])
    useEffect(() => { cargarFuente(enc.diseno.fuente) }, [enc.diseno.fuente])

    const set = (campo, valor) => setEnc((e) => ({ ...e, [campo]: valor }))
    const setDiseno = (campo, valor) => setEnc((e) => ({ ...e, diseno: { ...e.diseno, [campo]: valor } }))
    const cambiarPregunta = (i, p) => setPreguntas((l) => l.map((x, k) => (k === i ? p : x)))
    const mover = (i, d) => setPreguntas((l) => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c })
    const duplicar = (i) => setPreguntas((l) => { const c = [...l]; c.splice(i + 1, 0, { ...l[i], id: null, clave: `n${Date.now()}${i}` }); return c })
    const borrar = (i) => {
        const p = preguntas[i]
        if (p.id && respuestas > 0 && !window.confirm("Esta pregunta ya tiene respuestas: al guardar se borrarán junto con la pregunta. ¿Continuar?")) return
        setPreguntas((l) => l.filter((_x, k) => k !== i))
    }
    const agregar = (tipo) => setPreguntas((l) => [...l, preguntaNueva(tipo)])

    const guardar = async () => {
        setGuardando(true); setMensaje(null)
        try {
            const r = await GuardarEncuesta({
                ...enc, max_respuestas: enc.max_respuestas === "" ? null : Number(enc.max_respuestas), abre_en: enc.abre_en || null, cierra_en: enc.cierra_en || null,
                preguntas: preguntas.map((p) => ({ id: p.id, tipo: p.tipo, texto: p.texto, ayuda: p.ayuda, obligatoria: p.obligatoria, opciones: p.opciones, config: p.config })),
            })
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar" }); return }
            setSucio(false)
            if (esNueva) { navigate(`/admin/Encuestas/editar/${r.id}`, { replace: true }); return }
            await cargar()
            setMensaje({ tipo: "success", texto: "Encuesta guardada." })
        } catch (err) { setMensaje({ tipo: "error", texto: mensajeEncuesta(err, "No se pudo guardar. Revisa tu conexión.") }) } finally { setGuardando(false) }
    }
    const salir = () => { if (!sucio || window.confirm("Tienes cambios sin guardar. ¿Salir de todos modos?")) navigate("/admin/Encuestas") }

    const encuestaVista = useMemo(() => ({ ...enc, nombre_evento: enc.nombre_evento }), [enc])
    const preguntasVista = useMemo(() => preguntas.map((p) => ({ ...p, texto: p.texto || "(escribe la pregunta)" })), [preguntas])

    if (!permitido) return <Box p={2}><Alert severity="error">No tienes acceso a Encuestas.</Alert></Box>
    if (cargando) return <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box>
    const d = enc.diseno
    const eventoElegido = eventos.find((e) => e.codigoEvento === enc.codigoEvento) || null

    return (
        <Box p={2}>
            <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" mb={1.5}>
                <Button size="small" startIcon={<ArrowBackIcon />} onClick={salir}>Encuestas</Button>
                <Typography variant="h5">{esNueva ? "Nueva encuesta" : "Editar encuesta"}</Typography>
                {sucio ? <Chip size="small" color="warning" label="Cambios sin guardar" /> : null}
                <Box flexGrow={1} />
                {!esNueva ? <Button size="small" variant="outlined" startIcon={<BarChartIcon />} onClick={() => navigate(`/admin/Encuestas/resultados/${enc.id}`)}>Estadísticas ({respuestas})</Button> : null}
                {!esNueva ? <Button size="small" variant="outlined" startIcon={<OpenInNewIcon />} disabled={sucio} onClick={() => window.open(`/encuesta/${enc.slug}?vista=1`, "_blank")}>Ver encuesta</Button> : null}
                <Button variant="contained" disableElevation onClick={guardar} disabled={guardando || !sucio && !esNueva}>{guardando ? "Guardando…" : "Guardar"}</Button>
            </Box>

            {mensaje ? <Alert severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}
            {!esNueva && respuestas > 0 ? <Alert severity="info" sx={{ mb: 2 }}>Esta encuesta ya tiene <b>{respuestas}</b> respuesta(s). Puedes cambiar textos, diseño y agregar preguntas; si quitas una pregunta se borran sus respuestas, y no se puede cambiar el tipo de una pregunta ya respondida.</Alert> : null}

            <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) 440px" }, alignItems: "start" }}>
                <Box minWidth={0}>
                    <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }} variant="scrollable" scrollButtons="auto">
                        <Tab label={`Preguntas (${preguntas.length})`} /><Tab label="Diseño" /><Tab label="Ajustes" />
                    </Tabs>

                    {pestana === 0 ? (
                        <>
                            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                                <TextField fullWidth size="small" label="Título de la encuesta" value={enc.titulo} onChange={(e) => set("titulo", e.target.value)} inputProps={{ maxLength: 200 }} required />
                                <TextField fullWidth size="small" multiline minRows={2} label="Descripción (opcional)" value={enc.descripcion} onChange={(e) => set("descripcion", e.target.value)} inputProps={{ maxLength: 3000 }} sx={{ mt: 1.5 }} />
                                <Autocomplete freeSolo size="small" sx={{ mt: 1.5 }} options={eventos} value={eventoElegido || enc.nombre_evento || null}
                                    getOptionLabel={(o) => (typeof o === "string" ? o : o.nombreConcierto || "")}
                                    isOptionEqualToValue={(o, v) => (typeof v === "string" ? false : o.codigoEvento === v.codigoEvento)}
                                    onChange={(_e, v) => { if (v && typeof v !== "string") setEnc((x) => ({ ...x, codigoEvento: v.codigoEvento, nombre_evento: v.nombreConcierto })); else if (!v) setEnc((x) => ({ ...x, codigoEvento: "", nombre_evento: "" })) }}
                                    onInputChange={(_e, texto, motivo) => { if (motivo === "input") setEnc((x) => ({ ...x, codigoEvento: "", nombre_evento: texto })) }}
                                    renderInput={(params) => <TextField {...params} label="Evento (opcional)" helperText="Elige uno de los eventos activos o escribe cualquier nombre." />} />
                            </Paper>
                            {preguntas.map((p, i) => (
                                <TarjetaPregunta key={p.clave} p={p} n={i} total={preguntas.length} onCambio={(x) => cambiarPregunta(i, x)} onMover={(dd) => mover(i, dd)} onDuplicar={() => duplicar(i)} onBorrar={() => borrar(i)} />
                            ))}
                            <Paper variant="outlined" sx={{ p: 2, textAlign: "center", borderStyle: "dashed" }}>
                                <Typography variant="body2" color="text.secondary" mb={1}>Agregar una pregunta</Typography>
                                <Box display="flex" gap={1} flexWrap="wrap" justifyContent="center">
                                    {TIPOS.map((t) => <Button key={t.valor} size="small" variant="outlined" disabled={preguntas.length >= 60} onClick={() => agregar(t.valor)}>{t.icono} {t.nombre}</Button>)}
                                </Box>
                            </Paper>
                        </>
                    ) : null}

                    {pestana === 1 ? (
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Typography variant="subtitle2" mb={1}>Temas listos</Typography>
                            <Box display="flex" gap={1} flexWrap="wrap" mb={2.5}>
                                {TEMAS.map((t) => (
                                    <Chip key={t.nombre} label={t.nombre} clickable onClick={() => setEnc((e) => ({ ...e, diseno: { ...e.diseno, ...t.cambios } }))}
                                        avatar={<Box sx={{ width: 22, height: 22, borderRadius: "50%", background: `linear-gradient(135deg, ${t.cambios.fondoColor} 50%, ${t.cambios.colorPrimario} 50%)`, border: "1px solid rgba(0,0,0,.15)" }} />} />
                                ))}
                            </Box>
                            <Typography variant="subtitle2" mb={1}>Colores</Typography>
                            <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }} mb={2.5}>
                                <Color titulo="Fondo" valor={d.fondoColor} onCambio={(v) => setDiseno("fondoColor", v)} />
                                <Color titulo="Botones y acentos" valor={d.colorPrimario} onCambio={(v) => setDiseno("colorPrimario", v)} />
                                <Color titulo="Tarjetas" valor={d.colorTarjeta} onCambio={(v) => setDiseno("colorTarjeta", v)} />
                                <Color titulo="Texto" valor={d.colorTexto} onCambio={(v) => setDiseno("colorTexto", v)} />
                            </Box>
                            <Typography variant="subtitle2" mb={1}>Tipo de letra</Typography>
                            <Box display="flex" gap={1} flexWrap="wrap" mb={2.5}>
                                {FUENTES.map((f) => { cargarFuente(f); return <Chip key={f} label={f} clickable color={d.fuente === f ? "primary" : "default"} variant={d.fuente === f ? "filled" : "outlined"} onClick={() => setDiseno("fuente", f)} sx={{ fontFamily: familia(f), fontSize: 15 }} /> })}
                            </Box>
                            <Typography variant="subtitle2" mb={1}>Imágenes</Typography>
                            <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }} mb={1}>
                                <SubirImagen titulo="Imagen de fondo" valor={d.fondoImagen} onCambio={(v) => setDiseno("fondoImagen", v)} ayuda="Cubre toda la página. Si no hay, se usa el color de fondo." />
                                <SubirImagen titulo="Banner de arriba" valor={d.encabezado} onCambio={(v) => setDiseno("encabezado", v)} ayuda="Imagen ancha sobre el título." ancho={1400} />
                                <SubirImagen titulo="Logo" valor={d.logo} onCambio={(v) => setDiseno("logo", v)} ayuda="Se muestra junto al título." ancho={600} />
                            </Box>
                            <Box display="grid" gap={3} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }} mt={2}>
                                <Box><Typography variant="body2" fontWeight={600}>Oscurecer el fondo: {d.oscurecer}%</Typography><Slider value={d.oscurecer} min={0} max={80} step={5} onChange={(_e, v) => setDiseno("oscurecer", v)} disabled={!d.fondoImagen} />{!d.fondoImagen ? <Typography variant="caption" color="text.secondary">Solo se usa con imagen de fondo.</Typography> : null}</Box>
                                <Box><Typography variant="body2" fontWeight={600}>Esquinas redondeadas: {d.redondeo}px</Typography><Slider value={d.redondeo} min={0} max={28} step={2} onChange={(_e, v) => setDiseno("redondeo", v)} /></Box>
                            </Box>
                            <Typography variant="subtitle2" mt={2} mb={0.5}>Cómo se responde</Typography>
                            <TextField select size="small" value={d.modo} onChange={(e) => setDiseno("modo", e.target.value)} sx={{ minWidth: 320 }}>
                                <MenuItem value="todas">Todas las preguntas en una sola página</MenuItem>
                                <MenuItem value="una">Una pregunta a la vez (con barra de avance)</MenuItem>
                            </TextField>
                        </Paper>
                    ) : null}

                    {pestana === 2 ? (
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Typography variant="subtitle2" mb={1}>Dirección y fechas</Typography>
                            <TextField fullWidth size="small" label="Dirección de la encuesta" value={enc.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="(se crea sola al guardar)"
                                helperText={enc.slug ? `Enlace: ${enlaceEncuesta(enc.slug)}` : "Si la dejas vacía se crea a partir del título."} inputProps={{ maxLength: 60 }} />
                            <Box display="flex" gap={1.5} flexWrap="wrap" mt={2}>
                                <TextField size="small" type="datetime-local" label="Abre el (opcional)" value={enc.abre_en || ""} onChange={(e) => set("abre_en", e.target.value)} InputLabelProps={{ shrink: true }} sx={{ flex: "1 1 220px" }} />
                                <TextField size="small" type="datetime-local" label="Cierra el (opcional)" value={enc.cierra_en || ""} onChange={(e) => set("cierra_en", e.target.value)} InputLabelProps={{ shrink: true }} sx={{ flex: "1 1 220px" }} />
                                <TextField size="small" type="number" label="Máximo de respuestas (opcional)" value={enc.max_respuestas} onChange={(e) => set("max_respuestas", e.target.value)} inputProps={{ min: 1 }} sx={{ flex: "1 1 220px" }} helperText="Se cierra sola al llegar a ese número." />
                            </Box>
                            <FormControlLabel sx={{ mt: 1 }} control={<Switch checked={enc.una_por_dispositivo} onChange={(e) => set("una_por_dispositivo", e.target.checked)} />} label="Solo una respuesta por persona (por navegador)" />
                            <Typography variant="subtitle2" mt={2} mb={1}>Textos</Typography>
                            <TextField fullWidth size="small" label="Texto del botón de enviar" value={enc.texto_boton} onChange={(e) => set("texto_boton", e.target.value)} inputProps={{ maxLength: 60 }} />
                            <TextField fullWidth size="small" multiline minRows={2} label="Mensaje al terminar" value={enc.mensaje_final} onChange={(e) => set("mensaje_final", e.target.value)} inputProps={{ maxLength: 1000 }} sx={{ mt: 1.5 }} />
                            <Alert severity="info" sx={{ mt: 2 }}>La encuesta nace <b>deshabilitada</b>. Cuando esté lista, actívala con el interruptor de la lista de encuestas.</Alert>
                        </Paper>
                    ) : null}
                </Box>

                <Box sx={{ position: { lg: "sticky" }, top: { lg: 80 } }}>
                    <Typography variant="overline" color="text.secondary">Vista previa en vivo</Typography>
                    <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "auto", maxHeight: { xs: "none", lg: "calc(100vh - 150px)" } }}>
                        <Vista encuesta={encuestaVista} preguntas={preguntasVista} preview incrustada />
                    </Box>
                </Box>
            </Box>
        </Box>
    )
}
