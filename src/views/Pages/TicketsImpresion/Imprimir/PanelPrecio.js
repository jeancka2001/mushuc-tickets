import { useEffect, useState } from "react";
import {
    Accordion, AccordionDetails, AccordionSummary, Box, Checkbox, FormControlLabel, MenuItem, TextField, Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { precioTexto } from "../diseno";
import { configComisionExtra } from "utils/comisionExtra";
import { CONFIG_PRECIO_INICIAL, NOMBRES_METODO, TIPOS_PRECIO, calcularPrecio, porcentajeIva } from "../precios";

// Que precio sale en los boletos: tipo de precio, metodo de pago (comision bancaria y si cobra
// la comision por boleto), IVA, descuento del evento y, en cortesias, el texto. Se recuerda por
// evento en este navegador.

const clave = (codigoEvento) => `tkd-precio-${codigoEvento}`

export function leerConfigPrecio(codigoEvento) {
    try {
        return { ...CONFIG_PRECIO_INICIAL, ...JSON.parse(localStorage.getItem(clave(codigoEvento)) || "{}") }
    } catch (_e) {
        return { ...CONFIG_PRECIO_INICIAL }
    }
}

export function useConfigPrecio(codigoEvento) {
    const [config, setConfig] = useState(() => leerConfigPrecio(codigoEvento))
    useEffect(() => { setConfig(leerConfigPrecio(codigoEvento)) }, [codigoEvento])
    const cambiar = (cambios) => setConfig((c) => {
        const nueva = { ...c, ...cambios }
        try { localStorage.setItem(clave(codigoEvento), JSON.stringify(nueva)) } catch (_e) { /* solo en memoria */ }
        return nueva
    })
    return [config, cambiar]
}

export const nombreMetodo = (m) => NOMBRES_METODO[m] || m

function Desglose({ p, cortesia, textoCortesia }) {
    if (cortesia) return <Typography variant="body2"><b>{textoCortesia || "CORTESÍA"}</b> · $ 0.00</Typography>
    const fila = (texto, valor, fuerte) => (
        <Box display="flex" justifyContent="space-between">
            <Typography variant="caption" fontWeight={fuerte ? 700 : 400}>{texto}</Typography>
            <Typography variant="caption" fontWeight={fuerte ? 700 : 400}>{valor}</Typography>
        </Box>
    )
    return (
        <Box>
            {fila("Precio base", precioTexto(p.base))}
            {p.comision ? fila("Comisión por boleto", precioTexto(p.comision)) : null}
            {p.iva ? fila("IVA", precioTexto(p.iva)) : null}
            {p.comision_bancaria ? fila(`Comisión ${p.metodo ? nombreMetodo(p.metodo) : ""}`, precioTexto(p.comision_bancaria)) : null}
            {p.comision_extra ? fila(p.comision_extra_nombre || "Comisión adicional", precioTexto(p.comision_extra)) : null}
            {p.descuento ? fila(`Descuento ${p.descuento_pct}%`, `- ${precioTexto(p.descuento)}`) : null}
            {fila("Total en el boleto", precioTexto(p.total), true)}
        </Box>
    )
}

export default function PanelPrecio({ config, cambiar, localidad, evento, metodos, descuentos, cortesia }) {
    const metodo = metodos.find((m) => m.metodo === config.metodo) || null
    const descuento = descuentos.find((d) => String(d.id) === String(config.descuentoId)) || null
    const precio = calcularPrecio({ localidad, evento, config, metodo, descuento, cortesia })
    const manual = config.tipoPrecio === "manual_base" || config.tipoPrecio === "manual_total"
    const ivaPct = Math.round(porcentajeIva(evento) * 100)

    return (
        <Accordion disableGutters variant="outlined" sx={{ mt: 2 }} defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box>
                    <Typography variant="subtitle2">Precio en el boleto</Typography>
                    <Typography variant="caption" color="text.secondary">
                        {cortesia ? (config.cortesiaComoTexto ? "CORTESÍA" : "$ 0.00") : `${precioTexto(precio.total)}${metodo ? ` · ${nombreMetodo(metodo.metodo)}` : ""}`}
                    </Typography>
                </Box>
            </AccordionSummary>
            <AccordionDetails>
                <Box display="flex" flexDirection="column" gap={1.25}>
                    {cortesia ? (
                        <FormControlLabel control={<Checkbox size="small" checked={!!config.cortesiaComoTexto} onChange={(e) => cambiar({ cortesiaComoTexto: e.target.checked })} />}
                            label={<Typography variant="body2">Donde el boleto tiene el precio, poner "CORTESÍA" en vez de "$ 0.00"</Typography>} />
                    ) : (
                        <>
                            <TextField size="small" select label="Precio" value={config.tipoPrecio} onChange={(e) => cambiar({ tipoPrecio: e.target.value })}>
                                {TIPOS_PRECIO.map((t) => (
                                    <MenuItem key={t.clave} value={t.clave}>
                                        {t.texto}{localidad && localidad[t.clave] !== undefined && localidad[t.clave] !== null ? ` · ${precioTexto(localidad[t.clave])}` : ""}
                                    </MenuItem>
                                ))}
                            </TextField>
                            {manual ? (
                                <TextField size="small" type="number" label={config.tipoPrecio === "manual_total" ? "Precio final ($)" : "Precio base ($)"} value={config.manual}
                                    inputProps={{ min: 0, step: 0.01 }} onChange={(e) => cambiar({ manual: e.target.value })} />
                            ) : null}
                            {config.tipoPrecio !== "manual_total" ? (
                                <>
                                    <TextField size="small" select label="Método de pago (comisión)" value={config.metodo} onChange={(e) => cambiar({ metodo: e.target.value })}>
                                        <MenuItem value="">Sin método (sin comisión bancaria)</MenuItem>
                                        {metodos.map((m) => (
                                            <MenuItem key={m.metodo} value={m.metodo}>
                                                {nombreMetodo(m.metodo)} · {Math.round(Number(m.comision_porcentaje) * 10000) / 100}%{m.activo ? "" : " (inactivo)"}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                    <Box display="flex" flexDirection="column">
                                        <FormControlLabel control={<Checkbox size="small" checked={!!config.iva} onChange={(e) => cambiar({ iva: e.target.checked })} />}
                                            label={<Typography variant="body2">Sumar IVA ({ivaPct}%)</Typography>} />
                                        <FormControlLabel control={<Checkbox size="small" checked={!!config.comisionBoleto} onChange={(e) => cambiar({ comisionBoleto: e.target.checked })} />}
                                            label={<Typography variant="body2">Sumar comisión por boleto{metodo && metodo.aplica_comision_boleto === false ? " (este método no la cobra)" : ""}</Typography>} />
                                        <FormControlLabel control={<Checkbox size="small" checked={!!config.comisionBancaria} disabled={!metodo} onChange={(e) => cambiar({ comisionBancaria: e.target.checked })} />}
                                            label={<Typography variant="body2">Sumar comisión del método de pago</Typography>} />
                                        {configComisionExtra(evento) && <FormControlLabel control={<Checkbox size="small" checked={config.comisionExtra !== false} onChange={(e) => cambiar({ comisionExtra: e.target.checked })} />}
                                            label={<Typography variant="body2">Sumar {configComisionExtra(evento).nombre}</Typography>} />}
                                    </Box>
                                </>
                            ) : null}
                            {descuentos.length ? (
                                <TextField size="small" select label="Descuento para los boletos libres" value={config.descuentoId} onChange={(e) => cambiar({ descuentoId: e.target.value })}>
                                    <MenuItem value="">Sin descuento</MenuItem>
                                    {descuentos.map((d) => (
                                        <MenuItem key={d.id} value={String(d.id)}>{d.nombre} · {Number(d.porcentaje)}%{d.aplica_sobre === "base" ? " sobre el precio base" : ""}{d.activo ? "" : " (inactivo)"}</MenuItem>
                                    ))}
                                </TextField>
                            ) : null}
                        </>
                    )}
                    <Box p={1} sx={{ background: "#fafafa", border: "1px solid #eee", borderRadius: 1 }}>
                        <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                            {localidad ? `Por boleto en ${localidad.localidad}:` : "Por boleto:"}
                        </Typography>
                        <Desglose p={precio} cortesia={cortesia} textoCortesia="CORTESÍA" />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                        En el diseño usa {"{precio}"} para el total, o {"{precio_base}"}, {"{comision}"}, {"{iva}"}, {"{comision_bancaria}"} y {"{descuento}"} para desglosarlo.
                    </Typography>
                </Box>
            </AccordionDetails>
        </Accordion>
    )
}
