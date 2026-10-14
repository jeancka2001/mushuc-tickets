import { useMemo, useState } from "react";
import {
    Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Radio,
    RadioGroup, TextField, Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import PrintIcon from "@mui/icons-material/Print";
import { Num } from "../Editor/Propiedades";
import { BoletoEnPagina } from "../Impresion";
import { CONFIG_INICIAL, HOJAS, disenoCalibracion, distribuir, guardarConfigImpresora, leerConfigImpresora } from "../configImpresora";

// Ajustes de la impresora de ESTA computadora + vista previa de la pagina + calibracion.

const PX_POR_MM = 96 / 25.4

function VistaPagina({ diseno, datos, config }) {
    const plan = useMemo(() => distribuir(diseno, Array.from({ length: 30 }, () => datos), config), [diseno, datos, config])
    if (plan.error) return <Alert severity="error">{plan.error}</Alert>
    const escala = Math.min(1, 420 / (plan.pagina.ancho * PX_POR_MM))
    const primera = plan.paginas[0] || []
    return (
        <Box>
            <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Página de {plan.pagina.ancho} x {plan.pagina.alto} mm · {plan.porPagina} boleto(s) por página
            </Typography>
            <Box sx={{ width: plan.pagina.ancho * PX_POR_MM * escala, height: plan.pagina.alto * PX_POR_MM * escala, overflow: "hidden", boxShadow: "0 1px 6px rgba(0,0,0,.35)", background: "#fff" }}>
                <Box sx={{ position: "relative", width: `${plan.pagina.ancho}mm`, height: `${plan.pagina.alto}mm`, transform: `scale(${escala})`, transformOrigin: "0 0" }}>
                    {primera.map((b, i) => (
                        <BoletoEnPagina key={i} diseno={diseno} datos={b.datos} x={b.x} y={b.y} boleto={plan.boleto} marcas={config.modo === "hoja" && config.marcas} />
                    ))}
                </Box>
            </Box>
        </Box>
    )
}

export default function Impresora({ diseno, datosMuestra, imprimir, notificar }) {
    const [config, setConfig] = useState(leerConfigImpresora)
    const cambiar = (cambios) => {
        const nueva = { ...config, ...cambios }
        setConfig(nueva)
        guardarConfigImpresora(nueva)
    }
    const set = (clave) => (valor) => cambiar({ [clave]: valor })
    const hoja = config.modo === "hoja"

    const calibrar = () => imprimir(disenoCalibracion(diseno.ancho, diseno.alto), [{}], config).catch((e) => notificar(e.message, "error"))
    const prueba = () => imprimir(diseno, [datosMuestra], config).catch((e) => notificar(e.message, "error"))

    return (
        <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", lg: "420px minmax(0,1fr)" }, alignItems: "start" }}>
            <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
                <Typography variant="subtitle2">Impresora de esta computadora</Typography>
                <Typography variant="caption" color="text.secondary">
                    Se guarda en este navegador: cada PC con su impresora tiene sus propios ajustes. Boleto: {diseno.ancho} x {diseno.alto} mm.
                </Typography>
                <RadioGroup value={config.modo} onChange={(e) => cambiar({ modo: e.target.value })}>
                    <FormControlLabel value="boletera" control={<Radio size="small" />} label="Boletera / rollo: un boleto por página del tamaño del boleto" />
                    <FormControlLabel value="hoja" control={<Radio size="small" />} label="Impresora normal: varios boletos por hoja para cortar" />
                </RadioGroup>
                {hoja ? (
                    <Box display="flex" gap={1} flexWrap="wrap">
                        <TextField size="small" select label="Hoja" value={config.hoja} onChange={(e) => cambiar({ hoja: e.target.value })} sx={{ minWidth: 190 }}>
                            {Object.entries(HOJAS).map(([k, h]) => <MenuItem key={k} value={k}>{h.nombre}</MenuItem>)}
                        </TextField>
                        <Num label="Margen" sufijo="mm" step={1} min={0} max={50} value={config.margen} onChange={set("margen")} width={100} />
                        <Num label="Separación" sufijo="mm" step={1} min={0} max={30} value={config.separacion} onChange={set("separacion")} width={110} />
                        <FormControlLabel control={<Checkbox size="small" checked={!!config.marcas} onChange={(e) => cambiar({ marcas: e.target.checked })} />} label="Líneas de corte" />
                    </Box>
                ) : null}
                <FormControlLabel control={<Checkbox size="small" checked={!!config.rotar} onChange={(e) => cambiar({ rotar: e.target.checked })} />}
                    label="Girar 90° (la impresora saca el boleto a lo largo / página vertical)" />
                <Box display="flex" gap={1} flexWrap="wrap">
                    <Num label="Mover X" sufijo="mm" step={0.5} min={-50} max={50} value={config.offsetX} onChange={set("offsetX")} width={110} />
                    <Num label="Mover Y" sufijo="mm" step={0.5} min={-50} max={50} value={config.offsetY} onChange={set("offsetY")} width={110} />
                    <Num label="Escala" sufijo="%" step={0.5} min={50} max={150} value={config.escala} onChange={set("escala")} width={100} />
                </Box>
                <Typography variant="caption" color="text.secondary">X positivo mueve a la derecha, Y positivo hacia abajo (en mm).</Typography>
                <Box display="flex" gap={1} flexWrap="wrap">
                    <Button variant="contained" startIcon={<PrintIcon />} onClick={calibrar}>Página de calibración</Button>
                    <Button variant="outlined" startIcon={<PrintIcon />} onClick={prueba}>Boleto de prueba</Button>
                    <Button color="inherit" onClick={() => cambiar(CONFIG_INICIAL)}>Restablecer</Button>
                </Box>
            </Paper>

            <Box minWidth={0} display="flex" flexDirection="column" gap={2}>
                <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="subtitle2" mb={1}>Así sale la página</Typography>
                    <VistaPagina diseno={diseno} datos={datosMuestra} config={config} />
                </Paper>

                <Box>
                    <Accordion defaultExpanded>
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="subtitle2">El boleto sale descuadrado o se abre "Guardar como PDF"</Typography></AccordionSummary>
                        <AccordionDetails>
                            <Typography variant="body2" component="div">
                                <ol style={{ paddingLeft: 18, margin: 0 }}>
                                    <li>En el cuadro de impresión de Chrome elige <b>tu impresora</b> en "Destino" (no "Guardar como PDF"). Chrome recuerda la última que usaste.</li>
                                    <li>En "Más ajustes": <b>Márgenes: Ninguno</b>, <b>Escala: Predeterminada (100)</b>, desmarca <b>Encabezados y pies de página</b> y marca <b>Gráficos de fondo</b>.</li>
                                    <li>
                                        <b>Tamaño del papel</b>: la página que manda el sistema mide exactamente el boleto ({diseno.ancho} x {diseno.alto} mm en boletera).
                                        Si la impresora no tiene ese tamaño, Chrome lo encoge o lo pone en una hoja Carta y se descuadra. Créalo en Windows:
                                        Configuración → Impresoras → tu impresora → Preferencias de impresión → Papel / Tamaño personalizado ({diseno.ancho} x {diseno.alto} mm).
                                        Las boleteras térmicas (Boca, etc.) traen esos tamaños en su driver.
                                    </li>
                                    <li>Si la impresora alimenta el boleto a lo largo, activa <b>Girar 90°</b> aquí y usa el tamaño al revés en el driver ({diseno.alto} x {diseno.ancho} mm).</li>
                                    <li>Imprime la <b>página de calibración</b>: el marco debe quedar al ras del papel. Si queda corrido, ajusta <b>Mover X / Y</b>; si la regla no mide lo que dice, ajusta la <b>Escala</b>. Repite hasta que calce.</li>
                                </ol>
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                    <Accordion>
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="subtitle2">Imprimir directo, sin que salga el cuadro de impresión</Typography></AccordionSummary>
                        <AccordionDetails>
                            <Typography variant="body2" component="div">
                                Chrome puede imprimir directo a la impresora predeterminada de Windows (como TicketCreator):
                                <ol style={{ paddingLeft: 18 }}>
                                    <li>Pon la boletera como <b>impresora predeterminada</b> de Windows, con el tamaño de papel del boleto.</li>
                                    <li>Crea un acceso directo de Chrome solo para imprimir boletos. Clic derecho → Propiedades → en "Destino" agrega al final:
                                        <Box component="code" sx={{ display: "block", p: 1, my: 1, background: "#f5f5f5", borderRadius: 1, fontSize: 12, wordBreak: "break-all" }}>
                                            --kiosk-printing --user-data-dir="C:\ChromeBoletos"
                                        </Box>
                                    </li>
                                    <li>Cierra Chrome y ábrelo con ese acceso directo; entra al sistema y prueba. Cada "Imprimir" sale directo, sin preguntar.</li>
                                </ol>
                                Usa ese acceso directo solo en la PC de boletería: con él, todo lo que se imprima en Chrome sale directo.
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                </Box>
            </Box>
        </Box>
    )
}
