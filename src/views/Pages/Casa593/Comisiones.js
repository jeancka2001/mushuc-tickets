import { useEffect, useState } from "react";
import {
    Alert, Box, Button, Card, CardContent, FormControlLabel, InputAdornment, Switch, Table, TableBody, TableCell, TableHead,
    TableRow, TextField, Typography,
} from "@mui/material";
import { ComisionesCasa593, GuardarComisionesCasa593 } from "utils/Casa593AdminQuery";
import { cargosDeMetodo, COMISIONES_DEFECTO, dinero } from "./comunes";

// Cargos que se le suman al precio del paquete segun como pague el cliente (bot de WhatsApp y Vender votos).
// Cargo del plan: la tabla por votos de siempre (ej. 30 votos -> $0.43). Encima, un % del precio y/o un valor fijo.
const METODOS = [
    { clave: "PAGOPLUX", texto: "Tarjeta (link PagoPlux)" },
    { clave: "DEUNA", texto: "Banco Pichincha (Deuna)" },
    { clave: "RECAUDACION", texto: "Banco Guayaquil (recaudación)", nota: "Además el recargo del banco ($0.50, configurado en el servidor)." },
    { clave: "TRANSFERENCIA", texto: "Transferencia bancaria", nota: "El cliente transfiere el total; el comprobante se valida contra ese monto." },
];
const EJEMPLO = { precioCentavos: 1000, cargoPlan: 0.43, texto: "paquete de $10.00 con cargo de plan $0.43" };

// Lo que se edita: % y fijo como texto (dolares) para poder escribir libremente
const aFormulario = (metodos) => Object.fromEntries(METODOS.map(({ clave }) => {
    const c = (metodos && metodos[clave]) || COMISIONES_DEFECTO[clave];
    return [clave, { cargoPlan: !!c.cargoPlan, porcentaje: String(c.porcentaje || 0), fijo: (Number(c.fijoCentavos || 0) / 100).toFixed(2) }];
}));
const aBackend = (form) => Object.fromEntries(Object.entries(form).map(([clave, f]) => [clave, {
    cargoPlan: f.cargoPlan, porcentaje: Number(String(f.porcentaje).replace(",", ".")) || 0,
    fijoCentavos: Math.round((Number(String(f.fijo).replace(",", ".")) || 0) * 100),
}]));
const valido = (f) => {
    const p = Number(String(f.porcentaje).replace(",", "."));
    const x = Number(String(f.fijo).replace(",", "."));
    return p >= 0 && p <= 30 && x >= 0 && x <= 20;
};

export default function Comisiones({ notificar }) {
    const [datos, setDatos] = useState(null);
    const [form, setForm] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);

    const cargar = () => ComisionesCasa593()
        .then((r) => {
            if (!r?.success) return setError(r?.message || "No se pudieron cargar las comisiones");
            setDatos(r); setForm(aFormulario(r.metodos)); setError(null);
        })
        .catch(() => setError("No se pudieron cargar las comisiones"));
    useEffect(() => { cargar(); }, []);

    if (error) return <Alert severity="warning">{error}</Alert>;
    if (!form) return <Typography color="text.secondary">Cargando comisiones...</Typography>;

    const cambiar = (clave, campo, valor) => setForm((f) => ({ ...f, [clave]: { ...f[clave], [campo]: valor } }));
    const todoValido = METODOS.every(({ clave }) => valido(form[clave]));
    const metodosNuevos = aBackend(form);

    const guardar = async () => {
        setGuardando(true);
        try {
            const r = await GuardarComisionesCasa593(metodosNuevos);
            if (r?.success) { notificar("Comisiones guardadas", "success"); setDatos((d) => ({ ...d, metodos: r.metodos })); }
            else notificar(r?.message || "No se pudieron guardar", "warning");
        } catch (err) {
            notificar(err?.response?.status === 403 ? "No tienes permiso" : "No se pudieron guardar", "error");
        } finally { setGuardando(false); }
    };

    return (
        <Box>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Cargos que se suman al precio del paquete según cómo pague el cliente, en el bot de WhatsApp y en "Vender votos".
                El <b>cargo del plan</b> es la tabla por votos de siempre (10 votos $0.36, 30 votos $0.43, 75 votos $0.55, 300 votos $1.01).
                Encima puedes sumar un <b>porcentaje</b> del precio y/o un <b>valor fijo</b>. Solo un administrador puede cambiarlos.
            </Typography>
            {!datos.migracion ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Falta correr en el servidor la migración <b>2026-10-16-casa593-comisiones.sql</b>. Hasta entonces se cobra como siempre.
                </Alert>
            ) : null}
            <Card variant="outlined">
                <CardContent sx={{ overflowX: "auto" }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Método</TableCell>
                                <TableCell>Cargo del plan</TableCell>
                                <TableCell>Porcentaje</TableCell>
                                <TableCell>Valor fijo</TableCell>
                                <TableCell align="right">Ejemplo</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {METODOS.map(({ clave, texto, nota }) => {
                                const f = form[clave];
                                const c = cargosDeMetodo(metodosNuevos, clave, EJEMPLO.precioCentavos, EJEMPLO.cargoPlan);
                                return (
                                    <TableRow key={clave}>
                                        <TableCell>
                                            {texto}
                                            {nota ? <Typography variant="caption" color="text.secondary" display="block">{nota}</Typography> : null}
                                        </TableCell>
                                        <TableCell>
                                            <FormControlLabel control={<Switch size="small" checked={f.cargoPlan} disabled={!datos.migracion}
                                                onChange={(e) => cambiar(clave, "cargoPlan", e.target.checked)} />} label={f.cargoPlan ? "Cobra" : "No cobra"} />
                                        </TableCell>
                                        <TableCell sx={{ minWidth: 120 }}>
                                            <TextField size="small" value={f.porcentaje} disabled={!datos.migracion} error={!valido({ ...f, fijo: 0 })}
                                                onChange={(e) => cambiar(clave, "porcentaje", e.target.value)} inputProps={{ inputMode: "decimal" }}
                                                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
                                        </TableCell>
                                        <TableCell sx={{ minWidth: 120 }}>
                                            <TextField size="small" value={f.fijo} disabled={!datos.migracion} error={!valido({ ...f, porcentaje: 0 })}
                                                onChange={(e) => cambiar(clave, "fijo", e.target.value)} inputProps={{ inputMode: "decimal" }}
                                                InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} />
                                        </TableCell>
                                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                            {dinero((EJEMPLO.precioCentavos + c.total) / 100)}
                                            <Typography variant="caption" color="text.secondary" display="block">cargos {dinero(c.total / 100)}</Typography>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        Ejemplo: {EJEMPLO.texto}. Porcentaje entre 0 y 30; valor fijo entre $0 y $20. Los links ya enviados mantienen su monto.
                    </Typography>
                    <Box mt={2} display="flex" gap={1}>
                        <Button variant="contained" disabled={guardando || !todoValido || !datos.migracion} onClick={guardar}>
                            {guardando ? "Guardando..." : "Guardar comisiones"}
                        </Button>
                        <Button disabled={guardando} onClick={() => setForm(aFormulario(datos.metodos))}>Deshacer</Button>
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}
