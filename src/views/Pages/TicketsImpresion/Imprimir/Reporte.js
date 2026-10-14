import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
    IconButton, MenuItem, Paper, Radio, RadioGroup, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    TextField, Tooltip, Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import RefreshIcon from "@mui/icons-material/Refresh";
import { ActualizarImpresiones, AnularImpresiones, ReporteImpresiones, mensajeErrorApi } from "utils/ImpresionBoletosQuery";
import { precioTexto } from "../diseno";

// Impresiones del evento: ver, buscar, reimprimir, pasar a reservada / poner nombre, marcar
// fallidas, anular (elimina la impresion) y exportar a Excel.

const ESTADO_CHIP = {
    Impreso: { color: "success" },
    Fallida: { color: "warning" },
    Anulada: { color: "default" },
}

const formatearFecha = (valor) => {
    const f = valor ? new Date(valor) : null
    return f && !isNaN(f.getTime())
        ? f.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
        : ""
}
const asiento = (p) => [p.fila ? `Fila ${p.fila}` : null, p.mesa ? `Mesa ${p.mesa}` : null, p.silla ? `Silla ${p.silla}` : null, !p.silla && p.numero ? `N° ${p.numero}` : null].filter(Boolean).join(" · ")
const vigente = (p) => p.estado === "Impreso" || p.estado === "Fallida"
const TIPO_CHIP = {
    reservada: { fondo: "#e1bee7", texto: "Reservada" },
    cortesia: { fondo: "#fff9c4", texto: "Cortesía" },
}
const precioCelda = (p) => (p.precio_total === null || p.precio_total === undefined ? "—" : precioTexto(p.precio_total))

function DialogoEditar({ abierto, impresiones, onCerrar, onGuardar }) {
    const una = impresiones.length === 1 ? impresiones[0] : null
    const [datos, setDatos] = useState({})
    useEffect(() => {
        if (abierto) {
            setDatos({
                tipo: una ? una.tipo : "reservada",
                texto_reservada: (una && una.texto_reservada) || "RESERVADO",
                nombre: (una && una.nombre) || "", cedula: (una && una.cedula) || "",
                telefono: (una && una.telefono) || "", nota: (una && una.nota) || "",
            })
        }
    }, [abierto])
    const campo = (clave, label, extra = {}) => (
        <TextField size="small" label={label} value={datos[clave] || ""} onChange={(e) => setDatos({ ...datos, [clave]: e.target.value })} {...extra} />
    )
    return (
        <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="xs">
            <DialogTitle>{una ? `Editar ${una.localidad} ${asiento(una)}` : `Editar ${impresiones.length} impresiones`}</DialogTitle>
            <DialogContent>
                <Box display="flex" flexDirection="column" gap={1.5} pt={1}>
                    <RadioGroup row value={datos.tipo || "normal"} onChange={(e) => setDatos({
                        ...datos, tipo: e.target.value,
                        texto_reservada: e.target.value === "cortesia" ? "CORTESÍA" : e.target.value === "reservada" ? "RESERVADO" : datos.texto_reservada,
                    })}>
                        <FormControlLabel value="normal" control={<Radio size="small" />} label="Normal" />
                        <FormControlLabel value="reservada" control={<Radio size="small" />} label="Reservada" />
                        <FormControlLabel value="cortesia" control={<Radio size="small" />} label="Cortesía" />
                    </RadioGroup>
                    {campo("texto_reservada", datos.tipo === "cortesia" ? "Texto en {cortesia}" : "Texto en {reservada}", { disabled: datos.tipo === "normal" })}
                    {datos.tipo === "cortesia" ? <Alert severity="warning">Pasar a cortesía deja el precio registrado en $ 0.</Alert> : null}
                    {campo("nombre", "Nombre")}
                    {campo("cedula", "Cédula")}
                    {campo("telefono", "Teléfono")}
                    {campo("nota", "Nota", { multiline: true, minRows: 2 })}
                    <Alert severity="info">Esto cambia el registro. Si el texto o el nombre salen en el boleto, reimprímelo para que el papel coincida.</Alert>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="contained" onClick={() => onGuardar(datos)}>Guardar</Button>
            </DialogActions>
        </Dialog>
    )
}

