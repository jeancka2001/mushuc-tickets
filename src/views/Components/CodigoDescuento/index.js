import React, { useState } from "react"
import { useDispatch } from "react-redux"
import { setToastes } from "StoreRedux/Slice/ToastSlice"
import { InfoDescuentoLink } from "utils/DescuentosEventoQuery"
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag"
import { GuardarDescuentoLinkPublico, ObtenerDescuentoLinkPublico } from "utils/CarritoLocalStorang"

/* Boton pequeno "Código de descuento": el cliente escribe o pega el codigo del evento (el mismo que va dentro del
   link/QR de descuento) y, si es valido para ESTE evento, queda aplicado igual que si hubiera entrado por el link.
   `onCambio` se llama al aplicar o quitar (para que el resumen de precios se vuelva a calcular). */

export const limpiarCodigoEscrito = (v) => String(v ?? "").trim().toUpperCase().replace(/\s+/g, "")

function CodigoDescuento({ codigoEvento, onCambio }) {
  const dispatch = useDispatch()
  const [abierto, setAbierto] = useState(false)
  const [codigo, setCodigo] = useState("")
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState("")
  const [, setVersion] = useState(0)

  // Un descuento que eligio un vendedor a mano (panel interno) no se mezcla con un codigo
  let vendedorEligio = false
  try { vendedorEligio = !!JSON.parse(sessionStorage.getItem("descuentoVentaSel") || "null")?.id } catch (_e) { /* sin datos */ }
  if (vendedorEligio) return null

  const aplicado = ObtenerDescuentoLinkPublico(codigoEvento)

  const aplicar = async () => {
    const cod = limpiarCodigoEscrito(codigo)
    if (!cod) { setError("Escribe tu código de descuento"); return }
    setCargando(true)
    setError("")
    let cedula = ""
    try { cedula = getDatosUsuariosLocalStorag()?.cedula || "" } catch (_e) { /* sin datos */ }
    try {
      const resp = await InfoDescuentoLink(cod, cedula, codigoEvento)
      const info = resp?.data
      if (resp?.success && info?.valido) {
        GuardarDescuentoLinkPublico(info, cod)
        setCodigo("")
        setAbierto(false)
        setVersion((n) => n + 1)
        dispatch(setToastes({
          show: true,
          message: `Código ${cod} aplicado: ${Number(info.porcentaje)}% de descuento. Lo verás detallado al pagar.`,
          color: "bg-success",
          estado: "Descuento aplicado",
        }))
        if (onCambio) onCambio()
      } else {
        setError(info?.motivo || "Código de descuento no válido")
      }
    } catch (e) {
      setError(e?.response?.status === 429
        ? "Demasiados intentos. Espera un minuto e inténtalo de nuevo"
        : "No se pudo validar el código. Inténtalo de nuevo")
    } finally {
      setCargando(false)
    }
  }

  const quitar = () => {
    try {
      sessionStorage.removeItem("descuentoLinkPublico")
      const sel = JSON.parse(sessionStorage.getItem("descuentoVentaSel") || "null")
      if (sel && sel.codigo) sessionStorage.removeItem("descuentoVentaSel")
    } catch (_e) { /* sin datos */ }
    setVersion((n) => n + 1)
    if (onCambio) onCambio()
  }

  if (aplicado) {
    return (
      <div className="mt-2 text-center" style={{ fontSize: "0.85em" }}>
        <span className="text-success">
          🏷️ Código <strong>{aplicado.codigo}</strong> aplicado ({Number(aplicado.porcentaje)}% de descuento)
        </span>{" "}
        <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={quitar}>Quitar</button>
      </div>
    )
  }

  return (
    <div className="mt-2 text-center">
      {!abierto ? (
        <button type="button" className="btn btn-link btn-sm p-0" style={{ fontSize: "0.85em" }} onClick={() => setAbierto(true)}>
          🏷️ Código de descuento
        </button>
      ) : (
        <div className="d-inline-block text-start" style={{ maxWidth: 280, width: "100%" }}>
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control"
              style={{ textTransform: "uppercase" }}
              placeholder="Escribe o pega tu código"
              maxLength={24}
              autoFocus
              value={codigo}
              disabled={cargando}
              onChange={(e) => { setCodigo(e.target.value); setError("") }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); aplicar() } }}
            />
            <button type="button" className="btn btn-success" disabled={cargando} onClick={aplicar}>
              {cargando ? "..." : "Aplicar"}
            </button>
          </div>
          {error && <div className="text-danger mt-1" style={{ fontSize: "0.8em" }}>{error}</div>}
        </div>
      )}
    </div>
  )
}

export default CodigoDescuento
