import React, { useEffect, useState } from "react";
import { Alert, Button, Typography } from "@mui/material";
import { AxioBoleteria } from "utils/index";
import { cabecerasSesion } from "utils/BoletosFisicosQuery";

/* Revisa si algun codigo de los boletos fisicos subidos es igual al QR digital de un asiento (o si un QR digital esta en
   varios asientos). Los asientos LIBRES que chocan se arreglan solos (se les cambia el QR digital); los reservados, por pagar
   o vendidos NO se tocan: se listan para decidir con el comprador (cambiar su QR digital deja viejo el PDF que ya tiene). */

export const TEXTO_SITUACION = {
    vendido: "Vendido", por_pagar: "Reservado (por pagar)", en_carrito: "En un carrito", ocupado: "Ocupado (impreso/asignado)", libre: "Libre",
}

export const textoConflicto = (c) => (c.tipo === "digital_repetido"
    ? `El QR digital ${c.codigo} está en más de un asiento`
    : `El código físico ${c.codigo} (${c.seccion || "sin sección"}) es el QR digital de otro asiento`)

export default function CodigosRepetidosPanel({ codigoEvento, resultadoInicial, version }) {
    const [res, setRes] = useState(resultadoInicial || null)
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState("")

    useEffect(() => { setRes(resultadoInicial || null) }, [resultadoInicial, version])

    const llamar = async (resolver) => {
        setCargando(true)
        setError("")
        try {
            const { data } = resolver
                ? await AxioBoleteria.post("api/v1/boletos_fisicos/conflictos/resolver", { codigoEvento }, { headers: cabecerasSesion() })
                : await AxioBoleteria.get("api/v1/boletos_fisicos/conflictos", { params: { codigoEvento }, headers: cabecerasSesion() })
            if (data?.success) setRes(data.data)
            else setError(data?.message || "No se pudieron revisar los códigos")
        } catch (e) {
            setError(e?.response?.data?.message || "No se pudieron revisar los códigos")
        } finally {
            setCargando(false)
        }
    }

    return (
        <div className="mt-3">
            <Typography variant="subtitle1" className="mb-1">Códigos repetidos</Typography>
            <Typography variant="body2" color="text.secondary" className="mb-2">
                Revisa, solo en este evento, si un código de los boletos físicos es igual al QR digital de algún asiento o si dos asientos comparten el mismo QR. Si el asiento está libre, se le cambia el QR digital.
            </Typography>
            <div className="d-flex gap-2 mb-2">
                <Button variant="outlined" size="small" disabled={cargando} onClick={() => llamar(false)}>Revisar</Button>
                <Button variant="outlined" size="small" disabled={cargando} onClick={() => llamar(true)}>Revisar y cambiar el QR de los libres</Button>
            </div>
            {error ? <Alert severity="error" className="mb-2">{error}</Alert> : null}
            {res ? (
                <>
                    {res.resueltos_libres > 0 ? (
                        <Alert severity="success" className="mb-2">
                            {res.resueltos_libres} asiento(s) libre(s) tenían un QR repetido y se les cambió. Vuelve a descargar los códigos para los escáneres.
                        </Alert>
                    ) : null}
                    {res.pendientes > 0 ? (
                        <Alert severity="warning" className="mb-2">
                            {res.pendientes} código(s) repetido(s) en asientos que ya no están libres: no se cambiaron. Revisa cada uno (cambiar el QR digital de un
                            asiento vendido deja distinto al PDF que ya recibió el cliente).
                        </Alert>
                    ) : res.resueltos_libres === 0 ? (
                        <Alert severity="success" className="mb-2">No hay códigos repetidos con los asientos.</Alert>
                    ) : null}
                    {res.pendientes > 0 ? (
                        <div className="table-responsive mb-2" style={{ maxHeight: 280, overflowY: "auto" }}>
                            <table className="table table-sm table-striped">
                                <thead><tr><th>Qué pasa</th><th>Localidad</th><th>Asiento</th><th>Estado</th><th>Compra</th><th>Cliente</th></tr></thead>
                                <tbody>
                                    {res.lista.map((c, i) => (
                                        <tr key={i}>
                                            <td>{textoConflicto(c)}</td><td>{c.localidad}</td><td>{c.asiento}</td>
                                            <td>{TEXTO_SITUACION[c.situacion] || c.estado}</td><td>{c.compra ?? ""}</td><td>{c.cliente ?? ""}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {res.pendientes > res.lista.length ? <small>Mostrando {res.lista.length} de {res.pendientes}.</small> : null}
                        </div>
                    ) : null}
                    {res.fisico_en_varias_secciones > 0 ? (
                        <Alert severity="info" className="mb-2">
                            {res.fisico_en_varias_secciones} código(s) físico(s) están repetidos en varias secciones (ej. {res.lista_fisico_en_varias_secciones.slice(0, 3).map((f) => f.codigo).join(", ")}).
                            Es válido si son secciones distintas, pero al vender dos con el mismo código el segundo será rechazado.
                        </Alert>
                    ) : null}
                </>
            ) : null}
        </div>
    )
}