function DialogoAnular({ abierto, impresiones, onCerrar, onAnular }) {
    const [motivo, setMotivo] = useState("")
    useEffect(() => { if (abierto) setMotivo("") }, [abierto])
    const copias = impresiones.filter((p) => !p.toma_asiento).length
    return (
        <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="sm">
            <DialogTitle>Anular {impresiones.length} impresión(es)</DialogTitle>
            <DialogContent>
                <Typography variant="body2" mb={1.5}>
                    Los asientos que se apartaron al imprimir vuelven a estar libres y su QR cambia: los papeles anulados
                    dejan de servir en la puerta. Destruye los boletos físicos anulados.
                </Typography>
                {copias ? (
                    <Alert severity="warning" sx={{ mb: 1.5 }}>
                        {copias} de estos eran copias de boletos vendidos: se quitan del registro, pero su QR sigue siendo el del comprador y sigue valiendo.
                    </Alert>
                ) : null}
                <TextField fullWidth size="small" label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: salió manchado, cliente canceló..." />
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="contained" color="error" onClick={() => onAnular(motivo)}>Anular</Button>
            </DialogActions>
        </Dialog>
    )
}

export default function Reporte({ codigoEvento, localidades, recarga, onReimprimir, onCambio, notificar }) {
    const [filtros, setFiltros] = useState({ estado: "", tipo: "", id_localidades: "", buscar: "" })
    const [datos, setDatos] = useState({ data: [], resumen: [] })
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState(null)
    const [seleccion, setSeleccion] = useState(() => new Set())
    const [dialogo, setDialogo] = useState(null) // { tipo: "editar" | "anular", impresiones }
    const [recargaLocal, setRecargaLocal] = useState(0)

    useEffect(() => {
        let vigenteCarga = true
        setCargando(true)
        const t = setTimeout(() => {
            ReporteImpresiones(codigoEvento, filtros)
                .then((r) => {
                    if (!vigenteCarga) return
                    setDatos({ data: r?.data || [], resumen: r?.resumen || [] })
                    setError(r?.success ? null : r?.message)
                    setSeleccion(new Set())
                })
                .catch((err) => vigenteCarga && setError(mensajeErrorApi(err, "No se pudo cargar el reporte")))
                .finally(() => vigenteCarga && setCargando(false))
        }, 300)
        return () => { vigenteCarga = false; clearTimeout(t) }
    }, [codigoEvento, filtros, recarga, recargaLocal])

    const totales = useMemo(() => {
        const t = { Impreso: 0, Fallida: 0, Anulada: 0, reservadas: 0, cortesias: 0, hojas: 0, valor: 0 }
        for (const r of datos.resumen) {
            t[r.estado] = (t[r.estado] || 0) + Number(r.boletos)
            if (r.tipo === "reservada" && r.estado !== "Anulada") t.reservadas += Number(r.boletos)
            if (r.tipo === "cortesia" && r.estado !== "Anulada") t.cortesias += Number(r.boletos)
            if (r.estado !== "Anulada") t.valor += Number(r.valor || 0)
            t.hojas += Number(r.hojas || 0)
        }
        return t
    }, [datos.resumen])

    const filas = datos.data
    const elegidas = filas.filter((p) => seleccion.has(p.id))
    const elegidasVigentes = elegidas.filter(vigente)
    const recargar = () => { setRecargaLocal((n) => n + 1); onCambio() }

    const actualizar = async (impresiones, cambios, mensaje) => {
        try {
            const r = await ActualizarImpresiones(codigoEvento, impresiones.map((p) => p.id), cambios)
            notificar(r?.success ? mensaje(r.actualizadas) : r?.message || "No se pudo actualizar", r?.success ? "success" : "error")
            recargar()
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo actualizar"), "error")
        }
    }

    const anular = async (impresiones, motivo) => {
        try {
            const r = await AnularImpresiones(codigoEvento, impresiones.map((p) => p.id), motivo)
            const ok = (r?.resultados || []).filter((x) => x.ok)
            const avisos = (r?.resultados || []).filter((x) => x.aviso || !x.ok).map((x) => x.aviso || x.message)
            notificar(`${ok.length} anulada(s)${avisos.length ? `. ${[...new Set(avisos)].join(" ")}` : ""}`, ok.length ? "success" : "error")
            setDialogo(null)
            recargar()
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo anular"), "error")
        }
    }

    const exportar = () => {
        const hoja = XLSX.utils.json_to_sheet(filas.map((p) => ({
            Localidad: p.localidad, Fila: p.fila || "", Mesa: p.mesa || "", Silla: p.silla || "", "N°": p.numero || "",
            QR: p.codigo, Tipo: p.tipo, "Texto reservada / cortesía": p.texto_reservada || "", Nombre: p.nombre || "", "Cédula": p.cedula || "",
            "Precio impreso": p.precio_total ?? "", "Precio base": p.precio_detalle?.base ?? "", "Comisión boleto": p.precio_detalle?.comision ?? "",
            IVA: p.precio_detalle?.iva ?? "", "Comisión método": p.precio_detalle?.comision_bancaria ?? "", "Método de pago": p.precio_detalle?.metodo || "",
            Descuento: p.precio_detalle?.descuento ?? "", "Descuento %": p.precio_detalle?.descuento_pct ?? "",
            "Teléfono": p.telefono || "", Nota: p.nota || "", Estado: p.estado, "Veces impreso": p.veces_impreso,
            "Impreso por": p.operador || "", "Primera impresión": formatearFecha(p.fecha_impresion), "Última impresión": formatearFecha(p.fecha_ultima_impresion),
            "Anulado por": p.operador_anula || "", "Fecha anulación": formatearFecha(p.fecha_anulacion), "Motivo anulación": p.motivo_anulacion || "",
        })))
        const libro = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(libro, hoja, "Impresiones")
        XLSX.writeFile(libro, `impresiones_${codigoEvento}_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    const todasMarcadas = filas.length > 0 && filas.every((p) => seleccion.has(p.id))

    return (
        <Box>
            <Box display="flex" gap={1} flexWrap="wrap" mb={2}>
                <Chip color="success" label={`Impresos: ${totales.Impreso}`} />
                <Chip sx={{ background: "#e1bee7" }} label={`Reservados: ${totales.reservadas}`} />
                <Chip sx={{ background: "#fff9c4" }} label={`Cortesías: ${totales.cortesias}`} />
                <Chip color="warning" label={`Fallidos: ${totales.Fallida}`} />
                <Chip label={`Anulados: ${totales.Anulada}`} />
                <Chip variant="outlined" label={`Hojas impresas (con reimpresiones): ${totales.hojas}`} />
                <Chip color="primary" variant="outlined" label={`Valor impreso vigente: ${precioTexto(totales.valor)}`} />
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, mb: 2, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <TextField size="small" label="Buscar nombre, cédula, silla o QR" value={filtros.buscar} onChange={(e) => setFiltros({ ...filtros, buscar: e.target.value })} sx={{ minWidth: 240 }} />
                <TextField size="small" select label="Localidad" value={filtros.id_localidades} onChange={(e) => setFiltros({ ...filtros, id_localidades: e.target.value })} sx={{ minWidth: 180 }}>
                    <MenuItem value="">Todas</MenuItem>
                    {localidades.map((l) => <MenuItem key={l.id_localidades} value={String(l.id_localidades)}>{l.localidad}</MenuItem>)}
                </TextField>
                <TextField size="small" select label="Estado" value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })} sx={{ width: 140 }}>
                    <MenuItem value="">Todos</MenuItem>
                    <MenuItem value="Impreso">Impreso</MenuItem>
                    <MenuItem value="Fallida">Fallida</MenuItem>
                    <MenuItem value="Anulada">Anulada</MenuItem>
                </TextField>
                <TextField size="small" select label="Tipo" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })} sx={{ width: 140 }}>
                    <MenuItem value="">Todos</MenuItem>
                    <MenuItem value="normal">Normal</MenuItem>
                    <MenuItem value="reservada">Reservada</MenuItem>
                    <MenuItem value="cortesia">Cortesía</MenuItem>
                </TextField>
                <Box flex={1} />
                <Button size="small" startIcon={<RefreshIcon />} onClick={() => setRecargaLocal((n) => n + 1)}>Actualizar</Button>
                <Button size="small" variant="outlined" startIcon={<FileDownloadIcon />} onClick={exportar} disabled={!filas.length}>Excel</Button>
            </Paper>

            {elegidas.length ? (
                <Paper variant="outlined" sx={{ p: 1, mb: 2, display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", background: "#e3f2fd" }}>
                    <Typography variant="body2" mx={1}><b>{elegidas.length}</b> elegida(s)</Typography>
                    <Button size="small" startIcon={<PrintIcon />} disabled={!elegidasVigentes.length}
                        onClick={() => onReimprimir(elegidasVigentes.map((p) => p.id_localidades_items))}>Reimprimir</Button>
                    <Button size="small" startIcon={<EditIcon />} disabled={!elegidasVigentes.length}
                        onClick={() => setDialogo({ tipo: "editar", impresiones: elegidasVigentes })}>Reservar / poner nombre</Button>
                    <Button size="small" startIcon={<ReportProblemIcon />} disabled={!elegidasVigentes.length}
                        onClick={() => actualizar(elegidasVigentes, { estado: "Fallida" }, (n) => `${n} marcada(s) como fallidas`)}>Marcar fallidas</Button>
                    <Button size="small" color="error" startIcon={<DeleteIcon />} disabled={!elegidasVigentes.length}
                        onClick={() => setDialogo({ tipo: "anular", impresiones: elegidasVigentes })}>Anular</Button>
                </Paper>
            ) : null}

            {error ? <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert> : null}
            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell padding="checkbox">
                                <Checkbox size="small" checked={todasMarcadas} indeterminate={!todasMarcadas && seleccion.size > 0}
                                    onChange={(e) => setSeleccion(e.target.checked ? new Set(filas.map((p) => p.id)) : new Set())} />
                            </TableCell>
                            <TableCell>Localidad / asiento</TableCell>
                            <TableCell>Tipo</TableCell>
                            <TableCell align="right">Precio</TableCell>
                            <TableCell>Titular</TableCell>
                            <TableCell>Estado</TableCell>
                            <TableCell align="center">Veces</TableCell>
                            <TableCell>Impreso</TableCell>
                            <TableCell align="right" />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {cargando ? (
                            <TableRow><TableCell colSpan={9} align="center"><CircularProgress size={24} /></TableCell></TableRow>
                        ) : !filas.length ? (
                            <TableRow><TableCell colSpan={9} align="center">Todavía no hay impresiones con esos filtros</TableCell></TableRow>
                        ) : filas.map((p) => (
                            <TableRow key={p.id} hover selected={seleccion.has(p.id)}>
                                <TableCell padding="checkbox">
                                    <Checkbox size="small" checked={seleccion.has(p.id)} onChange={(e) => setSeleccion((s) => {
                                        const n = new Set(s)
                                        if (e.target.checked) n.add(p.id); else n.delete(p.id)
                                        return n
                                    })} />
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2" fontWeight={600}>{p.localidad}</Typography>
                                    <Typography variant="caption" color="text.secondary">{asiento(p)} · QR {p.codigo}</Typography>
                                    {p.qr_cambiado && vigente(p) ? (
                                        <Typography variant="caption" color="error" display="block">El QR del asiento cambió: este papel ya no vale</Typography>
                                    ) : null}
                                </TableCell>
                                <TableCell>
                                    {TIPO_CHIP[p.tipo]
                                        ? <Chip size="small" sx={{ background: TIPO_CHIP[p.tipo].fondo }} label={p.texto_reservada || TIPO_CHIP[p.tipo].texto} />
                                        : <Chip size="small" variant="outlined" label={p.toma_asiento ? "Normal" : "Copia de vendido"} />}
                                </TableCell>
                                <TableCell align="right">
                                    <Tooltip title={p.precio_detalle ? [
                                        `Base ${precioTexto(p.precio_detalle.base)}`,
                                        p.precio_detalle.comision ? `Comisión ${precioTexto(p.precio_detalle.comision)}` : null,
                                        p.precio_detalle.iva ? `IVA ${precioTexto(p.precio_detalle.iva)}` : null,
                                        p.precio_detalle.comision_bancaria ? `Método ${precioTexto(p.precio_detalle.comision_bancaria)}` : null,
                                        p.precio_detalle.descuento ? `Descuento -${precioTexto(p.precio_detalle.descuento)} (${p.precio_detalle.descuento_pct}%)` : null,
                                    ].filter(Boolean).join(" · ") : ""}>
                                        <span>{precioCelda(p)}</span>
                                    </Tooltip>
                                    {p.precio_detalle?.metodo ? <Typography variant="caption" display="block" color="text.secondary">{p.precio_detalle.metodo}</Typography> : null}
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2">{p.nombre || "—"}</Typography>
                                    <Typography variant="caption" color="text.secondary">{[p.cedula, p.telefono].filter(Boolean).join(" · ")}</Typography>
                                    {p.nota ? <Typography variant="caption" display="block" color="text.secondary">{p.nota}</Typography> : null}
                                </TableCell>
                                <TableCell>
                                    <Chip size="small" color={(ESTADO_CHIP[p.estado] || {}).color || "default"} label={p.estado} />
                                    {p.estado === "Anulada" && p.motivo_anulacion ? <Typography variant="caption" display="block" color="text.secondary">{p.motivo_anulacion}</Typography> : null}
                                </TableCell>
                                <TableCell align="center">{p.veces_impreso}</TableCell>
                                <TableCell>
                                    <Typography variant="caption" display="block">{formatearFecha(p.fecha_ultima_impresion)}</Typography>
                                    <Typography variant="caption" color="text.secondary">{p.operador || ""}</Typography>
                                </TableCell>
                                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                    {vigente(p) ? (
                                        <>
                                            <Tooltip title="Reimprimir"><IconButton size="small" onClick={() => onReimprimir([p.id_localidades_items])}><PrintIcon fontSize="small" /></IconButton></Tooltip>
                                            <Tooltip title="Reservar / poner nombre"><IconButton size="small" onClick={() => setDialogo({ tipo: "editar", impresiones: [p] })}><EditIcon fontSize="small" /></IconButton></Tooltip>
                                            {p.estado === "Impreso" ? (
                                                <Tooltip title="Salió mal (marcar fallida)"><IconButton size="small" onClick={() => actualizar([p], { estado: "Fallida" }, () => "Marcada como fallida")}><ReportProblemIcon fontSize="small" /></IconButton></Tooltip>
                                            ) : null}
                                            <Tooltip title="Anular"><IconButton size="small" color="error" onClick={() => setDialogo({ tipo: "anular", impresiones: [p] })}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                                        </>
                                    ) : null}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            {filas.length >= 5000 ? <Typography variant="caption" color="text.secondary">Se muestran las 5000 más recientes; usa los filtros para ver el resto.</Typography> : null}

            <DialogoEditar
                abierto={dialogo?.tipo === "editar"} impresiones={dialogo?.impresiones || []} onCerrar={() => setDialogo(null)}
                onGuardar={(cambios) => { const lista = dialogo.impresiones; setDialogo(null); actualizar(lista, cambios, (n) => `${n} impresión(es) actualizada(s)`) }}
            />
            <DialogoAnular
                abierto={dialogo?.tipo === "anular"} impresiones={dialogo?.impresiones || []} onCerrar={() => setDialogo(null)}
                onAnular={(motivo) => anular(dialogo.impresiones, motivo)}
            />
        </Box>
    )
}
