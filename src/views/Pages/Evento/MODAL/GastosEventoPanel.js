import React, { useCallback, useEffect, useRef, useState } from "react"
import { DescargarComprobante, EliminarGasto, GuardarGasto, ListarGastos } from "utils/GastosQuery"
import { motivoDeError } from "utils/motivoError"
import {
    ASUME, CATEGORIAS, FORMAS_PAGO, descargarGastosExcel, descargarGastosPdf, dinero, hoyEcuador, lineasResumen, totalesGastos,
} from "utils/gastosEvento"

/* Evento > Gastos (al lado de Factura Final, solo admin): boletos, pautas, personal, etc. No cambian la Factura Final ni su
   PDF. netoFactura = neto de la Factura Final despues de comisiones; null mientras carga o si no se pudo calcular. */

const MAX_MB = 4
/* Estilos generales del panel que aqui estorban: button[type="button"] pierde el fondo (por eso los botones fuera del
   formulario no llevan type) y ".card .table td:last-child" es display: block, que descuadra la ultima columna. */
const CELDA = { display: "table-cell" }
const conPeso = (nombre, texto) => (/^(Total|Queda)/.test(nombre) ? <strong>{texto}</strong> : texto)
const nuevo = () => ({ categoria: "", descripcion: "", proveedor: "", valor: "", fecha: hoyEcuador(), asume: "ticketera", pagado: false, forma_pago: "" })

const leerBase64 = (archivo) => new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(lector.result)
    lector.onerror = () => rechazar(new Error("archivo"))
    lector.readAsDataURL(archivo)
})

const Campo = ({ id, titulo, ancho = "col-md-4", children }) => (
    <div className={`${ancho} mb-3`}>
        <label className="form-label" htmlFor={id}>{titulo}</label>
        {children}
    </div>
)

