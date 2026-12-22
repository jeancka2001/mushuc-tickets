import React from "react";
import { Routes, Route, useNavigate, Navigate, useLocation } from "react-router-dom";
// react-bootstrap components
import "../assets/css/animate.css";
import "../assets/css/bootstrap.css";
import "../assets/css/premium-admin.css";
import "../assets/css/admin-movil.css";
import Sidebar from "components/Sidebar/Sidebar.js";
import AdminNavbar from "components/Navbars/AdminNavbar.js";
import AdminFooter from "components/Footers/AdminFooter.js";
import FixedPlugin from "components/FixedPlugin/FixedPlugin.js";
import SubcritorNavbar from "components/Navbars/SubcritoNavbar";
import { clienteInfo, estaSesionExpirada } from "utils/DatosUsuarioLocalStorag";
import { useDispatch, useSelector } from "react-redux";
import { setSesionExpirada } from "StoreRedux/Slice/SuscritorSlice";
import SesionExpirada from "views/Components/SesionExpirada";
import routes from "routesub.js"
// dinamically create dashboard routes
//import routes from "routes.js";
//import routes from "routesinicial
//import image1 from "assets/img/full-screen-image-1.jpg";
//import image2 from "assets/img/full-screen-image-2.jpg";
import image3 from "assets/marca/mushuc-logo-blanco.png";
//import image4 from "assets/img/full-screen-image-4.jpg";
import ToastViews from "views/Components/TOAST/toast";
import { useEffect, useMemo } from "react";
import { cargarMisPaginas, filtrarRutas, leerMisPaginas } from "utils/permisosPaginas";
import { cerrarMenuMovil } from "utils/menuMovil";
import NotificacionChats from "components/NotificacionChats";
import { AyudaProvider } from "ayuda/AyudaContexto";
import AyudaContextual from "ayuda/AyudaContextual";
import { RUTAS_AYUDA } from "ayuda/rutasAyuda";

function Admin() {
  let user = clienteInfo()
  const history = useNavigate()
  const ubicacion = useLocation()
  const dispatch = useDispatch()
  const sesionExpiradaFlag = useSelector((state) => state.SuscritorSlice.sesionExpirada)
  const [sidebarImage, setSidebarImage] = React.useState(image3);
  const [sidebarBackground, setSidebarBackground] = React.useState("black");
  // Paginas que ve este usuario (Ajustes > Permisos de paginas). null = las de su rol de siempre.
  const [misPaginas, setMisPaginas] = React.useState(leerMisPaginas);
  const perfil = user ? user.perfil : null
  const rutasVisibles = useMemo(() => filtrarRutas(routes, perfil, misPaginas), [perfil, misPaginas])
  // Si entra a una pagina que no le corresponde (ej. /Inicio y no tiene Inicio), se lo lleva a la primera que si
  const primeraPagina = useMemo(() => {
    const planas = rutasVisibles.flatMap((r) => (r.collapse ? r.views : [r]))
    const primera = planas.find((r) => r.name && r.layout === "/admin" && !String(r.path).includes(":"))
    return primera ? primera.layout + primera.path : null
  }, [rutasVisibles])
  // Menu y rutas: las de sus permisos + la Ayuda (todos la ven; cada uno solo las guias de sus paginas)
  const rutasConAyuda = useMemo(() => [...rutasVisibles, ...RUTAS_AYUDA], [rutasVisibles])
  // rutasVisibles ya viene filtrado por permisos
  const getRoutes = (routes) => {
    return routes.map((prop, key) => {
      if (prop.collapse) {
        return getRoutes(prop.views);
      }
      if (prop.layout === "/admin") {
        const Component = prop.component; // 🧠 Capitalizar para JSX
        return (
          <Route
            path={prop.path}
            key={key}
            element={<Component />}
          />
        );
      }
      return null;
    });
  };

  useEffect(() => {
    //document.addEventListener('DOMContentLoaded', function () {
    const superpuesto = document.getElementById('superpuesto');

    superpuesto.classList.add("d-none")
    if(user==null){
      history("/auth/login", { replace: true })
      return
    }
    // jwtDecode no valida nada, solo lee el payload -- un token vencido se
    // "decodifica" normal (user queda truthy) y antes esto lo dejaba pasar
    // como sesion valida. Con esto se detecta apenas se entra a una pantalla.
    if (estaSesionExpirada()) {
      dispatch(setSesionExpirada(true))
    }
    cargarMisPaginas().then(setMisPaginas)

  }, [])

  // En el telefono, al elegir una opcion del menu este se cierra (antes se quedaba abierto tapando la pagina)
  useEffect(() => {
    cerrarMenuMovil()
  }, [ubicacion.pathname])

  // Chequeo periodico: el JWT dura 2h (LoginAdmin.controller.js) y el
  // usuario puede quedarse trabajando con la pestaña abierta mas que eso --
  // sin esto, recien se enteraria cuando el interceptor de axios agarrara
  // un 401, y varios endpoints del backend ni siquiera lo mandan explicito
  // (dejan pasar el request con datos vacios/incompletos, ver utils/index.js).
  useEffect(() => {
    const intervalo = setInterval(() => {
      if (estaSesionExpirada()) {
        dispatch(setSesionExpirada(true))
      }
    }, 60000)
    return () => clearInterval(intervalo)
  }, [dispatch])

  // user!=null: token existe pero vencio (o el interceptor de axios ya vio
  // un 401) -> pantalla de "sesion expirada". user==null ya redirige solo
  // (efecto de arriba) sin pasar por aca -- ese caso es "nunca hubo sesion",
  // no "se vencio", asi que no le corresponde este mensaje.
  const sesionVencida = user != null && (sesionExpiradaFlag || estaSesionExpirada())

  return (
    <>
      {/* A PROPOSITO se muestra como overlay ENCIMA del panel (no en vez de
          el, con un return temprano) -- la ruta actual sigue montada debajo,
          asi que "Extender sesion" devuelve al usuario exactamente a lo que
          estaba haciendo (formulario, carrito, etc.) en vez de perderlo. */}
      {sesionVencida && <SesionExpirada />}
      {/* Aviso de mensajes nuevos de clientes (chat de la pagina) con boton para abrir la conversacion */}
      {user ? <NotificacionChats /> : null}
      {user ? <div className="wrapper">
        <Sidebar
          routes={rutasConAyuda}
          filtradas
          image={sidebarImage}
          background={sidebarBackground}

        />
        <div className="main-panel">
          <AdminNavbar />
          <div className="content">
            <AyudaProvider rutas={rutasVisibles}>
            <AyudaContextual />
            <Routes>
              {getRoutes(rutasConAyuda)}
              {primeraPagina ? <Route path="*" element={<Navigate to={primeraPagina} replace />} /> : null}
            </Routes>
            </AyudaProvider>
          </div>
          {/*<AdminFooter />*/}
          <div
            className="close-layer"
            onClick={() =>
              document.documentElement.classList.toggle("nav-open")
            }
          />
        </div>
      </div> : ""}
      {/*<FixedPlugin
        setSidebarImageParent={(value) => setSidebarImage(value)}
        sidebarDefaultImage={sidebarImage}
        sidebarImages={[image1, image2, image3, image4]}
        backgroundColors={[
          "black",
          "azure",
          "green",
          "orange",
          "red",
          "purple",
        ]}
        backgroundColor={sidebarBackground}
        setSidebarBackgroundParent={(value) => setSidebarBackground(value)}
      />*/}

    </>
  );
}

export default Admin;
