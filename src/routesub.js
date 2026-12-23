import { lazy } from "react";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import Loadable from "views/Components/Loadable/index";

const Dashboard = Loadable(lazy(() => import("views/Dashboard.js")));
const Ticket = Loadable(lazy(() => import("views/Pages/Tickets.js")));
const Ventas = Loadable(lazy(() => import("views/Pages/VenderTiket.js")));
const Espacios = Loadable(lazy(() => import("views/Pages/Espacios")));
const Eventos = Loadable(lazy(() => import("views/Pages/Evento")));
const EventoEspecifico = Loadable(lazy(() => import("views/Pages/Evento/MODAL/Evetoespecifico")));
const Reactabla = Loadable(lazy(() => import("views/Pages/Susbcritorpage/Tickes.js")));
const SuscritorViews = Loadable(lazy(() => import("views/Pages/Suscriptores")));
const UsersView = Loadable(lazy(() => import("views/Pages/Usuarios")));
const SuscritoridView = Loadable(lazy(() => import("views/Pages/Suscriptores/Suscritorid")));
const UseridView = Loadable(lazy(() => import("views/Pages/Usuarios/Usuarioid")));
const Viesvg = Loadable(lazy(() => import("views/Pages/Svgviewa")));
const EsquemaViews = Loadable(lazy(() => import("views/Pages/Esquemas")));
const NoticiasJs = Loadable(lazy(() => import("views/Pages/Noticias.js")));
const AprobarView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Aprobar")));
const AprobarViewid = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Aprobar/Aprobobarid")));
const EmitirboView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Emitir")));
const DetalleCompraView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Aprobar/Detalleregistro")));
const InformeView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Aprobar/Informeventa")));
const ReportePorUsuarioView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/ReportePorUsuario")));
const ReporteComisionesView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/ReporteComisiones")));
const VentasSinRegistroView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/VentasSinRegistro")));
const MiReporteView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/MiReporte")));
const ComprobantesPagoView = Loadable(lazy(() => import("views/Pages/VenderTiket.js/ComprobantesPago")));
const ConsolidacionView = Loadable(lazy(() => import("views/Pages/Consolidados/index.js")));
const OCRApiViews = Loadable(lazy(() => import("views/Pages/Autorizacion/OCRapi")));
const ListarLogs = Loadable(lazy(() => import("views/Pages/Infolog")));
const Ventasnuevas = Loadable(lazy(() => import("views/Pages/VenderTiket.js/Ventas/index")))
const EventoStand= Loadable(lazy(() => import("views/Pages/Evento/EventoStand")));
const QrViewer = Loadable(lazy(() => import("views/Pages/QrViewer")));
const PreregistrosView = Loadable(lazy(() => import("views/Pages/Preregistros")));
const ApiTokensView = Loadable(lazy(() => import("views/Pages/ApiTokens")));
const ConfiguracionPagosView = Loadable(lazy(() => import("views/Pages/ConfiguracionPagos")));
const WebhookLogsView = Loadable(lazy(() => import("views/Pages/WebhookLogs")));
// Mushuc Ticket: La Casa 593 comentada (es de Tickets Ecuador). El codigo sigue en views/Pages/Casa593.
// const Casa593View = Loadable(lazy(() => import("views/Pages/Casa593")));
const TicketsImpresionView = Loadable(lazy(() => import("views/Pages/TicketsImpresion")));
const EditorBoletoView = Loadable(lazy(() => import("views/Pages/TicketsImpresion/Editor")));
const ImprimirBoletosView = Loadable(lazy(() => import("views/Pages/TicketsImpresion/Imprimir")));
const SorteoListaView = Loadable(lazy(() => import("views/Pages/Sorteo")));
const SorteoDetalleView = Loadable(lazy(() => import("views/Pages/Sorteo/Detalle")));
const CorreosMasivosView = Loadable(lazy(() => import("views/Pages/CorreosMasivos")));
const DevolucionesListaView = Loadable(lazy(() => import("views/Pages/Devoluciones")));
const SoporteView = Loadable(lazy(() => import("views/Pages/Soporte")));
const ChatsView = Loadable(lazy(() => import("views/Pages/Chats")));
const DevolucionesDetalleView = Loadable(lazy(() => import("views/Pages/Devoluciones/Detalle")));
const PermisosPaginasView = Loadable(lazy(() => import("views/Pages/PermisosPaginas")));
const MetaPixelView = Loadable(lazy(() => import("views/Pages/MetaPixel")));
const NotificacionesPushView = Loadable(lazy(() => import("views/Pages/NotificacionesPush")));
const DecoracionView = Loadable(lazy(() => import("views/Pages/Decoracion")));
const EncuestasView = Loadable(lazy(() => import("views/Pages/Encuestas")));
const EncuestaEditorView = Loadable(lazy(() => import("views/Pages/Encuestas/Editor")));
const EncuestaResultadosView = Loadable(lazy(() => import("views/Pages/Encuestas/Resultados")));
//const WhatsAppViewmal = Loadable(lazy(() => import("pages/Usuarios/Covertura")));



