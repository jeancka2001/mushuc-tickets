import { Alert, Box, Card, CardContent, Grid, LinearProgress, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import { chipEstado, chipAlta, dinero } from "./comunes";

function Tarjeta({ titulo, valor, detalle, color, ayuda }) {
    return (
        <Grid item xs={6} sm={4} md={3} lg={2}>
            <Tooltip title={ayuda || ""} placement="top">
                <Card variant="outlined" sx={{ height: "100%" }}>
                    <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
                        <Typography variant="caption" color="text.secondary">{titulo}</Typography>
                        <Typography variant="h6" sx={{ color: color || "inherit", lineHeight: 1.3 }}>{valor}</Typography>
                        {detalle ? <Typography variant="caption" color="text.secondary">{detalle}</Typography> : null}
                    </CardContent>
                </Card>
            </Tooltip>
        </Grid>
    );
}

function Seccion({ titulo, children }) {
    return (
        <Card variant="outlined" sx={{ height: "100%" }}>
            <CardContent>
                <Typography variant="subtitle1" mb={1}>{titulo}</Typography>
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
                <Alert severity="info" sx={{ mb: 2 }}>
                    Hay <b>{t.en_revision}</b> {t.en_revision === 1 ? "transferencia" : "transferencias"} por revisar. Revisa el comprobante
                    en la pestaña <b>Órdenes</b> (estado "Transferencia por revisar") y apruébala o recházala.
                </Alert>
            ) : null}
            {t.con_problema > 0 ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Hay <b>{t.con_problema}</b> {t.con_problema === 1 ? "compra pagada" : "compras pagadas"} sin acreditar o con el monto
                    distinto. Revísalas en la pestaña <b>Órdenes</b> (filtro de estado) y usa <b>Reacreditar</b>.
                </Alert>
            ) : null}

            <Grid container spacing={1.5} mb={2}>
                <Tarjeta titulo="Órdenes creadas" valor={t.ordenes} detalle={`${t.pendientes} pendientes · ${t.anuladas} anuladas`} />
                <Tarjeta titulo="Compras pagadas" valor={t.acreditadas} color="#2e7d32" detalle={`Conversión ${t.conversion_pct}%`}
                    ayuda="Órdenes acreditadas / órdenes creadas" />
                <Tarjeta titulo="Votos vendidos" valor={t.votos_vendidos} />
                <Tarjeta titulo="Para La Casa 593" valor={dinero(t.monto_casa593)} ayuda="Precio de los paquetes (lo que se liquida a La Casa 593)" />
                <Tarjeta titulo="Cobrado (pasarela)" valor={dinero(t.cobrado_pasarela)} ayuda="Lo que pagaron los clientes en PagoPlux, con el cargo por servicio" />
                <Tarjeta titulo="Cargos por servicio" valor={dinero(t.cargos_servicio)} color="#1565c0" ayuda="Cobrado por la pasarela menos lo de La Casa 593" />
                <Tarjeta titulo="Ticket promedio" valor={dinero(t.ticket_promedio)} />
                <Tarjeta titulo="Compradores" valor={t.compradores} />
                <Tarjeta titulo="Clientes vinculados" valor={t.clientes_vinculados} detalle={`${t.clientes_nuevos} nuevos en el rango`} />
                <Tarjeta titulo="Con problema" valor={t.con_problema} color={t.con_problema > 0 ? "#d32f2f" : undefined}
                    ayuda="Pagadas sin acreditar, error al acreditar o monto distinto" />
            </Grid>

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
                                    <TableRow key={p.paquete}>
                                        <TableCell>{p.paquete}</TableCell><TableCell align="right">{p.ordenes}</TableCell>
                                        <TableCell align="right">{p.acreditadas}</TableCell><TableCell align="right">{p.votos}</TableCell>
                                        <TableCell align="right">{dinero(p.monto)}</TableCell>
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
                                    <TableRow key={e.estado}>
                                        <TableCell>{chipEstado(e.estado)}</TableCell>
                                        <TableCell align="right">{e.ordenes}</TableCell>
                                        <TableCell align="right">{dinero(e.monto)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <Typography variant="subtitle2" mt={2} mb={0.5}>Altas desde el chat</Typography>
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
                            <Box key={d.dia} display="flex" alignItems="center" gap={1} mb={0.5}>
                                <Typography variant="caption" sx={{ width: 80 }}>{d.dia}</Typography>
                                <Box flex={1}><LinearProgress variant="determinate" value={(d.monto / maxDia) * 100} sx={{ height: 10, borderRadius: 1 }} /></Box>
                                <Typography variant="caption" sx={{ width: 150, textAlign: "right" }}>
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
                                    <TableRow key={c.telefono}>
                                        <TableCell>
                                            <div>{c.nombre || "—"}</div>
                                            <Typography variant="caption" color="text.secondary">{c.telefono}</Typography>
                                        </TableCell>
                                        <TableCell align="right">{c.compras} compras · {c.votos} votos</TableCell>
                                        <TableCell align="right">{dinero(c.monto)}</TableCell>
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
