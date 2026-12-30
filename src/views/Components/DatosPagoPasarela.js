import { useCallback, useEffect, useState } from "react"
import { datosPagoCompra } from "utils/pagos/Queripagos"

/* Aprobar > detalle de la compra > "Datos del pago" de Deuna y PagoPlux (como los de tarjeta que se veian con Pagomedios).
   Muestra lo que la pasarela envio en su aviso (webhook) y, con "Consultar a ...", lo que responde en este momento.
   Compara el nombre y la cedula de quien pago con los del cliente, y el monto con el total de la compra. */

const dinero = (v) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : null
}
const palabras = (t) => String(t || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^A-Z]+/).filter((p) => p.length > 1)

// Cuantas palabras del nombre de quien pago estan en el nombre del cliente (igual que el "TC propio" de Pagomedios)
export function compararNombres(pagador, cliente) {
    const dePago = palabras(pagador)
    const delCliente = new Set(palabras(cliente))
    if (!dePago.length || !delCliente.size) return null
    const iguales = dePago.filter((p) => delCliente.has(p)).length
    if (iguales === dePago.length || iguales >= 3) return { clase: "success", texto: "Mismo nombre del cliente" }
    if (iguales >= 1) return { clase: "warning", texto: iguales === 1 ? "Solo coincide un nombre" : "Coincide en parte" }
    return { clase: "danger", texto: "Pagó otra persona" }
}

const ESTADOS_OK = ["SUCCESS", "APPROVED", "PAGADO", "PAID", "COMPLETED"]
const ESTADO_TEXTO = {
    SUCCESS: "Pagado", APPROVED: "Aprobado", PAGADO: "Pagado", PENDING: "En proceso", REVERSED: "Devuelto al cliente",
    REVERSED_FAILED: "Devolución fallida", NOT_FOUND: "Sin pago", RECHAZADO: "Rechazado", PENDIENTE: "Pendiente",
}

function Marca({ ok, si, no }) {
    if (ok === null || ok === undefined) return null
    return <span className={"label ms-1 " + (ok ? "label-success" : "label-danger")}>{ok ? si : no}</span>
}

function Fila({ titulo, children }) {
    if (children === null || children === undefined || children === "" || children === false) return null
    return (
        <tr>
            <th className="fw-normal text-muted pe-2 py-1 align-top" style={{ whiteSpace: "nowrap" }}>{titulo}</th>
            <td className="py-1 text-break">{children}</td>
        </tr>
    )
}

function Detalle({ d, proveedor, nombreCliente }) {
    const estado = String(d.estado || "").toUpperCase()
    const nombre = compararNombres(d.pagador, nombreCliente)
    return (
        <table className="table table-sm table-borderless mb-0 small">
            <tbody>
                <Fila titulo="Estado">
                    {d.estado ? <span className={"label " + (ESTADOS_OK.includes(estado) ? "label-success" : "label-warning")}>
                        {ESTADO_TEXTO[estado] || d.estado}</span> : null}
                </Fila>
                <Fila titulo="Monto">
                    {dinero(d.monto) ? <>{dinero(d.monto)}{d.moneda && d.moneda !== "USD" ? ` ${d.moneda}` : ""}
                        <Marca ok={d.coincide?.monto} si="Cubre el total" no="Menor al total" /></> : null}
                </Fila>
                <Fila titulo={proveedor === "Deuna" ? "Pagó" : "Titular"}>
                    {d.pagador ? <>{d.pagador}{nombre ? <span className={"label ms-1 label-" + nombre.clase}>{nombre.texto}</span> : null}</> : null}
                </Fila>
                <Fila titulo="Cédula de quien pagó">
                    {d.identificacion ? <>{d.identificacion}<Marca ok={d.coincide?.cedula} si="Es la del cliente" no="Otra cédula" /></> : null}
                </Fila>
                <Fila titulo="Tarjeta">{[d.tipoTarjeta, d.tarjeta].filter(Boolean).join(" · ") || null}</Fila>
                <Fila titulo="Banco emisor">{d.emisor}</Fila>
                <Fila titulo="Tipo de pago">{d.tipoPago}</Fila>
                <Fila titulo="Autorización">{d.autorizacion}</Fila>
                <Fila titulo="N° de comprobante">{d.comprobante}</Fila>
                <Fila titulo="Transacción">{d.transaccion}</Fila>
                <Fila titulo="Referencia">{d.referencia}</Fila>
                <Fila titulo="Fecha del pago">{d.fecha}</Fila>
                <Fila titulo="Sucursal / caja">{[d.sucursal, d.caja].filter(Boolean).join(" / ") || null}</Fila>
                <Fila titulo="Descripción">{d.descripcion}</Fila>
                {(d.otros || []).map((o) => <Fila key={o.campo} titulo={o.campo}>{o.valor}</Fila>)}
            </tbody>
        </table>
    )
}

export default function DatosPagoPasarela({ compra, nombreCliente }) {
    const [datos, setDatos] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [consultando, setConsultando] = useState(false)
    const id = compra?.id

    const cargar = useCallback(async (consultar = false) => {
        if (!id) return
        if (consultar) setConsultando(true)
        else setCargando(true)
        const r = await datosPagoCompra(id, consultar)
        // Si falla la consulta se conservan los datos del aviso y solo se muestra el error
        setDatos((prev) => (consultar && !r?.success && prev?.success
            ? { ...prev, consulta: { consultado: false, mensaje: r?.message } } : r))
        setCargando(false)
        setConsultando(false)
    }, [id])

    useEffect(() => { cargar(false) }, [cargar])

    if (!id) return null
    if (cargando) return <p className="text-muted small mb-0">Cargando datos del pago…</p>
    if (!datos?.success) return <p className="text-muted small mb-0">{datos?.message || "No se pudieron leer los datos del pago."}</p>

    const { proveedor, guardados = [], consulta } = datos
    return (
        <div className="text-start">
            <strong className="text-inverse d-block mb-1">Datos del pago · {proveedor}</strong>
            {guardados.length ? guardados.map((g, i) => (
                <div key={"g" + i} className="mb-2">
                    <small className="text-muted">Aviso enviado por {proveedor}{guardados.length > 1 ? ` (${i + 1})` : ""}</small>
                    <Detalle d={g} proveedor={proveedor} nombreCliente={nombreCliente} />
                </div>
            )) : <p className="small text-muted mb-2">{proveedor} no envió el aviso de este pago (o no se guardó).</p>}

            {consulta ? (
                <div className="mb-2">
                    <small className="text-muted">Consulta a {proveedor} ahora</small>
                    {consulta.consultado && consulta.estado !== "NOT_FOUND" ? <Detalle d={consulta} proveedor={proveedor} nombreCliente={nombreCliente} />
                        : <p className="small mb-0 text-danger">{consulta.limitado
                            ? `${proveedor} solo admite 3 consultas por minuto: intenta en ${consulta.esperar || 60} segundos.`
                            : consulta.mensaje || `No se pudo consultar a ${proveedor}.`}</p>}
                </div>
            ) : null}

            <button type="button" className="btn btn-default btn-sm" disabled={consultando} onClick={() => cargar(true)}>
                <i className="fa fa-refresh"></i> {consultando ? "Consultando…" : `Consultar a ${proveedor}`}
            </button>
        </div>
    )
}
