import React from 'react';
import { useSelector } from 'react-redux';
import { abrirPreferenciasCookies, URL_POLITICA_PRIVACIDAD } from 'views/Components/Cookies';
import { MARCA, linkWhatsapp } from 'marca';
import logoTicketsEcuador from 'assets/marca/tickets-ecuador-web.png';
import './footerMushuc.css';

/* Pie de pagina de Mushuc Ticket (mismo estilo que mushucticket.com).
   Los datos de contacto salen de src/marca.js (por ahora son de ejemplo). */
const redes = [
    { nombre: 'Facebook', icono: 'bi bi-facebook', url: MARCA.redes.facebook },
    { nombre: 'Instagram', icono: 'bi bi-instagram', url: MARCA.redes.instagram },
    { nombre: 'TikTok', icono: 'bi bi-tiktok', url: MARCA.redes.tiktok },
    { nombre: 'YouTube', icono: 'bi bi-youtube', url: MARCA.redes.youtube },
].filter(r => r.url && r.url !== '#'); // sin cuenta todavia ("#") = no se muestra

export default function Footer() {
    const datos = useSelector(state => state.SuscritorSlice)
    const anio = new Date().getFullYear()
    return (
        <footer className="footer-fluid footer-mushuc">
            <div className="footer-mushuc__contenido">
                <div className="footer-mushuc__marca">
                    <img src={MARCA.logoFondoOscuro} alt={MARCA.nombre} className="footer-mushuc__logo" />
                    <p className="footer-mushuc__lema">{MARCA.lema}</p>
                    <div className="footer-mushuc__redes">
                        {redes.map(r => (
                            <a key={r.nombre} href={r.url} target="_blank" rel="noopener noreferrer" aria-label={r.nombre}>
                                <i className={r.icono} aria-hidden="true"></i>
                            </a>
                        ))}
                    </div>
                </div>

                <div className="footer-mushuc__col">
                    <h6>Ubicación</h6>
                    <p>{MARCA.direccion.map((linea, i) => <React.Fragment key={i}>{linea}<br /></React.Fragment>)}</p>
                    <a className="footer-mushuc__mapa" href={MARCA.mapa} target="_blank" rel="noopener noreferrer">Ver en el mapa ↗</a>
                </div>

                <div className="footer-mushuc__col">
                    <h6>Habla con nosotros</h6>
                    <a href={linkWhatsapp('Me interesa comprar, vengo desde la página web.')} target="_blank" rel="noopener noreferrer">
                        <i className="bi bi-whatsapp" aria-hidden="true"></i> {MARCA.whatsappVisible}
                    </a>
                    <a href={`mailto:${MARCA.correoVentas}?Subject=${encodeURIComponent('Comunícate con nosotros - ' + MARCA.nombre)}`}>
                        <i className="bi bi-envelope" aria-hidden="true"></i> {MARCA.correoVentas}
                    </a>
                    <a href="#!" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent("tk-abrir-soporte")) }}>
                        <i className="bi bi-life-preserver" aria-hidden="true"></i> Soporte y mis tickets
                    </a>
                    <a href={`mailto:${MARCA.correoInfo}?Subject=Reclamo`}>
                        <i className="bi bi-chat-square-text" aria-hidden="true"></i> Reclamos
                    </a>
                </div>

                <div className="footer-mushuc__col">
                    <h6>Enlaces</h6>
                    <a href="#!" data-toggle="modal" data-target="#terminosModalModal">Términos y condiciones</a>
                    <a href={URL_POLITICA_PRIVACIDAD} target="_blank" rel="noopener noreferrer">Política de privacidad</a>
                    <a href="#!" data-toggle="modal" data-target="#cookiesModal">Política de cookies</a>
                    <a href="#!" data-toggle="modal" data-target="#reembolsosModal">Política de reembolsos</a>
                    <a href="#!" onClick={(e) => { e.preventDefault(); abrirPreferenciasCookies(); }}>Configurar cookies</a>
                    {datos.login ? (
                        <a href="#!">{datos.subscritor.enable == 1 ? "Cancelar suscripción" : "Habilitar suscripción"}</a>
                    ) : null}
                </div>
            </div>

            <p className="footer-mushuc__aviso">
                Al permanecer en esta página, usted acepta nuestros{' '}
                <a href="#!" data-toggle="modal" data-target="#terminosModalModal">Términos y condiciones</a>.
            </p>
            <a className="footer-mushuc__operador" href={MARCA.operador.url} target="_blank" rel="noopener noreferrer">
                <span>Plataforma de boletería operada por</span>
                <img src={logoTicketsEcuador} alt={MARCA.operador.nombre} />
            </a>
            <div className="footer-mushuc__base">
                <span>© {anio} {MARCA.nombreMayus}</span>
                <span>{MARCA.evento.toUpperCase()}</span>
            </div>
        </footer>
    );
}
