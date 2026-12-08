import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
    Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper,
    Switch, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import EditorTexto from "./EditorTexto";
import { PARTES_INICIALES, construirCorreo, correosDeTexto } from "./plantilla";
import { CorreosAudiencia, CorreosEnviar, CorreosPrueba, mensajeCorreos } from "utils/CorreosQuery";

const GUARDADO = "correosMasivosPrueba"
const leer = () => { try { return localStorage.getItem(GUARDADO) || "" } catch (_e) { return "" } }
const guardar = (v) => { try { localStorage.setItem(GUARDADO, v) } catch (_e) { /* sin almacenamiento */ } }

const Seccion = ({ n, titulo, children }) => (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} mb={1.5}>{n}. {titulo}</Typography>
        {children}
    </Paper>
)

// Texto de las celdas de un archivo (.txt, .csv, .xlsx, .xls): todas las celdas con arroba
async function correosDeArchivo(archivo) {
    if (/\.(xlsx|xls)$/i.test(archivo.name)) {
        const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array" })
        return libro.SheetNames.flatMap((n) => XLSX.utils.sheet_to_json(libro.Sheets[n], { header: 1, defval: "" }).flat()).map(String).flatMap(correosDeTexto)
    }
    return correosDeTexto(await archivo.text())
}

export default function Redactar({ inicio, onEnviado, notificar }) {
    const [partes, setPartes] = useState(PARTES_INICIALES)
    const [versionEditor, setVersionEditor] = useState(0)
    const [modo, setModo] = useState("diseno") // diseno | html
    const [htmlCrudo, setHtmlCrudo] = useState("")
    const [asunto, setAsunto] = useState("")
    const [tipo, setTipo] = useState("eventos") // eventos | lista
    const [todosEventos, setTodosEventos] = useState(false)
    const [eventos, setEventos] = useState([])
    const [quien, setQuien] = useState("compraron")
    const [texto, setTexto] = useState("")
    const [archivoNombre, setArchivoNombre] = useState("")
    const [cuenta, setCuenta] = useState(null)
    const [contando, setContando] = useState(false)
    const [prueba, setPrueba] = useState(leer())
    const [probando, setProbando] = useState(false)
    const [resPrueba, setResPrueba] = useState(null)
    const [pausa, setPausa] = useState(inicio?.pausa_defecto || 1500)
    const [confirmar, setConfirmar] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [probadoOk, setProbadoOk] = useState(false)
    const archivoRef = useRef(null)

    const html = useMemo(() => (modo === "html" ? htmlCrudo : construirCorreo(partes)), [modo, htmlCrudo, partes])
    const cambiar = (campo) => (e) => setPartes((p) => ({ ...p, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value }))

    const audiencia = tipo === "lista"
        ? { tipo: "lista", correos: correosDeTexto(texto) }
        : { tipo: "eventos", eventos: todosEventos ? "todos" : eventos.map((e) => e.codigoEvento), quien }
    const audienciaLista = tipo === "lista" ? audiencia.correos.length > 0 : (todosEventos || eventos.length > 0)
    // Si cambia a quien se envia, el conteo anterior ya no vale
    const clave = JSON.stringify(audiencia)
    useEffect(() => { setCuenta(null) }, [clave])

    const pasarAHtml = () => { setHtmlCrudo(construirCorreo(partes)); setModo("html") }
    const volverADiseno = () => {
        if (window.confirm("Al volver al modo diseño se pierden los cambios hechos en el HTML. ¿Volver?")) setModo("diseno")
    }

    const calcular = async () => {
        setContando(true)
        try {
            const r = await CorreosAudiencia(audiencia)
            setCuenta(r.success ? r : null)
            if (!r.success) notificar(r.message || "No se pudo calcular", "error")
        } catch (e) { notificar(mensajeCorreos(e, "No se pudo calcular"), "error") }
        setContando(false)
    }

    const subirArchivo = async (e) => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ""
        if (!f) return
        try {
            const lista = await correosDeArchivo(f)
            if (!lista.length) return notificar("No encontré correos en ese archivo.", "warning")
            setTexto((t) => [t.trim(), ...lista].filter(Boolean).join("\n"))
            setArchivoNombre(f.name)
            notificar(`${lista.length} correos leídos de ${f.name}`, "success")
        } catch (_e) { notificar("No se pudo leer el archivo.", "error") }
    }

    const probar = async () => {
        setProbando(true); setResPrueba(null)
        try {
            guardar(prueba)
            const r = await CorreosPrueba({ asunto, html, correos: correosDeTexto(prueba), nombre: "" })
            if (!r.success) notificar(r.message || "No se pudo enviar la prueba", "error")
            else { setResPrueba(r.resultados); setProbadoOk(r.resultados.some((x) => x.estado === "Enviado")) }
        } catch (e) { notificar(mensajeCorreos(e, "No se pudo enviar la prueba"), "error") }
        setProbando(false)
    }

    const enviar = async () => {
        setEnviando(true)
        try {
            const r = await CorreosEnviar({ asunto, html, audiencia, pausa_ms: pausa })
            if (!r.success) { notificar(r.message || "No se pudo iniciar el envío", "error"); setEnviando(false); setConfirmar(false); return }
            notificar(`Envío iniciado: ${r.total} correos`, "success")
            setConfirmar(false)
            onEnviado(r.id)
        } catch (e) { notificar(mensajeCorreos(e, "No se pudo iniciar el envío"), "error") }
        setEnviando(false)
    }

    const total = cuenta ? cuenta.total : null
    const segundos = total ? Math.ceil((total * pausa) / 1000) : 0
    const duracion = segundos >= 3600 ? `${(segundos / 3600).toFixed(1)} h` : `${Math.max(1, Math.ceil(segundos / 60))} min`
    const faltaAlgo = !asunto.trim() ? "Escribe el asunto" : !audienciaLista ? "Elige a quién enviar" : null

    return (
        <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) minmax(0,420px)" }, alignItems: "start" }}>
            <Box>
                <Seccion n={1} titulo="¿A quién se lo envías?">
                    <ToggleButtonGroup exclusive size="small" value={tipo} onChange={(_e, v) => v && setTipo(v)} sx={{ mb: 2 }}>
                        <ToggleButton value="eventos">Clientes de eventos</ToggleButton>
                        <ToggleButton value="lista">Lista de correos (escrita o archivo)</ToggleButton>
                    </ToggleButtonGroup>

                    {tipo === "eventos" ? (
                        <>
                            <FormControlLabel control={<Checkbox checked={todosEventos} onChange={(e) => setTodosEventos(e.target.checked)} />} label="Todos los eventos" />
                            {!todosEventos ? (
                                <Autocomplete multiple size="small" options={inicio?.eventos || []} value={eventos} onChange={(_e, v) => setEventos(v)} disableCloseOnSelect
                                    getOptionLabel={(o) => `${o.nombre} · ${String(o.fecha || "").slice(0, 10)}`} isOptionEqualToValue={(a, b) => a.codigoEvento === b.codigoEvento}
                                    renderOption={(props, o) => <li {...props} key={o.codigoEvento}>{o.nombre} · {String(o.fecha || "").slice(0, 10)} <Chip size="small" sx={{ ml: 1 }} label={o.estado} /></li>}
                                    renderInput={(p) => <TextField {...p} label="Eventos" placeholder="Busca y elige uno o varios" />} />
                            ) : null}
                            <Typography variant="body2" color="text.secondary" mt={2} mb={0.5}>De esos eventos, enviar a:</Typography>
                            <ToggleButtonGroup exclusive size="small" value={quien} onChange={(_e, v) => v && setQuien(v)} sx={{ flexWrap: "wrap" }}>
                                <ToggleButton value="compraron">Los que SÍ compraron</ToggleButton>
                                <ToggleButton value="no_compraron">Los que NO compraron</ToggleButton>
                                <ToggleButton value="todos">Todos los registrados</ToggleButton>
                            </ToggleButtonGroup>
                            <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                                «Compraron» = tienen una compra pagada en esos eventos. «No compraron» = clientes registrados ({inicio?.registrados ?? "—"} con correo) que no compraron en ellos. Cada persona recibe un solo correo.
                            </Typography>
                        </>
                    ) : (
                        <>
                            <TextField multiline minRows={4} maxRows={10} fullWidth size="small" label="Correos (uno por línea, o separados por coma)" value={texto} onChange={(e) => setTexto(e.target.value)} />
                            <Box display="flex" gap={1.5} alignItems="center" mt={1} flexWrap="wrap">
                                <Button variant="outlined" size="small" onClick={() => archivoRef.current && archivoRef.current.click()}>Subir archivo (.txt, .csv, .xlsx)</Button>
                                <input ref={archivoRef} type="file" accept=".txt,.csv,.xlsx,.xls" hidden onChange={subirArchivo} />
                                {archivoNombre ? <Typography variant="caption" color="text.secondary">Último archivo: {archivoNombre}</Typography> : null}
                                {texto ? <Button size="small" color="inherit" onClick={() => { setTexto(""); setArchivoNombre("") }}>Vaciar</Button> : null}
                            </Box>
                            <Typography variant="caption" color="text.secondary" display="block" mt={1}>Se toma cualquier celda o línea que tenga un correo. Los repetidos y los no válidos se quitan solos.</Typography>
                        </>
                    )}

                    <Box display="flex" alignItems="center" gap={1.5} mt={2} flexWrap="wrap">
                        <Button variant="outlined" onClick={calcular} disabled={!audienciaLista || contando}>{contando ? "Calculando…" : "Ver cuántos correos son"}</Button>
                        {cuenta ? (
                            <Typography variant="body2"><b>{cuenta.total}</b> correos
                                {cuenta.repetidos ? ` · ${cuenta.repetidos} repetidos quitados` : ""}{cuenta.invalidos ? ` · ${cuenta.invalidos} no válidos quitados` : ""}</Typography>
                        ) : null}
                    </Box>
                    {cuenta && cuenta.ejemplo.length ? (
                        <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>Ejemplo: {cuenta.ejemplo.map((x) => x.correo).join(", ")}…</Typography>
                    ) : null}
                    {cuenta && cuenta.demasiados ? <Alert severity="error" sx={{ mt: 1 }}>Son demasiados correos para un solo envío (máximo 50 000). Divídelo en varios.</Alert> : null}
                </Seccion>

                <Seccion n={2} titulo="El correo">
                    <TextField fullWidth size="small" label="Asunto (puedes usar emojis y {{nombre}})" value={asunto} onChange={(e) => setAsunto(e.target.value)} inputProps={{ maxLength: 200 }} sx={{ mb: 2 }} />
                    {modo === "diseno" ? (
                        <>
                            <Box display="grid" gap={1.5} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                                <TextField size="small" label="Imagen de arriba (link de la imagen)" placeholder="https://…/imagen.png" value={partes.imagen} onChange={cambiar("imagen")} />
                                <TextField size="small" label="Al tocar la imagen abre (opcional)" placeholder="https://www.mushucticket.com/#CODIGO" value={partes.imagenLink} onChange={cambiar("imagenLink")} />
                                <TextField size="small" label="Título grande (opcional)" value={partes.titulo} onChange={cambiar("titulo")} />
                                <Box display="flex" alignItems="center" gap={1}><Typography variant="body2">Color del título</Typography><input type="color" value={partes.colorTitulo} onChange={cambiar("colorTitulo")} /></Box>
                            </Box>
                            <Typography variant="body2" mt={2} mb={0.5}>Mensaje</Typography>
                            <EditorTexto valor={partes.cuerpo} version={versionEditor} onCambio={(v) => setPartes((p) => ({ ...p, cuerpo: v }))} />

                            <FormControlLabel sx={{ mt: 1.5 }} control={<Switch checked={partes.botonActivo} onChange={cambiar("botonActivo")} />} label="Poner un botón con link" />
                            {partes.botonActivo ? (
                                <Box display="grid" gap={1.5} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                                    <TextField size="small" label="Texto del botón" value={partes.botonTexto} onChange={cambiar("botonTexto")} />
                                    <TextField size="small" label="Link del botón" placeholder="https://www.mushucticket.com/#CODIGO" value={partes.botonLink} onChange={cambiar("botonLink")} error={!!partes.botonLink && !/^(https?:\/\/|mailto:)/i.test(partes.botonLink)} helperText={partes.botonLink && !/^(https?:\/\/|mailto:)/i.test(partes.botonLink) ? "Debe empezar con https://" : ""} />
                                    <Box display="flex" alignItems="center" gap={1}><Typography variant="body2">Color del botón</Typography><input type="color" value={partes.botonColor} onChange={cambiar("botonColor")} /></Box>
                                    <Box display="flex" alignItems="center" gap={1}><Typography variant="body2">Color del texto del botón</Typography><input type="color" value={partes.botonTextoColor} onChange={cambiar("botonTextoColor")} /></Box>
                                </Box>
                            ) : null}
                            <Box display="grid" gap={1.5} mt={2} sx={{ gridTemplateColumns: { xs: "1fr", md: "1fr auto" } }}>
                                <TextField size="small" label="Texto pequeño del final (opcional)" value={partes.pie} onChange={cambiar("pie")} />
                                <Box display="flex" alignItems="center" gap={1}><Typography variant="body2">Fondo</Typography><input type="color" value={partes.fondo} onChange={cambiar("fondo")} /></Box>
                            </Box>
                            <Button size="small" sx={{ mt: 1.5 }} onClick={pasarAHtml}>Editar el HTML a mano (avanzado)</Button>
                        </>
                    ) : (
                        <>
                            <Alert severity="info" sx={{ mb: 1 }}>Modo HTML: escribes el correo completo. Puedes usar {"{{nombre}}"} para el nombre de cada persona.</Alert>
                            <TextField multiline minRows={12} maxRows={30} fullWidth value={htmlCrudo} onChange={(e) => setHtmlCrudo(e.target.value)} inputProps={{ style: { fontFamily: "monospace", fontSize: 13 } }} />
                            <Button size="small" sx={{ mt: 1 }} onClick={volverADiseno}>Volver al modo diseño</Button>
                        </>
                    )}
                </Seccion>

                <Seccion n={3} titulo="Prueba y envío">
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="flex-start">
                        <TextField size="small" label="Tu correo para la prueba" value={prueba} onChange={(e) => setPrueba(e.target.value)} sx={{ minWidth: 280, flex: 1 }} helperText="Puedes poner hasta 5, separados por coma." />
                        <Button variant="outlined" onClick={probar} disabled={probando || !asunto.trim() || !correosDeTexto(prueba).length}>{probando ? "Enviando…" : "Enviarme una prueba"}</Button>
                    </Box>
                    {resPrueba ? resPrueba.map((r) => (
                        <Alert key={r.correo} severity={r.estado === "Enviado" ? "success" : "error"} sx={{ mt: 1 }}>
                            {r.estado === "Enviado" ? `Prueba enviada a ${r.correo}. Revisa tu bandeja (y spam).` : `${r.correo}: ${r.estado}${r.detalle ? ` — ${r.detalle}` : ""}`}
                        </Alert>
                    )) : null}

                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center" mt={2.5}>
                        <TextField select size="small" label="Velocidad" value={pausa} onChange={(e) => setPausa(Number(e.target.value))} sx={{ minWidth: 220 }}>
                            <MenuItem value={800}>Rápido (0,8 s entre correos)</MenuItem>
                            <MenuItem value={1500}>Normal (1,5 s)</MenuItem>
                            <MenuItem value={2000}>Medio (2 s entre correos)</MenuItem>
                            <MenuItem value={3000}>Lento (3 s)</MenuItem>
                            <MenuItem value={6000}>Muy lento (6 s)</MenuItem>
                        </TextField>
                        {total ? <Typography variant="body2" color="text.secondary">Tardará unos {duracion} para {total} correos.</Typography> : null}
                    </Box>
                    <Box mt={2} display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
                        <Button variant="contained" color="primary" disabled={!!faltaAlgo || !inicio?.servicio} onClick={async () => { if (!cuenta) await calcular(); setConfirmar(true) }}>Enviar a todos</Button>
                        {faltaAlgo ? <Typography variant="caption" color="text.secondary">{faltaAlgo}</Typography> : null}
                        {!probadoOk && !faltaAlgo ? <Typography variant="caption" color="warning.main">Recomendado: envíate una prueba antes.</Typography> : null}
                    </Box>
                    {!inicio?.servicio ? <Alert severity="warning" sx={{ mt: 1.5 }}>El servidor aún no tiene configurado el servicio de correo (variables CORREO_API_URL y CORREO_API_TOKEN). Sin eso no se puede enviar.</Alert> : null}
                </Seccion>
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, position: { lg: "sticky" }, top: { lg: 12 } }}>
                <Typography variant="subtitle2" mb={0.5}>Así se verá</Typography>
                <Typography variant="caption" color="text.secondary" display="block" mb={1} noWrap>Asunto: {asunto || "(sin asunto)"}</Typography>
                <iframe title="Vista previa del correo" sandbox="" srcDoc={html.replace(/\{\{\s*nombre\s*\}\}/gi, "Carlos").replace(/\{\{\s*correo\s*\}\}/gi, "carlos@correo.com")}
                    style={{ width: "100%", height: 560, border: "1px solid #ddd", borderRadius: 6, background: "#fff" }} />
            </Paper>

            <Dialog open={confirmar} onClose={() => !enviando && setConfirmar(false)}>
                <DialogTitle>¿Enviar el correo?</DialogTitle>
                <DialogContent>
                    {!cuenta ? <CircularProgress size={22} /> : (
                        <>
                            <Typography>Se enviará <b>{cuenta.total}</b> correos, uno por persona.</Typography>
                            <Typography variant="body2" color="text.secondary" mt={1}>Asunto: {asunto}</Typography>
                            <Typography variant="body2" color="text.secondary">Tardará unos {duracion}. Puedes seguirlo, pausarlo o cancelarlo en «Enviados».</Typography>
                            {!probadoOk ? <Alert severity="warning" sx={{ mt: 1.5 }}>No te has enviado una prueba en esta sesión.</Alert> : null}
                            <Alert severity="info" sx={{ mt: 1.5 }}>Los correos enviados no se pueden recoger.</Alert>
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmar(false)} disabled={enviando}>Revisar</Button>
                    <Button variant="contained" onClick={enviar} disabled={enviando || !cuenta || !cuenta.total || cuenta.demasiados}>{enviando ? "Iniciando…" : "Sí, enviar"}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    )
}
