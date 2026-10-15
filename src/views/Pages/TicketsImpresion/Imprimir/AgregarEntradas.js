import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, TextField, Typography } from "@mui/material";
import AddCircleIcon from "@mui/icons-material/AddCircle";
import { AgregarEntradas as AgregarEntradasApi, AsientosImpresion, mensajeErrorApi } from "utils/ImpresionBoletosQuery";

// Agregar entradas a una localidad cuando faltan: no numerada -> N entradas mas (siguen la
// numeracion); numerada -> sillas nuevas en una fila existente o en una fila nueva. Quedan
// Disponibles como cualquier otra (tambien aparecen en la venta en linea) y listas para imprimir.

const comparar = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "es", { numeric: true })
const NUEVA = "__nueva__"

export default function AgregarEntradas({ codigoEvento, localidades, notificar, onAgregadas }) {
    const [idLocalidad, setIdLocalidad] = useState("")
    const [asientos, setAsientos] = useState([])
    const [cargando, setCargando] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [form, setForm] = useState({ cantidad: "10", fila: "", filaNueva: "", desde: "", hasta: "" })
    const [resultado, setResultado] = useState(null)

    useEffect(() => {
        if (!idLocalidad && localidades.length) setIdLocalidad(String(localidades[0].id_localidades))
    }, [localidades])

    const localidad = localidades.find((l) => String(l.id_localidades) === String(idLocalidad))
    const numerada = localidad && localidad.tipo === "fila"

    useEffect(() => {
        if (!idLocalidad || !numerada) { setAsientos([]); return }
        let vigente = true
        setCargando(true)
        AsientosImpresion(codigoEvento, idLocalidad)
            .then((r) => vigente && setAsientos(Array.isArray(r?.data) ? r.data : []))
            .catch(() => vigente && setAsientos([]))
            .finally(() => vigente && setCargando(false))
        return () => { vigente = false }
    }, [codigoEvento, idLocalidad, numerada])

    // Por fila: cuantas sillas tiene y cual es la ultima, para proponer el rango siguiente
    const filas = useMemo(() => {
        const m = new Map()
        for (const a of asientos) {
            if (!a.fila) continue
            const f = m.get(a.fila) || { fila: a.fila, sillas: 0, ultima: 0 }
            f.sillas += 1
            f.ultima = Math.max(f.ultima, Number(a.numero) || 0)
            m.set(a.fila, f)
        }
        return [...m.values()].sort((a, b) => comparar(a.fila, b.fila))
    }, [asientos])

    const elegirFila = (fila) => {
        const f = filas.find((x) => x.fila === fila)
        setForm({ ...form, fila, desde: f ? String(f.ultima + 1) : "1", hasta: f ? String(f.ultima + 5) : "10" })
    }

    const filaFinal = form.fila === NUEVA ? form.filaNueva.trim() : form.fila
    const desde = parseInt(form.desde, 10)
    const hasta = parseInt(form.hasta, 10)
    const cantidad = parseInt(form.cantidad, 10)
    const valido = localidad && (numerada ? filaFinal && desde >= 1 && hasta >= desde : cantidad >= 1)
    const siguienteNumero = localidad ? localidad.total + 1 : 1

    const agregar = async () => {
        if (!valido) return
        const texto = numerada
            ? `¿Agregar las sillas ${desde} a ${hasta} en la fila ${filaFinal} de ${localidad.localidad}?`
            : `¿Agregar ${cantidad} entradas a ${localidad.localidad}?`
        if (!window.confirm(`${texto}\n\nQuedan disponibles también para la venta en línea.`)) return
        setGuardando(true)
        try {
            const r = await AgregarEntradasApi(codigoEvento, Number(idLocalidad), numerada ? { fila: filaFinal, desde, hasta } : { cantidad })
            if (!r?.success) { notificar(r?.message || "No se pudieron agregar", "error"); return }
            setResultado({ ...r, id_localidades: idLocalidad, localidad: localidad.localidad })
            notificar(`${r.agregadas} entrada(s) agregada(s)`, "success")
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudieron agregar las entradas"), "error")
        } finally {
            setGuardando(false)
        }
    }

    return (
        <Box maxWidth={640}>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Si te faltan entradas, agrégalas aquí. Las nuevas quedan libres como cualquier otra: puedes imprimirlas enseguida
                y también aparecen en la venta en línea.
            </Typography>
            <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
                <TextField size="small" select label="Localidad" value={idLocalidad} onChange={(e) => { setIdLocalidad(e.target.value); setResultado(null) }}>
                    {localidades.map((l) => (
                        <MenuItem key={l.id_localidades} value={String(l.id_localidades)}>
                            {l.localidad}{{ correlativo: " · no numerada", mesa: " · con mesas", fila: " · filas" }[l.tipo] || ""} · {l.total} entradas
                        </MenuItem>
                    ))}
                </TextField>

                {localidad && !localidad.tipo ? (
                    <Alert severity="warning">No se reconoce el tipo de esta localidad (no numerada, filas o mesas); revisa su configuración en Espacios.</Alert>
                ) : null}

                {localidad?.tipo === "mesa" ? (
                    <Alert severity="info">En localidades con mesas todavía no se pueden agregar entradas desde aquí.</Alert>
                ) : null}

                {localidad && localidad.tipo === "correlativo" ? (
                    <>
                        <TextField size="small" type="number" label="¿Cuántas entradas agregar?" value={form.cantidad} inputProps={{ min: 1, max: 2000 }}
                            onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
                        {cantidad >= 1 ? (
                            <Typography variant="body2">
                                Quedarán numeradas del <b>{siguienteNumero}</b> al <b>{siguienteNumero + cantidad - 1}</b> (total {localidad.total + cantidad}).
                            </Typography>
                        ) : null}
                    </>
                ) : null}

                {localidad && localidad.tipo === "fila" ? (
                    cargando ? <CircularProgress size={24} /> : (
                        <>
                            <TextField size="small" select label="Fila" value={form.fila} onChange={(e) => elegirFila(e.target.value)}>
                                {filas.map((f) => <MenuItem key={f.fila} value={f.fila}>Fila {f.fila} · {f.sillas} sillas (última {f.ultima})</MenuItem>)}
                                <MenuItem value={NUEVA}>+ Fila nueva</MenuItem>
                            </TextField>
                            {form.fila === NUEVA ? (
                                <TextField size="small" label="Nombre de la fila nueva" value={form.filaNueva} onChange={(e) => setForm({ ...form, filaNueva: e.target.value.toUpperCase() })} />
                            ) : null}
                            <Box display="flex" gap={2}>
                                <TextField size="small" type="number" label="Silla desde" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} />
                                <TextField size="small" type="number" label="hasta" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} />
                            </Box>
                            {valido ? (
                                <Typography variant="body2">
                                    Se agregan las sillas <b>{desde}</b> a <b>{hasta}</b> en la fila <b>{filaFinal}</b> ({hasta - desde + 1}). Las que ya existan se saltan.
                                </Typography>
                            ) : null}
                        </>
                    )
                ) : null}

                <Box>
                    <Button variant="contained" startIcon={guardando ? <CircularProgress size={16} color="inherit" /> : <AddCircleIcon />} disabled={!valido || guardando || !localidad?.tipo || localidad?.tipo === "mesa"} onClick={agregar}>
                        Agregar entradas
                    </Button>
                </Box>
            </Paper>

            {resultado ? (
                <Alert severity="success" sx={{ mt: 2 }} action={
                    <Button color="inherit" size="small" onClick={() => onAgregadas({ id_localidades: resultado.id_localidades, ids: resultado.ids })}>Imprimirlas</Button>
                }>
                    {resultado.agregadas} entrada(s) nuevas en {resultado.localidad}
                    {resultado.fila ? ` · fila ${resultado.fila}: sillas ${resultado.sillas.join(", ")}` : ` · del ${resultado.desde} al ${resultado.hasta}`}
                    {resultado.omitidas ? ` (${resultado.omitidas} ya existían)` : ""}
                </Alert>
            ) : null}
        </Box>
    )
}
