import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Inicio from './pages/Inicio.jsx';
import Cuentas from './pages/Cuentas.jsx';
import RegistrarObjeto from './pages/RegistrarObjeto.jsx';
import Buscar from './pages/Buscar.jsx';
import DetalleObjeto from './pages/DetalleObjeto.jsx';
import Seguimiento from './pages/Seguimiento.jsx';
import PanelSeguridad from './pages/PanelSeguridad.jsx';
import Administracion from './pages/Administracion.jsx';
import NoEncontrado from './pages/NoEncontrado.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="cuentas" element={<Cuentas />} />
        <Route path="buscar" element={<Buscar />} />
        <Route path="objetos/:id" element={<DetalleObjeto />} />
        <Route path="seguimiento" element={<Seguimiento />} />
        <Route path="seguimiento/:id" element={<Seguimiento />} />

        <Route element={<ProtectedRoute />}>
          <Route path="reportar" element={<RegistrarObjeto />} />
        </Route>
        {/* Seguridad verifica titularidad, custodia y entregas; la administración no aprueba reclamaciones (política 3.7). */}
        <Route element={<ProtectedRoute roles={['seguridad']} />}>
          <Route path="seguridad" element={<PanelSeguridad />} />
        </Route>
        <Route element={<ProtectedRoute roles={['administrador']} />}>
          <Route path="administracion" element={<Administracion />} />
        </Route>

        <Route path="*" element={<NoEncontrado />} />
      </Route>
    </Routes>
  );
}