var routes = [
  {
    path: "/Inicio",
    layout: "/admin",
    name: "Inicio",
    icon: "nc-icon nc-layers-3",
    component: Dashboard,
    permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario", "suscriptores"]

  },
  // Mushuc Ticket: La Casa 593 comentada, no aparece en la plataforma (es de Tickets Ecuador; el backend tambien la cierra).
  // Para volver a usarla, descomentar esto y Casa593View arriba.
  // {
  //   // Bot de WhatsApp de La Casa 593: compras de votos, clientes y altas. Solo administradores.
  //   path: "/Casa593",
  //   name: "Casa 593",
  //   oculta: true,
  //   layout: "/admin",
  //   component: Casa593View,
  //   icon: "nc-icon nc-chart-bar-32",
  //   permiso: ["admin", "super_admin"],
  // },
  {
    path: "/Tickets-Impresion/:codigoEvento",
    layout: "/admin",
    component: EditorBoletoView,
    permiso: ["admin"],
  },
  {
    path: "/Tickets-Impresion/:codigoEvento/imprimir",
    layout: "/admin",
    component: ImprimirBoletosView,
    permiso: ["admin"],
  },
  {
    path: "/Rifa-Sorteo/:codigoEvento",
    layout: "/admin",
    component: SorteoDetalleView,
    permiso: ["admin"],
  },
  {
    // Encuestas: formularios con diseno propio, enlace publico y estadisticas (por defecto solo admin)
    path: "/Encuestas",
    name: "Encuestas",
    layout: "/admin",
    component: EncuestasView,
    icon: "nc-icon nc-chart-bar-32",
    permiso: ["admin"],
  },
  { path: "/Encuestas/editar/:id", layout: "/admin", component: EncuestaEditorView, permiso: ["admin"] },
  { path: "/Encuestas/resultados/:id", layout: "/admin", component: EncuestaResultadosView, permiso: ["admin"] },
  {
    path: "/Devoluciones/:codigoEvento",
    layout: "/admin",
    component: DevolucionesDetalleView,
    permiso: ["admin"],
  },
  {
    // Mushuc Ticket: Soporte, Chats, Correos masivos y Noticias van juntos en un grupo desplegable
    // (cada pagina conserva su propio permiso; el grupo solo aparece si se ve alguna)
    collapse: true,
    path: "/Atencion",
    name: "Atención al cliente",
    state: "openAtencion",
    icon: "nc-icon nc-chat-round",
    permiso: ["admin", "super_admin"],
    views: [
      {
        // Soporte: tickets que los clientes crean desde el bot de WhatsApp ("Pagos y problemas").
        path: "/Soporte",
        name: "Soporte",
        layout: "/admin",
        component: SoporteView,
        icon: "nc-icon nc-support-17",
        permiso: ["admin", "super_admin"],
      },
      {
        // Chat en vivo con los clientes de la pagina (misma pagina de permisos que Soporte)
        path: "/Chats",
        name: "Chats",
        layout: "/admin",
        component: ChatsView,
        icon: "nc-icon nc-chat-round",
        permiso: ["admin", "super_admin"],
      },
      {
        // Correos masivos: enviar un aviso a los clientes de un evento (compraron / no compraron), a todos o a una lista de correos.
        path: "/Correos-Masivos",
        name: "Correos masivos",
        layout: "/admin",
        component: CorreosMasivosView,
        icon: "nc-icon nc-email-85",
        permiso: ["admin"],
      },
      {
        path: "/Noticias",
        name: "Noticias",
        layout: "/admin",
        component: NoticiasJs,
        icon: " nc-icon nc-notification-70", permiso: ["admin",],
      },
    ],
  },
  {
    // Mushuc Ticket: Tickets (impresion), Rifa / Sorteo y Devoluciones en un grupo desplegable
    collapse: true,
    path: "/Herramientas",
    name: "Herramientas",
    state: "openHerramientas",
    icon: "nc-icon nc-tag-content",
    permiso: ["admin"],
    views: [
      {
        // Diseno e impresion de boletos. Por defecto solo el rol admin; se puede dar a otros roles o
        // usuarios en Ajustes > Permisos de paginas (utils/permisosPaginas.js).
        path: "/Tickets-Impresion",
        name: "Tickets",
        layout: "/admin",
        component: TicketsImpresionView,
        icon: "nc-icon nc-tag-content",
        permiso: ["admin"],
      },
      {
        // Rifa / sorteo en vivo: configuracion por evento y lista de lo que ha salido. La pagina publica es /sorteo/<codigo>.
        path: "/Rifa-Sorteo",
        name: "Rifa / Sorteo",
        layout: "/admin",
        component: SorteoListaView,
        icon: "nc-icon nc-controller-modern",
        permiso: ["admin"],
      },
      {
        // Devoluciones: habilita la pagina publica /devolucion/<codigo> de un evento (p. ej. cancelado) y gestiona las solicitudes.
        path: "/Devoluciones",
        name: "Devoluciones",
        layout: "/admin",
        component: DevolucionesListaView,
        icon: "nc-icon nc-money-coins",
        permiso: ["admin"],
      },
    ],
  },
  {
    path: "/Evento/:id",
    layout: "/admin",
    component: EventoEspecifico,
    permiso: ["admin", "super_admin", "suscriptores"],
  },
  {
    path: "/qr-viewer",
    layout: "/admin",
    name: "QR Viewer",
    oculta: true, // Mushuc Ticket: no se muestra en el menu
    icon: "nc-icon nc-image",
    component: QrViewer,
    permiso: ["admin", "super_admin", "suscriptores"],
  },
  {
    path: "/preregistros",
    layout: "/admin",
    name: "Preregistros",
    oculta: true, // Mushuc Ticket: no se muestra en el menu
    icon: "nc-icon nc-chart-bar-32",
    component: PreregistrosView,
    permiso: ["admin", "super_admin"],
  },
  {
    path: "/Stand/:id",
    layout: "/admin",
    component: EventoStand,
    permiso: ["admin", "super_admin", "suscriptores", "stand"],
  },
  {
    collapse: true,
    path: "/Getion",
    name: "Gestion de Eventos",
    state: "openGestion",
    icon: "nc-icon nc-notes",
    permiso: ["admin", "super_admin", "suscriptores"],
    views: [
      {
        path: "/Espacio",
        layout: "/admin",
        name: "Crear Espacio",
        mini: "*",
        component: Espacios,
        permiso: ["admin",]
      },
      {
        path: "/usuario/:id",
        layout: "/admin",
        component: UseridView,
        permiso: ["admin", "suscriptores"]
      },
      {
        path: "/Evento",
        layout: "/admin",
        name: "Evento",
        mini: "*",
        component: Eventos,
        permiso: ["admin", "super_admin", "suscriptores"]
      },
      /* {
         path: "/Informacion-tributaria",
         layout: "/admin",
         name: "SRI",
         mini: "*",
         component: AutorizacionView,
         permiso: ["admin", ]
       }, {
         path: "/configurar-comisiones",
         layout: "/admin",
         name: " Comisiones",
         mini: "*",
         component: AutorizacionView,
         permiso: ["admin", ]
       }
       , {
         path: "/Diseñar-Ticket",
         layout: "/admin",
         name: "Diseñar Ticket",
         mini: "*",
         component: DiseñoViewtickes,
         permiso: ["admin", ]
       },
       {
         path: "/Diseñar-PDF",
         layout: "/admin",
         name: "Diseñar PDF",
         mini: "*",
         component: DiseñoViwpdf,
         permiso: ["admin", ]
       }*/
    ]
  },

  {
    path: "/suscritor/:id",
    state: "openCliente",
    layout: "/admin",
    component: SuscritoridView,
    permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario", "suscriptores"],
  },
  {
    path: "/Reporte/:id",
    state: "openCliente",
    layout: "/admin",

    component: DetalleCompraView, permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario", "suscriptores"],
  },


  {
    collapse: true,
    path: "/clientes",
    name: "Clientes",
    state: "openCliente",
    icon: "nc-icon nc-single-02", 
    permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario"],
    views: [
      {
        path: "/suscritor",
        layout: "/admin",
        name: "Suscriptores",
        mini: "*",
        component: SuscritorViews,
        permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario"],
      },
      /* {
         path: "/Whastapp",
         layout: "/admin",
         name: "Whastapp",
         oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
         mini: "*",
         component: WhatsAppViewmal,
         permiso: ["", ""]
       },*/


    ]
  },
  {
    collapse: true,
    path: "/Ventas",
    name: "Ventas",
    state: "openVentas",
    icon: "nc-icon nc-cart-simple",
    permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario", "suscriptores"],
    views: [
      {
        path: "/Vender-Tickets",
        layout: "/admin",
        name: "Vender Tickets",
        mini: "*",
        component: Ventas,
        permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario", "suscriptores"]
      },

      {
        path: "/Aprobar-Ventas",
        layout: "/admin",
        name: "Ventas Por Aprobar",
        mini: "*",
        component: AprobarView,
        permiso: ["admin", "super_admin",]
      },
      {
        path: "/Consolidados",
        layout: "/admin",
        name: "Consolidados",
        mini: "*",
        component: ConsolidacionView,
        permiso: []
      },
      {
        path: "/Informe",
        layout: "/admin",
        name: "Informe de ventas",
        mini: "*",
        component: InformeView,
        permiso: ["suscriptores", "admin", "super_admin", "vendedores", "vendedor_secundario"]
      },
      {
        path: "/Mi-Reporte",
        layout: "/admin",
        name: "Mi reporte",
        mini: "*",
        component: MiReporteView,
        permiso: ["suscriptores", "admin", "super_admin", "vendedores", "vendedor_secundario"]
      },
      {
        path: "/Reporte-Usuarios",
        layout: "/admin",
        name: "Reporte por Usuario",
        mini: "*",
        component: ReportePorUsuarioView,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/Reporte-Comisiones",
        layout: "/admin",
        name: "Comisiones de vendedores",
        mini: "*",
        component: ReporteComisionesView,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/Ventas-Sin-Registro",
        layout: "/admin",
        name: "Ventas sin registro",
        mini: "*",
        component: VentasSinRegistroView,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/Comprobantes-Pago",
        layout: "/admin",
        name: "Comprobantes de pago",
        mini: "*",
        component: ComprobantesPagoView,
        // A proposito SOLO "admin" (ni super_admin, ni vendedores, ni nadie
        // mas) -- pedido explicito para esta pantalla de auditoria.
        permiso: ["admin"]
      },
      {
        path: "/Vender-Tickets/vender/:id",
        layout: "/admin",
        mini: "*",
        component: Ventasnuevas,
        permiso: ["suscriptores", "admin", "super_admin", "vendedores", "vendedor_secundario"]
      },
      {
        path: "/Aprobar/:id",
        layout: "/admin",

        component: AprobarViewid,
        permiso: ["admin", "super_admin",]
      },
      {
        path: "/Boletos",
        layout: "/admin",
        mini: "*",
        name: "Boletos",
        component: EmitirboView,
        permiso: ["", "",]
      },
      {
        path: "/Vender-Articulo",
        layout: "/admin",
        name: "Vender Articulo",
        mini: "*",
        component: EmitirboView,
        permiso: ["",]
      }

    ]
  },
  {
    collapse: true,
    path: "/finanza",
    name: "Finanzas",
    oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
    state: "openFinanzas",
    icon: "nc-icon nc-money-coins",
    permiso: [""],
    views: [
      {
        path: "/Tickets",
        layout: "/admin",
        name: "Tickets",
        mini: "*",
        component: Ticket,
        permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario"],
      },
      {
        path: "/Facturas",
        layout: "/admin",
        name: "Facturas Electronicas",
        mini: "*",
        component: Reactabla,
        permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario"],
      },
      {
        path: "/Otros",
        layout: "/admin",
        name: "Otros Ingresos & Egresos",
        mini: "*",
        component: Reactabla,
        permiso: ["admin", "super_admin",],
      },
      {
        path: "/Estadistica",
        layout: "/admin",
        name: "Estadisticas",
        mini: "*",
        component: Reactabla,
        permiso: ["admin", "super_admin", "vendedores", "vendedor_secundario"],
      }
    ]
  },
  ,
  {
    path: "/Pruebasvg",
    layout: "/admin",
    name: "PruSvgeba",
    component: Viesvg,
    permiso: ["", "", ""]
  },
  {
    collapse: true,
    path: "/Mensaeria",
    name: "Mensajeria",
    state: "openMensajeria",
    icon: "nc-icon nc-money-coins",
    permiso: ["",],
    views: [
      {
        path: "/notificacion",
        layout: "/admin",
        name: "Notificaciones Email",
        oculta: true, // Mushuc Ticket: era la misma pantalla que "Gestión Personal" (usuarios); no se repite en el menu
        mini: "*",
        component: UsersView,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/whatsapp",
        layout: "/admin",
        name: "Notificaciones Whatsapp",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: UsersView,
        permiso: ["", ""]
      },
      {
        path: "/Push",
        layout: "/admin",
        name: "Notificaciones Push",
        mini: "*",
        component: UsersView,
        permiso: ["admin", "super_admin"]
      }
    ]

  },
  {
    collapse: true,
    path: "/Ajustes",
    name: "Ajustes",
    icon: "nc-icon nc-settings-gear-64",
    state: "openAjustes",
    permiso: ["admin", "super_admin"],
    views: [
      {
        path: "/Gestion-Personal",
        layout: "/admin",
        name: "Gestión Personal",
        mini: "*",
        component: UsersView,
        permiso: ["admin", "super_admin"]
      },


      // {
      //   path: "/OCR",
      //   layout: "/admin",
      //   name: "OCR",
      //   mini: "*",
      //   component: OCRApiViews,
      //   permiso: ["", ""]
      // },
      {
        path: "/info",
        layout: "/admin",
        name: "historial",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: ListarLogs,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/Servidor-Correo",
        layout: "/admin",
        name: "Servidor de Correo",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: UsersView,
        permiso: ["", ""]
      }, {
        path: "/Servidor-Correo",
        layout: "/admin",
        name: "Configurar WhatsApp",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: UsersView,
        permiso: ["", ""]
      },
      {
        path: "/Tokens-API",
        layout: "/admin",
        name: "Tokens API",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: ApiTokensView,
        permiso: ["admin", "super_admin"]
      },
      {
        path: "/Metodos-Pago",
        layout: "/admin",
        name: "Métodos de Pago",
        // Metodos de pago de Mushuc: los configura el admin de Mushuc (y el de Tickets). Sin credenciales: son del
        // servicio de pagos de Tickets Ecuador.
        mini: "*",
        component: ConfiguracionPagosView,
        permiso: ["admin", "super_admin"]
      },
      {
        // Que paginas ve cada rol / usuario. Por defecto solo el rol admin (nunca la pierde).
        path: "/Permisos-Paginas",
        layout: "/admin",
        name: "Permisos de páginas",
        mini: "*",
        component: PermisosPaginasView,
        permiso: ["admin"]
      },
      {
        // ID del pixel y token de la API de Conversiones de Meta (por defecto solo admin: tiene un token)
        path: "/Pixel-Meta",
        layout: "/admin",
        name: "Pixeles (Meta / TikTok)",
        mini: "*",
        component: MetaPixelView,
        permiso: ["admin"]
      },
      {
        // Avisos push a los clientes (por defecto solo admin)
        path: "/Notificaciones-Push",
        layout: "/admin",
        name: "Notificaciones push",
        mini: "*",
        component: NotificacionesPushView,
        permiso: ["admin"]
      },
      {
        // Nieve y muñeco de la pagina publica (por defecto solo admin)
        path: "/Decoracion",
        layout: "/admin",
        name: "Decoración",
        mini: "*",
        component: DecoracionView,
        permiso: ["admin"]
      },
      {
        path: "/Webhook-Logs",
        layout: "/admin",
        name: "Log Webhooks",
        oculta: true, // Mushuc Ticket: modulo de Tickets (el backend tambien lo cierra)
        mini: "*",
        component: WebhookLogsView,
        permiso: ["admin", "super_admin"]
      }
    ]
  },

  {
    path: "/Pruebaticke",
    layout: "/admin",
    name: "Prueba",
    component: EsquemaViews,
    permiso: ["", ""]
  }





];
export default routes;
