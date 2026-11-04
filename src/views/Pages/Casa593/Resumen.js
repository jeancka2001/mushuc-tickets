import { Alert, Box, Card, CardContent, Grid, LinearProgress, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import { chipEstado, chipAlta, dinero } from "./comunes";

const NUMERO = { fontVariantNumeric: "tabular-nums" };

// Cifra principal: las que mas se miran al abrir el panel
function Principal({ titulo, valor, detalle, color, ayuda }) {
    return (
        <Grid item xs={12} sm={6} md={3}>
            <Tooltip title={ayuda || ""} placement="top">
                <Card variant="outlined" sx={{ height: "100%", borderRadius: 2 }}>
                    <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                        <Typography variant="body2" color="text.secondary">{titulo}</Typography>
                        <Typography variant="h5" sx={{ ...NUMERO, fontWeight: 700, color: color || "inherit", lineHeight: 1.3, mt: 0.5 }}>{valor}</Typography>
                        {detalle ? <Typography variant="caption" color="text.secondary">{detalle}</Typography> : null}
                    </CardContent>
                </Card>
            </Tooltip>
        </Grid>
    );
}

// Cifra secundaria: van juntas en una sola tarjeta, separadas por una linea fina
function Dato({ titulo, valor, detalle, color, ayuda }) {
    return (
        <Tooltip title={ayuda || ""} placement="top">
            <Box sx={{ px: 2, py: 1.25 }}>
                <Typography variant="caption" color="text.secondary" display="block">{titulo}</Typography>
                <Typography variant="subtitle1" sx={{ ...NUMERO, fontWeight: 600, color: color || "inherit", lineHeight: 1.3 }}>{valor}</Typography>
                {detalle ? <Typography variant="caption" color="text.secondary">{detalle}</Typography> : null}
            </Box>
        </Tooltip>
    );
}

function Seccion({ titulo, children }) {
    return (
        <Card variant="outlined" sx={{ height: "100%", borderRadius: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }} mb={1.5}>{titulo}</Typography>
                {children}
            </CardContent>
        </Card>
    );
}

export default function Resumen({ datos }) {
    if (!datos) return null;
    const t = datos.totales || {};
    const maxDia = Math.max(1, ...(datos.porDia || []).map((d) => d.monto));
    return (
        <Box>
            {t.en_revision > 0 ? (
                <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
                    Hay <b>{t.en_revision}</b> {t.en_revision === 1 ? "transferencia" : "transferencias"} por revisar. Revisa el comprobante
                    en la pestaña <b>Órdenes</b> (estado "Transferencia por revisar") y apruébala o recházala.
                </Alert>
            ) : null}
            {t.en_revision_incompletas > 0 ? (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
                    Hay <b>{t.en_revision_incompletas}</b> {t.en_revision_incompletas === 1 ? "transferencia" : "transferencias"} por revisar con el <b>pago incompleto</b> (el comprobante
                    muestra menos de lo pedido). Están en <b>Órdenes</b> → "Por revisar: incompletas": pide la diferencia o acepta el pago incompleto.
                </Alert>
            ) : null}
            {t.con_problema > 0 ? (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
                    Hay <b>{t.con_problema}</b> {t.con_problema === 1 ? "compra pagada" : "compras pagadas"} sin acreditar o con el monto
                    distinto. Revísalas en la pestaña <b>Órdenes</b> (filtro de estado) y usa <b>Reacreditar</b>.
                </Alert>
            ) : null}

            <Grid container spacing={2} mb={2}>
                <Principal titulo="Compras pagadas" valor={t.acreditadas} color="#2e7d32" detalle={`Conversión ${t.conversion_pct}% · ${t.ordenes} órdenes creadas`}
                    ayuda="Órdenes acreditadas / órdenes creadas" />
                <Principal titulo="Votos vendidos" valor={t.votos_vendidos} detalle={`${t.compradores} compradores`} />
                <Principal titulo="Para La Casa 593" valor={dinero(t.monto_casa593)} ayuda="Precio de los paquetes (lo que se liquida a La Casa 593)" />
                <Principal titulo="Cobrado (pasarela)" valor={dinero(t.cobrado_pasarela)} detalle={`Cargos por servicio ${dinero(t.cargos_servicio)}`}
                    ayuda="Lo que pagaron los clientes en PagoPlux, con el cargo por servicio" />
            </Grid>

            {datos.cuentas ? (
                <Card variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                    <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cuentas: qué se paga a La Casa 593 y qué nos queda</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                            A La Casa 593 se le paga siempre el precio del paquete; lo cobrado de más (cargos) es nuestra comisión. Un pago incompleto baja esa comisión.
                        </Typography>
                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)", lg: "repeat(6, 1fr)" },
                            "& > *": { borderLeft: "1px solid", borderColor: "divider" }, "& > *:first-of-type": { borderLeft: 0 } }}>
                            <Dato titulo="Pagar a La Casa 593" valor={dinero(datos.cuentas.pagar_casa593)} detalle={`${datos.cuentas.ordenes} órdenes pagadas`} />
                            <Dato titulo="Cobrado a clientes" valor={dinero(datos.cuentas.cobrado)} />
                            <Dato titulo="Comisión esperada" valor={dinero(datos.cuentas.margen_esperado)} ayuda="Total a cobrar menos el precio, si todos hubieran pagado completo" />
                            <Dato titulo="Comisión real" valor={dinero(datos.cuentas.margen_real)} color={datos.cuentas.margen_real < datos.cuentas.margen_esperado ? "#d32f2f" : "#2e7d32"}
                                ayuda="Lo cobrado menos el precio que se paga a La Casa 593" />
                            <Dato titulo="Pagos incompletos" valor={datos.cuentas.incompletas} color={datos.cuentas.incompletas > 0 ? "#ed6c02" : undefined}
                                detalle={datos.cuentas.incompletas ? `Faltan ${dinero(datos.cuentas.faltante)} · cargos sin cobrar ${dinero(datos.cuentas.comision_no_cobrada)}` : "Ninguno"} />
                            <Dato titulo="Pagos excedidos" valor={datos.cuentas.excedidas} detalle={datos.cuentas.excedidas ? `Sobran ${dinero(datos.cuentas.excedente)}` : "Ninguno"} />
                        </Box>
                        {datos.cuentas.perdida > 0 ? (
                            <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2 }}>
                                Hay pagos que ni cubrieron el precio: <b>{dinero(datos.cuentas.perdida)}</b> salen de nuestro lado al pagar a La Casa 593.
                            </Alert>
                        ) : null}
                        {datos.cuentas.por_resolver > 0 ? (
                            <Alert severity="warning" sx={{ mt: 1.5, borderRadius: 2 }}>
                                <b>{datos.cuentas.por_resolver}</b> {datos.cuentas.por_resolver === 1 ? "pago con diferencia no tiene" : "pagos con diferencia no tienen"} estado todavía: en <b>Órdenes</b>, filtro "Estado del pago → Por resolver".
                            </Alert>
                        ) : null}
                    </CardContent>
                </Card>
            ) : null}

            <Card variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)", lg: "repeat(6, 1fr)" },
                    "& > *": { borderLeft: "1px solid", borderColor: "divider" }, "& > *:first-of-type": { borderLeft: 0 } }}>
                    <Dato titulo="Órdenes creadas" valor={t.ordenes} detalle={`${t.pendientes} pendientes · ${t.anuladas} anuladas`} />
                    <Dato titulo="Cargos por servicio" valor={dinero(t.cargos_servicio)} color="#1565c0" ayuda="Cobrado por la pasarela menos lo de La Casa 593" />
                    <Dato titulo="Ticket promedio" valor={dinero(t.ticket_promedio)} />
                    <Dato titulo="Compradores" valor={t.compradores} />
                    <Dato titulo="Clientes vinculados" valor={t.clientes_vinculados} detalle={`${t.clientes_nuevos} nuevos en el rango`} />
                    <Dato titulo="Con problema" valor={t.con_problema} color={t.con_problema > 0 ? "#d32f2f" : undefined}
                        ayuda="Pagadas sin acreditar, error al acreditar o monto distinto" />
                </Box>
            </Card>

            <Grid container spacing={2}>
                <Grid item xs={12} md={7}>
                    <Seccion titulo="Ventas por paquete">
                        <Table size="small">
                            <TableHead><TableRow>
                                <TableCell>Paquete</TableCell><TableCell align="right">Órdenes</TableCell>
                                <TableCell align="right">Pagadas</TableCell><TableCell align="right">Votos</TableCell><TableCell align="right">Monto</TableCell>
                            </TableRow></TableHead>
                            <TableBody>
                                {(datos.porPaquete || []).map((p) => (
                                    <TableRow key={p.paquete} hover>
                                        <TableCell>{p.paquete}</TableCell><TableCell align="right" sx={NUMERO}>{p.ordenes}</TableCell>
                                        <TableCell align="right" sx={NUMERO}>{p.acreditadas}</TableCell><TableCell align="right" sx={NUMERO}>{p.votos}</TableCell>
                                        <TableCell align="right" sx={NUMERO}>{dinero(p.monto)}</TableCell>
                                    </TableRow>
                                ))}
                                {!(datos.porPaquete || []).length ? <TableRow><TableCell colSpan={5} align="center">Sin ventas en el rango</TableCell></TableRow> : null}
                            </TableBody>
                        </Table>
                    </Seccion>
                </Grid>
                <Grid item xs={12} md={5}>
                    <Seccion titulo="Órdenes por estado">
                        <Table size="small">
                            <TableBody>
                                {(datos.porEstado || []).map((e) => (
                                    <TableRow key={e.estado} hover>
                                        <TableCell>{chipEstado(e.estado)}</TableCell>
                                        <TableCell align="right" sx={NUMERO}>{e.ordenes}</TableCell>
                                        <TableCell align="right" sx={NUMERO}>{dinero(e.monto)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <Typography variant="subtitle2" mt={2.5} mb={0.5}>Altas desde el chat</Typography>
                        <Box display="flex" gap={1} flexWrap="wrap">
                            {(datos.altas || []).length ? datos.altas.map((a) => (
                                <Box key={a.estado} display="flex" alignItems="center" gap={0.5}>{chipAlta(a.estado)} <b>{a.total}</b></Box>
                            )) : <Typography variant="body2" color="text.secondary">Ninguna en el rango</Typography>}
                        </Box>
                    </Seccion>
                </Grid>
                <Grid item xs={12} md={7}>
                    <Seccion titulo="Ventas pagadas por día">
                        {(datos.porDia || []).length ? datos.porDia.map((d) => (
                            <Box key={d.dia} display="flex" alignItems="center" gap={1} mb={0.75}>
                                <Typography variant="caption" sx={{ width: 80, ...NUMERO }}>{d.dia}</Typography>
                                <Box flex={1}><LinearProgress variant="determinate" value={(d.monto / maxDia) * 100} sx={{ height: 8, borderRadius: 4 }} /></Box>
                                <Typography variant="caption" sx={{ width: 150, textAlign: "right", ...NUMERO }}>
                                    {dinero(d.monto)} · {d.acreditadas}/{d.ordenes}
                                </Typography>
                            </Box>
                        )) : <Typography variant="body2" color="text.secondary">Sin datos</Typography>}
                    </Seccion>
                </Grid>
                <Grid item xs={12} md={5}>
                    <Seccion titulo="Top 10 compradores">
                        <Table size="small">
                            <TableBody>
                                {(datos.topCompradores || []).map((c) => (
                                    <TableRow key={c.telefono} hover>
                                        <TableCell>
                                            <div>{c.nombre || "—"}</div>
                                            <Typography variant="caption" color="text.secondary">{c.telefono}</Typography>
                                        </TableCell>
                                        <TableCell align="right" sx={NUMERO}>{c.compras} compras · {c.votos} votos</TableCell>
                                        <TableCell align="right" sx={NUMERO}>{dinero(c.monto)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Seccion>
                </Grid>
            </Grid>
        </Box>
    );
}
