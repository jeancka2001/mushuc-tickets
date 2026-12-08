import logo from "assets/marca/mushuc-circulo.png"

/* Pantalla / bloque de carga con el logo de Mushuc Ticket (PNG con fondo transparente). Solo aspecto: no hace ninguna llamada.
   pagina = true -> cubre la pantalla con un velo suave (para cargas de página completa); false -> un bloque centrado dentro del contenido. */
export default function CargandoLogo({ pagina = false, texto = "Cargando" }) {
    return (
        <div className={`tk-cargando${pagina ? " tk-cargando-pagina" : ""}`} role="status" aria-live="polite">
            <div className="tk-cargando-logo">
                <img src={logo} alt="" />
            </div>
            {texto ? <span className="tk-cargando-texto">{texto}</span> : null}
        </div>
    )
}
