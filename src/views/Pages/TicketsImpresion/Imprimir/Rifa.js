import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, FormControlLabel, Paper, Switch, TextField, Typography } from "@mui/material";
import { GuardarRifa, ObtenerRifa, mensajeErrorApi } from "utils/ImpresionBoletosQuery";

// Rifa del evento: se configura una vez (activar + cantidad de digitos) y los asientos libres reciben su numero de rifa
// (el QR). Despues se imprime con normalidad. Los asientos vendidos, impresos o con boleto fisico conservan su codigo.

const TEXTO_TIPO = { vendido: "vendido(s)", por_pagar: "reservado(s) por pagar", en_carrito: "en carrito", fisico: "con boleto físico", impreso: "impreso(s)", ocupado: "ocupado(s)" }
export const digitosValidos = (n) => Math.min(7, Math.max(4, parseInt(n, 10) || 6))
export const ejemploRifa = (digitos) => "1234567".slice(0, digitosValidos(digitos))

export default function Rifa({ codigoEvento, notificar, onCambio }) {
    const [cargando, setCargando] = useState(true)
    const [guardando, setGuardando] = useState(false)
    const [estado, setEstado] = useState(null)
    const [activa, setActiva] = useState(false)
    const [digitos, setDigitos] = useState(6)

    const cargar = useCallback(async () => {
        setCargando(true)
        try {
            const r = await ObtenerRifa(codigoEvento)
            if (!r?.success) { notificar(r?.message || "No se pudo cargar la rifa", "error"); return }
            setEstado(r)
            setActiva(!!r.activa)
            setDigitos(r.digitos || 6)
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo cargar la rifa"), "error")
        } finally {
            setCargando(false)
        }
    }, [codigoEvento, notificar])

    useEffect(() => { cargar() }, [cargar])

    const guardar = async () => {
        setGuardando(true)
        try {
            const r = await GuardarRifa(codigoEvento, { activa, digitos: digitosValidos(digitos) })
            if (!r?.success) { notificar(r?.message || "No se pudo guardar la rifa", "error"); return }
            setEstado(r)
            setDigitos(r.digitos)
            const quedan = r.resumen?.conservados?.total || 0
            notificar(activa ? `Rifa guardada: ${r.asignados} asiento(s) con número nuevo.${quedan ? ` ${quedan} no cambiaron (vendidos, reservados o impresos): revisa la lista.` : ""}` : "Rifa desactivada.", quedan ? "warning" : "success")
            if (onCambio) onCambio()
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudo guardar la rifa"), "error")
        } finally {
            setGuardando(false)
        }
    }

    if (cargando) return <Box p={3} display="flex" justifyContent="center"><CircularProgress /></Box>
    const resumen = estado?.resumen
    const cambioDigitos = estado?.activa && digitosValidos(digitos) !== estado.digitos

    return (
        <Paper variant="outlined" sx={{ p: 2, maxWidth: 640 }}>
            <Typography variant="h6" gutterBottom>Rifa</Typography>
            <Typography variant="body2" color="text.secondary" mb={1.5}>
                Con la rifa activa, cada asiento libre recibe un número al azar (su QR) de la cantidad de dígitos que elijas, sin repetirse con ningún otro boleto.
                Después imprimes con normalidad: el boleto sale con su número de rifa y el boleto digital de quien compre en línea también lo muestra.
            </Typography>
            <FormControlLabel control={<Switch checked={activa} onChange={(e) => setActiva(e.target.checked)} />} label="Este evento es una rifa" />
            {activa ? (
                <Box mt={1}>
                    <TextField size="small" type="number" label="Cantidad de dígitos (4 a 7)" value={digitos} inputProps={{ min: 4, max: 7 }}
                        onChange={(e) => setDigitos(e.target.value)} helperText={`Ejemplo: ${ejemploRifa(digitos)}`} sx={{ width: 230 }} />
                    <Typography variant="caption" display="block" color="text.secondary" mt={0.5}>
                        4 dígitos = 9 mil números · 5 = 90 mil · 6 = 900 mil · 7 = 9 millones.
                    </Typography>
                </Box>
            ) : null}
            {cambioDigitos ? (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                    Cambiaste la cantidad de dígitos: los asientos libres sin imprimir ni vender recibirán un número nuevo. Los ya vendidos o impresos conservan el suyo.
                </Alert>
            ) : null}
            {resumen ? (
                <Box mt={2} p={1.25} sx={{ background: "#f5f5f5", borderRadius: 1 }}>
                    <Typography variant="body2"><b>{resumen.total}</b> asiento(s) en el evento</Typography>
                    <Typography variant="body2">{resumen.con_numero} con número de rifa de {estado.digitos} dígitos</Typography>
                    {resumen.por_asignar ? <Typography variant="body2" color="warning.main">{resumen.por_asignar} libre(s) sin número todavía (se asignan al guardar)</Typography> : null}
                    {resumen.conservan_codigo ? <Typography variant="body2" color="text.secondary">{resumen.conservan_codigo} vendido(s), reservado(s), impreso(s) o con boleto físico conservan su código</Typography> : null}
                </Box>
            ) : null}
            {resumen?.conservados?.total ? (
                <Alert severity="warning" sx={{ mt: 2 }}>
                    <b>{resumen.conservados.total} asiento(s) NO cambian de código</b> porque ya no están libres:{" "}
                    {Object.entries(resumen.conservados.por_tipo).map(([tipo, n]) => `${n} ${TEXTO_TIPO[tipo] || tipo}`).join(", ")}.
                    Siguen con su código anterior (no es de {estado.digitos} dígitos) para que coincida con el PDF o el papel que ya tienen.
                    {resumen.conservados.por_tipo.en_carrito ? " Los que están en un carrito se liberan solos en unos minutos: vuelve a guardar y se les asigna número." : ""}
                    <Box sx={{ maxHeight: 260, overflowY: "auto", mt: 1, background: "#fff", borderRadius: 1 }}>
                        <table className="table table-sm mb-0">
                            <thead><tr><th>Estado</th><th>Localidad</th><th>Asiento</th><th>Código actual</th><th>Compra</th><th>Cliente</th></tr></thead>
                            <tbody>
                                {resumen.conservados.lista.map((c, i) => (
                                    <tr key={i}><td>{c.etiqueta}</td><td>{c.localidad}</td><td>{c.asiento}</td><td>{c.codigo}</td><td>{c.compra ?? ""}</td><td>{c.cliente ?? ""}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </Box>
                    {resumen.conservados.total > resumen.conservados.lista.length ? <small>Mostrando {resumen.conservados.lista.length} de {resumen.conservados.total}.</small> : null}
                </Alert>
            ) : null}
            <Alert severity="info" sx={{ mt: 2 }}>
                Después de asignar o cambiar números, vuelve a descargar los códigos para los escáneres (Evento → Boletos físicos / escáner).
            </Alert>
            <Button variant="contained" sx={{ mt: 2 }} disabled={guardando} onClick={guardar}>
                {guardando ? "Guardando..." : activa ? "Guardar y asignar números" : "Guardar"}
            </Button>
        </Paper>
    )
}
