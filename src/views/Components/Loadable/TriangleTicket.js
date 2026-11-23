import logo from "assets/img/iso-t-ickets.png"

/* Indicador de carga con forma de ticket (el ícono de T-ickets), en lugar del triángulo verde de react-loader-spinner.
   Recibe las mismas propiedades que <Triangle> (height, width, visible, ariaLabel, wrapperStyle, wrapperClass) para poder cambiar solo la línea de import.
   Estilos: assets/css/premium-avisos.css (.tk-ticket-loader). */
export function Triangle({ height = 80, width, visible = true, ariaLabel = "Cargando", wrapperStyle, wrapperClass }) {
    if (visible === false) return null
    const lado = Math.max(Number(height) || Number(width) || 80, 56)
    return (
        <div className={`tk-ticket-loader ${wrapperClass || ""}`} style={{ width: lado, height: lado, ...(wrapperStyle || {}) }} role="status" aria-label={ariaLabel}>
            <img src={logo} alt="" />
        </div>
    )
}

export default Triangle
