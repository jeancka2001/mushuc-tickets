// Registro de Handsontable y sus estilos. Antes se hacia en src/index.js para
// toda la app (~700 KB en el JS inicial de la pagina publica); ahora lo importan
// solo los componentes que usan <HotTable>, que viven en el admin.
import 'handsontable/styles/handsontable.min.css';
import 'handsontable/styles/ht-theme-main.min.css';
import { registerAllModules } from 'handsontable/registry';

registerAllModules();
