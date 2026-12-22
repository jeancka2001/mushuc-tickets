import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { ListarPagosPlataforma, GuardarPagoPlataforma } from "utils/ConfiguracionPagosQuery";
import { logWithCallback } from "utilsstile.js/style";
import { Alert, Box, Button, Card, CardContent, Collapse, Switch, TextField, Typography } from "@mui/material";
import ComisionesEventoMetodo from "./ComisionesEventoMetodo";
import { aPorcentaje, aFraccion } from "./porcentaje";

export { aPorcentaje, aFraccion };

/* Comision y encendido de cada metodo de pago de una ticketera que no es Tickets Ecuador (hoy: Mushuc Ticket).
   Son SOLO de esa ticketera: no se hereda ni se muestra nada de la configuracion de Tickets. Lo edita el admin de la
   ticketera y tambien el de Tickets Ecuador (desde su pestana). Las pasarelas son el servicio de pagos de Tickets. */

function FilaMetodo({ fila, plataforma, nombre, onGuardado }) {
    const dispatch = useDispatch();
    const [porcentaje, setPorcentaje] = useState(aPorcentaje(fila.comision_porcentaje));
    const [ocupado, setOcupado] = useState(false);
    const [verEventos, setVerEventos] = useState(false);

    const avisar = (ok, message) => dispatch(setToastes({
        show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error",
    }));

    const guardar = async (parms) => {
        setOcupado(true);
        try {
            const resp = await GuardarPagoPlataforma(fila.metodo, { plataforma, ...parms });
            avisar(!!resp?.success, resp?.message || (resp?.success ? "Guardado" : "No se pudo guardar"));
            if (resp?.success) await onGuardado();
        } catch (err) {
            logWithCallback(err);
            avisar(false, err?.response?.status === 401 || err?.response?.status === 403
                ? "No tienes permiso para cambiar esto (o tu sesión expiró)."
                : "No se pudo guardar (error de conexión).");
        } finally {
            setOcupado(false);
        }
    };

    const guardarPorcentaje = () => {
        const fraccion = aFraccion(porcentaje);
        if (fraccion === null) {
            avisar(false, "Escribe un porcentaje entre 0 y 100");
            return;
        }
        guardar({ comision_porcentaje: fraccion });
    };

    const cambio = aFraccion(porcentaje) !== Number(fila.comision_porcentaje);

    return (
        <Box py={1.25} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
            <Box display="flex" flexWrap="wrap" alignItems="center" gap={1.5}>
                <Typography fontWeight={600} sx={{ minWidth: 150, flex: "1 1 150px" }}>{fila.metodo}</Typography>
                <Box display="flex" alignItems="center" gap={0.5}>
                    <Switch checked={!!fila.activo} disabled={ocupado} onChange={(e) => guardar({ activo: e.target.checked })}
                        inputProps={{ "aria-label": `${fila.metodo} activo en ${nombre}` }} />
                    <Typography variant="body2" sx={{ minWidth: 72 }}>{fila.activo ? "Activo" : "Apagado"}</Typography>
                </Box>
                <TextField size="small" label="Comisión %" value={porcentaje} disabled={ocupado}
                    onChange={(e) => setPorcentaje(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") guardarPorcentaje(); }}
                    inputProps={{ inputMode: "decimal" }} sx={{ width: 120 }} />
                <Button size="small" variant="contained" disabled={ocupado || !cambio} onClick={guardarPorcentaje}>Guardar</Button>
                <Button size="small" onClick={() => setVerEventos((v) => !v)} aria-expanded={verEventos}>
                    {verEventos ? "Ocultar % por evento" : "% por evento"}
                </Button>
            </Box>
            <Collapse in={verEventos} timeout="auto" unmountOnExit>
                <ComisionesEventoMetodo metodo={fila.metodo} plataforma={plataforma} />
            </Collapse>
        </Box>
    );
}

export default function PagosPorTicketera({ plataforma }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");

    const cargar = async () => {
        try {
            const resp = await ListarPagosPlataforma(plataforma);
            if (resp?.success) {
                setDatos(resp);
                setError("");
            } else {
                setError(resp?.message || "No se pudo cargar");
            }
        } catch (err) {
            logWithCallback(err);
            setError(err?.response?.status === 401 || err?.response?.status === 403
                ? "No tienes permiso para ver esto (o tu sesión expiró: cierra sesión y vuelve a entrar)."
                : "No se pudo cargar (error de conexión).");
        }
    };

    useEffect(() => { setDatos(null); cargar(); }, [plataforma]);

    if (error) return <Alert severity="warning">{error}</Alert>;
    if (!datos) return <Typography color="text.secondary">Cargando...</Typography>;

    const nombre = datos.nombre || plataforma;
    return (
        <Card sx={{ mb: 3 }}>
            <CardContent>
                <Typography variant="h6">Métodos de pago de {nombre}</Typography>
                <Typography variant="body2" color="text.secondary" mb={0.5}>
                    La comisión se suma al total que paga el cliente según el método que elija. Un evento puede tener su
                    propio % (botón "% por evento").
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={1}>
                    Servicio de pagos prestado por Tickets Ecuador.
                </Typography>
                {datos.tabla_lista === false && (
                    <Alert severity="warning" sx={{ mb: 1 }}>
                        {datos.message || "Falta correr la migración 2026-12-22-pagos-por-plataforma.sql"}
                    </Alert>
                )}
                {datos.data.map((fila) => (
                    // la clave lleva el % guardado: al guardar, la fila arranca de nuevo con el valor del servidor
                    <FilaMetodo key={`${fila.metodo}-${fila.comision_porcentaje}`} fila={fila} plataforma={datos.plataforma} nombre={nombre} onGuardado={cargar} />
                ))}
            </CardContent>
        </Card>
    );
}
