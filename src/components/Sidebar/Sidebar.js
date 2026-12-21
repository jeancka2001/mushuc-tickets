import { MARCA } from "marca";
import React from "react";
import { Link, useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { EVENTO_PENDIENTES } from "utils/ChatsQuery";
import {
  Collapse,
  Nav,
} from "react-bootstrap";

/* Insignia con el número de chats que esperan respuesta (lo publica NotificacionChats cada pocos segundos) */
function InsigniaChats() {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    const alCambiar = (e) => setN(Number((e.detail && e.detail.sin_responder) || 0));
    window.addEventListener(EVENTO_PENDIENTES, alCambiar);
    return () => window.removeEventListener(EVENTO_PENDIENTES, alCambiar);
  }, []);
  return n > 0 ? <span className="tk-insignia-chats" title={`${n} chat(s) esperando respuesta`}>{n > 99 ? "99+" : n}</span> : null;
}

// Admin o super_admin de Tickets Ecuador (los usuarios de Mushuc traen plataforma "mushuc" en su sesion)
export const esDuenoTickets = (user) => !!user && ["admin", "super_admin"].includes(String(user.perfil || "").trim().toLowerCase())
  && String(user.plataforma || "tickets").trim().toLowerCase() === "tickets"

function Sidebar({ routes, image, background, filtradas }) {
  let user = clienteInfo()
  let location = useLocation();
  const [userCollapseState, setUserCollapseState] = React.useState(false);
  const [state, setState] = React.useState({});
  React.useEffect(() => {
    setState(getCollapseStates(routes));
  }, []);
  const getCollapseStates = (routes) => {
    let initialState = {};
    routes.map((prop, key) => {
      if (prop.collapse) {
        initialState = {
          [prop.state]: getCollapseInitialState(prop.views),
          ...getCollapseStates(prop.views),
          ...initialState
        };
      }
      return null;
    });
    return initialState;
  };
  const getCollapseInitialState = (routes) => {
    for (let i = 0; i < routes.length; i++) {
      if (routes[i].collapse && getCollapseInitialState(routes[i].views)) {
        return true;
      } else if (location.pathname === routes[i].layout + routes[i].path) {
        return true;
      }
    }
    return false;
  };
  const createLinks = (routes) => {
    return routes.map((prop, key) => {

      // "oculta": la ruta existe pero no aparece en el menu (QR Viewer y Preregistros en Mushuc Ticket)
      if (prop.name == null || prop.oculta) {
        return null
      }
      // "soloDueno": configuracion compartida con Tickets Ecuador (credenciales de pago). Solo la ve el admin de Tickets
      // que entra a este panel; los usuarios de Mushuc no (el backend tambien se lo cierra).
      if (prop.soloDueno && !esDuenoTickets(user)) {
        return null
      }
      // Con "filtradas" las rutas ya vienen filtradas por Permisos de paginas (layouts/Admin.js)
      if (!filtradas && prop.permiso != null && prop.permiso.every(e => e != user.perfil)) {
        return null

      }
      if (prop.redirect) {
        return null;
      }
      if (prop.collapse) {
        var st = {};
        st[prop["state"]] = !state[prop.state];
        return (
          <Nav.Item
            className={getCollapseInitialState(prop.views) ? "active" : ""}
            as="li"
            key={key}
          >
            <Nav.Link
              className={state[prop.state] ? "collapsed" : ""}
              data-toggle="collapse"
              onClick={(e) => {
                e.preventDefault();
                setState({ ...state, ...st });
              }}
              aria-expanded={state[prop.state]}
            >
              <i className={prop.icon}></i>
              <p>
                {prop.name}
                {/* Chats esta dentro de un grupo: el contador de chats esperando se ve tambien con el grupo cerrado */}
                {!state[prop.state] && prop.views.some((v) => v.path === "/Chats") ? <InsigniaChats /> : null}
                <b className="caret"></b>
              </p>
            </Nav.Link>
            <Collapse in={state[prop.state]}>
              <div>
                <Nav as="ul">{createLinks(prop.views)}</Nav>
              </div>
            </Collapse>
          </Nav.Item>
        );
      }
      return (
        <Nav.Item
          className={activeRoute(prop.layout + prop.path)}
          key={key}
          as="li"
        >
          <Nav.Link to={prop.layout + prop.path} as={Link}>
            {prop.icon ? (
              <>
                <i className={prop.icon} />
                <p>{prop.name}{prop.path === "/Chats" ? <InsigniaChats /> : null}</p>
              </>
            ) : (
              <>
                <span className="sidebar-mini">{prop.mini}</span>
                <span className="sidebar-normal">{prop.name}</span>
              </>
            )}
          </Nav.Link>
        </Nav.Item>
      );
    });
  };
  // verifies if routeName is the one active (in browser input)
  const activeRoute = (routeName) => {
    return location.pathname === routeName ? "active" : "";
  };
  return (
    <>
      <div className="sidebar" data-color={background} data-image={image}>
        <div className="sidebar-wrapper">
          <div className="logo">
            <a
              className="simple-text logo-mini nav-link"
              href="/admin/inicio"
            >
              <div className="logo-img">
                {/*<img
                  src={require("assets/img/logo.svg").default}
                  alt="react-logo"
                />/*/}
              </div>
            </a>
            <a
              className="simple-text logo-normal nav-link"
              href="/admin/inicio"
            >
              <img src={MARCA.logoFondoOscuro} className="img-fluid" style={{ height: '50px' }} alt="" />
            </a>
          </div>
          <div className="user">
            <div className="photo">
            </div>
            <div className="info">
              <a
                className={userCollapseState ? "collapsed nav-link px-1" : " nav-link  px-1"}
                data-toggle="collapse"
                href="#pablo"
                onClick={(e) => {
                  e.preventDefault();
                  setUserCollapseState(!userCollapseState);
                }}
                aria-expanded={userCollapseState}
              >
                <span>
                  {user.username} <b className="caret"></b>
                </span>
              </a>
              <Collapse id="collapseExample" in={userCollapseState}>
                <div>
                  <Nav as="ul">
                    <li>
                      <a
                        className="profile-dropdown"
                        href="user-page"

                      >
                        <span className="sidebar-mini">MD</span>
                        <span className="sidebar-normal">Mis Datos</span>
                      </a>
                    </li>
                    <li>
                      <a
                        className="profile-dropdown"
                        href="#pablo"
                        onClick={(e) => e.preventDefault()}
                      >
                        <span className="sidebar-mini">EP</span>
                        <span className="sidebar-normal">Edit Profile</span>
                      </a>
                    </li>
                    <li>
                      <a
                        className="profile-dropdown"
                        href="#pablo"
                        onClick={(e) => e.preventDefault()}
                      >
                        <span className="sidebar-mini">S</span>
                        <span className="sidebar-normal">Settings</span>
                      </a>
                    </li>
                  </Nav>
                </div>
              </Collapse>
            </div>
          </div>
          <Nav as="ul">{createLinks(routes)}</Nav>
        </div>
        <div
          className="sidebar-background"
        ></div>
      </div>
    </>
  );
}

let linkPropTypes = {
  path: PropTypes.string,
  layout: PropTypes.string,
  name: PropTypes.string,
  component: PropTypes.oneOfType([PropTypes.func, PropTypes.element])
};

Sidebar.defaultProps = {
  image: "",
  background: "black",
  routes: []
};

Sidebar.propTypes = {
  image: PropTypes.string,
  background: PropTypes.oneOf([
    "black",
    "azure",
    "green",
    "orange",
    "red",
    "purple"
  ]),
  routes: PropTypes.arrayOf(
    PropTypes.oneOfType([
      PropTypes.shape({
        ...linkPropTypes,
        icon: PropTypes.string
      }),
      PropTypes.shape({
        collapse: true,
        path: PropTypes.string,
        name: PropTypes.string,
        state: PropTypes.string,
        icon: PropTypes.string,
        views: PropTypes.shape({
          ...linkPropTypes,
          mini: PropTypes.string
        })
      })
    ])
  )
};

export default Sidebar;
