import { useState } from "react";
import { Alert, Box, Button, Card, CardContent, Grid, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import { LiquidacionCasa593 } from "utils/Casa593AdminQuery";
import { dinero } from "./comunes";

// Compara el reporte de liquidacion de La Casa 593 con nuestras ordenes acreditadas
export default function Cuadre({ rango, notificar }) {
    const [datos, setDatos] = useState(null);
    const [cargando, setCargando] = useState(false);
    const comparar = async () => {
        if (!rango.desde || !rango.hasta) return notificar("Elige un rango de fechas (desde y hasta) para comparar", "warning");
        setCargando(true);
        try { setDatos(await LiquidacionCasa593(rango)); }
        catch (_e) { notificar("No se pudo consultar la liquidación", "error"); }
        finally { setCargando(false); }
    };
    const caja = (titulo, d) => (
        <Card variant="outlined"><CardContent>
            <Typography variant="subtitle2" color="text.secondary">{titulo}</Typography>
            {d ? (<><Typography variant="h6">{dinero(d.monto)}</Typography><Typography variant="body2">{d.pagos} pagos
                {d.reversos ? ` · ${d.reversos} reversos (${dinero(d.montoReversado)})` : ""}</Typography></>)
                : <Typography color="text.secondary">Sin datos</Typography>}
        </CardContent></Card>
    );
    return (
        <Box>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Compara las compras que <b>La Casa 593</b> reporta en su liquidación con las que tenemos <b>acreditadas</b> en el mismo rango
                (por fecha de pago, hora de Ecuador). Sirve para cuadrar cuentas antes de liquidar.
            </Typography>
            <Button variant="contained" startIcon={<CompareArrowsIcon />} onClick={comparar} disabled={cargando} sx={{ mb: 2 }}>
                {cargando ? "Consultando..." : `Comparar ${rango.desde || "?"} a ${rango.hasta || "?"}`}
            </Button>
            {datos && datos.success === false ? <Alert severity="warning">{datos.message}</Alert> : null}
            {datos && datos.success ? (
                <>
                    {datos.errorCasa593 ? <Alert severity="error" sx={{ mb: 2 }}>La Casa 593 no respondió: {datos.errorCasa593}</Alert>
                        : <Alert severity={datos.cuadra ? "success" : "warning"} sx={{ mb: 2 }}>
                            {datos.cuadra ? "Cuadra: mismos pagos y mismo monto." : "No cuadra: revisa las diferencias de abajo."}</Alert>}
                    <Grid container spacing={2} mb={2}>
                        <Grid item xs={12} md={6}>{caja("Nuestras órdenes acreditadas", datos.local)}</Grid>
                        <Grid item xs={12} md={6}>{caja("Liquidación de La Casa 593", datos.casa593)}</Grid>
                    </Grid>
                    {[["Solo en nuestra base (La Casa 593 no las reporta)", datos.soloEnLocal, (o) => [o.orden_id, o.telefono, o.paquete_nombre, o.pagado_ec, dinero(Number(o.monto_centavos) / 100)]],
                      ["Solo en La Casa 593 (no están acreditadas aquí)", datos.soloEnCasa593, (d) => [d.ordenId, d.referenciaSocio, d.paquete, d.pagadoEn, dinero(Number(d.montoCentavos) / 100)]]]
                        .map(([titulo, filas, celdas]) => (
                            <Box key={titulo} mb={2}>
                                <Typography variant="subtitle2" mb={0.5}>{titulo}: {filas.length}</Typography>
                                {filas.length ? (
                                    <Table size="small">
                                        <TableHead><TableRow><TableCell>Orden</TableCell><TableCell>Teléfono / referencia</TableCell><TableCell>Paquete</TableCell><TableCell>Pagada</TableCell><TableCell align="right">Monto</TableCell></TableRow></TableHead>
                                        <TableBody>{filas.map((f, i) => <TableRow key={i}>{celdas(f).map((c, j) => <TableCell key={j} align={j === 4 ? "right" : "left"}>{c || "—"}</TableCell>)}</TableRow>)}</TableBody>
                                    </Table>
                                ) : null}
                            </Box>
                        ))}
                </>
            ) : null}
        </Box>
    );
}