export default function GastosEventoPanel({ codigoEvento, nombreEvento, netoFactura = null }) {
    const [gastos, setGastos] = useState(null) // null = todavia no se pudo leer la lista
    const [cargando, setCargando] = useState(true)
    const [aviso, setAviso] = useState(null)
    const [form, setForm] = useState(null) // null = cerrado
    const [archivo, setArchivo] = useState(null)
    const [ocupado, setOcupado] = useState(false)
    const [porEliminar, setPorEliminar] = useState(null)
    const eventoActual = useRef(codigoEvento)
    eventoActual.current = codigoEvento

    const cargar = useCallback(async () => {
        const deOtro = () => eventoActual.current !== codigoEvento
        setCargando(true)
        try {
            const r = await ListarGastos(codigoEvento)
            if (deOtro()) return
            if (r?.success) setGastos(r.data)
            else setAviso({ ok: false, texto: motivoDeError(r, "No se pudieron leer los gastos.") })
        } catch (e) {
            if (!deOtro()) setAviso({ ok: false, texto: motivoDeError(e, "No se pudieron leer los gastos.") })
        } finally {
            if (!deOtro()) setCargando(false)
        }
    }, [codigoEvento])

    useEffect(() => { setGastos(null); setForm(null); setAviso(null); cargar() }, [cargar])

    const abrir = (gasto) => {
        setForm(gasto ? { ...gasto, valor: Number(gasto.valor).toFixed(2) } : nuevo())
        setArchivo(null)
        setAviso(null)
        setPorEliminar(null)
    }
    const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

    const elegirArchivo = (e) => {
        const a = e.target.files?.[0] || null
        const pesado = a && a.size > MAX_MB * 1024 * 1024
        if (pesado) e.target.value = ""
        setArchivo(pesado ? null : a)
        setAviso(pesado ? { ok: false, texto: `El comprobante pesa demasiado (máximo ${MAX_MB} MB).` } : null)
    }

    // Ejecuta un cambio en el servidor y, si sale bien, vuelve a leer la lista
    const enviar = async (accion, bien, mal) => {
        setOcupado(true)
        setAviso(null)
        try {
            const r = await accion()
            if (!r?.success) { setAviso({ ok: false, texto: motivoDeError(r, mal) }); return }
            setForm(null)
            setPorEliminar(null)
            setAviso({ ok: true, texto: bien })
            await cargar()
        } catch (e) {
            setAviso({ ok: false, texto: motivoDeError(e, mal) })
        } finally {
            setOcupado(false)
        }
    }

    const guardar = (e) => {
        e.preventDefault()
        const valor = String(form.valor).trim().replace(",", ".")
        if (!form.categoria.trim()) return setAviso({ ok: false, texto: "Elige o escribe la categoría del gasto." })
        if (!/^\d+(\.\d{1,2})?$/.test(valor) || !(Number(valor) > 0)) return setAviso({ ok: false, texto: "El valor debe ser un número mayor a 0, por ejemplo 125.50." })
        return enviar(async () => GuardarGasto(codigoEvento, form.id, {
            categoria: form.categoria.trim(), descripcion: form.descripcion, proveedor: form.proveedor, valor, fecha: form.fecha,
            asume: form.asume, pagado: form.pagado, forma_pago: form.pagado ? form.forma_pago : "",
            ...(archivo ? { comprobante: { nombre: archivo.name, datos: await leerBase64(archivo) } } : {}),
            ...(form.quitar_comprobante ? { quitar_comprobante: true } : {}),
        }), form.id ? "Gasto actualizado." : "Gasto añadido.", "No se pudo guardar el gasto. Intenta de nuevo.")
    }

    const eliminar = (id) => enviar(() => EliminarGasto(codigoEvento, id), "Gasto eliminado.", "No se pudo eliminar el gasto.")

    const verComprobante = async (g) => {
        try {
            const enlace = document.createElement("a")
            enlace.href = URL.createObjectURL(await DescargarComprobante(codigoEvento, g.id))
            enlace.download = g.comprobante_nombre
            document.body.appendChild(enlace)
            enlace.click()
            enlace.remove()
            setTimeout(() => URL.revokeObjectURL(enlace.href), 10000)
        } catch (e) {
            setAviso({ ok: false, texto: "No se pudo descargar el comprobante." })
        }
    }

    const exportar = async (funcion) => {
        try {
            await funcion({ gastos, neto: netoFactura, codigo: codigoEvento, evento: nombreEvento })
        } catch (e) {
            setAviso({ ok: false, texto: "No se pudo crear el archivo." })
        }
    }

    const lista = gastos || []
    const categorias = [...new Set([...CATEGORIAS, ...lista.map((g) => g.categoria)])]

    return (
        <div className="card my-3">
            <div className="card-body">
                <div className="d-flex justify-content-between align-items-center flex-wrap">
                    <h4 className="mb-1">Gastos del evento</h4>
                    <div className="d-flex flex-wrap">
                        <button className="btn btn-sm btn-primary m-1" disabled={!gastos || ocupado} onClick={() => abrir(null)}>Añadir gasto</button>
                        <button className="btn btn-sm btn-success m-1" disabled={!lista.length} onClick={() => exportar(descargarGastosExcel)}>Excel</button>
                        <button className="btn btn-sm btn-secondary m-1" disabled={!lista.length} onClick={() => exportar(descargarGastosPdf)}>PDF</button>
                    </div>
                </div>
                <p className="text-muted">Solo lo ven los administradores. No cambia la Factura Final ni su PDF.</p>

                {aviso && <div role="status" className={`alert ${aviso.ok ? "alert-success" : "alert-danger"}`}>{aviso.texto}</div>}

                {form && (
                    <form onSubmit={guardar} className="border rounded p-3 mb-3" aria-label="Gasto">
                        <h5>{form.id ? "Editar gasto" : "Nuevo gasto"}</h5>
                        <div className="row">
                            <Campo id="gasto-categoria" titulo="Categoría (elige o escribe otra)">
                                <input id="gasto-categoria" className="form-control" list="gasto-categorias" maxLength={60} value={form.categoria} onChange={cambiar("categoria")} />
                                <datalist id="gasto-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
                            </Campo>
                            <Campo id="gasto-valor" titulo="Valor total ($)">
                                <input id="gasto-valor" className="form-control" inputMode="decimal" placeholder="0.00" value={form.valor} onChange={cambiar("valor")} />
                            </Campo>
                            <Campo id="gasto-fecha" titulo="Fecha">
                                <input id="gasto-fecha" type="date" className="form-control" required min="2000-01-01" max="2099-12-31" value={form.fecha} onChange={cambiar("fecha")} />
                            </Campo>
                            <Campo id="gasto-descripcion" titulo="Descripción" ancho="col-md-8">
                                <input id="gasto-descripcion" className="form-control" maxLength={300} value={form.descripcion} onChange={cambiar("descripcion")} />
                            </Campo>
                            <Campo id="gasto-proveedor" titulo="Proveedor">
                                <input id="gasto-proveedor" className="form-control" maxLength={120} value={form.proveedor} onChange={cambiar("proveedor")} />
                            </Campo>
                            <Campo id="gasto-asume" titulo="¿Quién lo asume?">
                                <select id="gasto-asume" className="form-control" value={form.asume} onChange={cambiar("asume")}>
                                    <option value="ticketera">Lo asume la ticketera</option>
                                    <option value="organizador">Se cobra al organizador</option>
                                </select>
                            </Campo>
                            <Campo id="gasto-estado" titulo="Estado">
                                <select id="gasto-estado" className="form-control" value={form.pagado ? "1" : "0"} onChange={(e) => setForm({ ...form, pagado: e.target.value === "1" })}>
                                    <option value="0">Pendiente</option>
                                    <option value="1">Pagado</option>
                                </select>
                            </Campo>
                            {form.pagado && (
                                <Campo id="gasto-forma" titulo="Forma de pago">
                                    <select id="gasto-forma" className="form-control" value={form.forma_pago} onChange={cambiar("forma_pago")}>
                                        <option value="">Sin indicar</option>
                                        {FORMAS_PAGO.map((f) => <option key={f} value={f}>{f}</option>)}
                                    </select>
                                </Campo>
                            )}
                            <Campo id="gasto-comprobante" titulo={`Comprobante (opcional: PDF o foto, máximo ${MAX_MB} MB)`} ancho="col-12">
                                <input id="gasto-comprobante" type="file" className="form-control" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={elegirArchivo} />
                                {form.comprobante_nombre && !archivo && (
                                    <label className="mt-2 mb-0 d-block">
                                        <input type="checkbox" checked={!!form.quitar_comprobante} onChange={(e) => setForm({ ...form, quitar_comprobante: e.target.checked })} />{" "}
                                        Quitar el comprobante actual ({form.comprobante_nombre})
                                    </label>
                                )}
                            </Campo>
                        </div>
                        <button type="submit" className="btn btn-primary" disabled={ocupado}>{ocupado ? "Guardando..." : "Guardar gasto"}</button>{" "}
                        <button type="button" className="btn btn-outline-secondary" disabled={ocupado} onClick={() => setForm(null)}>Cancelar</button>
                    </form>
                )}

                {cargando && !gastos && <p className="text-muted">Cargando gastos...</p>}
                {!cargando && !gastos && <button className="btn btn-outline-primary" onClick={() => { setAviso(null); cargar() }}>Volver a intentar</button>}
                {gastos && !lista.length && <p className="text-muted">Este evento todavía no tiene gastos.</p>}

                {lista.length > 0 && (
                    <>
                        <div className="table-responsive">
                            <table className="table table-sm table-bordered">
                                <thead>
                                    <tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Proveedor</th><th>Lo asume</th><th>Estado</th><th className="text-end">Valor</th><th style={CELDA} /></tr>
                                </thead>
                                <tbody>
                                    {lista.map((g) => (
                                        <tr key={g.id}>
                                            <td className="text-nowrap">{g.fecha}</td>
                                            <td>{g.categoria}</td>
                                            <td>{g.descripcion}</td>
                                            <td>{g.proveedor}</td>
                                            <td>{ASUME[g.asume] || g.asume}</td>
                                            <td>{g.pagado ? `Pagado${g.forma_pago ? ` (${g.forma_pago})` : ""}` : "Pendiente"}</td>
                                            <td className="text-end">{dinero(g.valor)}</td>
                                            <td style={{ ...CELDA, minWidth: 150 }}>
                                                {porEliminar === g.id ? (
                                                    <>
                                                        ¿Eliminar?{" "}
                                                        <button className="btn btn-sm btn-danger" disabled={ocupado} onClick={() => eliminar(g.id)}>Sí, eliminar</button>{" "}
                                                        <button className="btn btn-sm btn-outline-secondary" disabled={ocupado} onClick={() => setPorEliminar(null)}>No</button>
                                                    </>
                                                ) : (
                                                    <>
                                                        {g.comprobante_nombre && <><button className="btn btn-sm btn-outline-info" onClick={() => verComprobante(g)}>Comprobante</button>{" "}</>}
                                                        <button className="btn btn-sm btn-outline-primary" disabled={ocupado} onClick={() => abrir(g)}>Editar</button>{" "}
                                                        <button className="btn btn-sm btn-outline-danger" disabled={ocupado} onClick={() => setPorEliminar(g.id)}>Eliminar</button>
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="row">
                            <div className="col-md-6">
                                <h5>Por categoría</h5>
                                <table className="table table-sm"><tbody>
                                    {totalesGastos(lista).categorias.map((c) => (
                                        <tr key={c.categoria}><td>{c.categoria} ({c.cantidad})</td><td className="text-end" style={CELDA}>{dinero(c.total)}</td></tr>
                                    ))}
                                </tbody></table>
                            </div>
                            <div className="col-md-6">
                                <h5>Resumen</h5>
                                <table className="table table-sm"><tbody>
                                    {lineasResumen(lista, netoFactura).map(([nombre, valor]) => (
                                        <tr key={nombre}><td>{conPeso(nombre, nombre)}</td><td className="text-end" style={CELDA}>{conPeso(nombre, dinero(valor))}</td></tr>
                                    ))}
                                </tbody></table>
                                {netoFactura === null && <small className="text-muted">El neto de la Factura Final aparece aquí cuando termina de cargar.</small>}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
