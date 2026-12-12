import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Catalogo from './pages/Catalogo';
import Carrinho from './pages/Carrinho';
import Perfil from './pages/Perfil';
import RequireAuth from './components/RequireAuth';
import Produtora from './pages/Produtora';
import Admin from './pages/Admin';
import Feiras from './pages/Feiras';
import Ajuda from './pages/Ajuda';
import Forum from './pages/Forum';
import Termos from './pages/Termos';
import Impacto from './pages/Impacto';
import Produtoras from './pages/Produtoras';
import SideDoodles from './components/SideDoodles';
import DemoBanner from './components/DemoBanner';

/** Ao trocar de página, volta ao topo, ou rola até a âncora (#sobre, #contato…). */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      {import.meta.env.VITE_DEMO === '1' && <DemoBanner />}
      <SideDoodles />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/produtos" element={<Catalogo />} />
        <Route path="/produtoras" element={<Produtoras />} />
        <Route path="/feiras" element={<Feiras />} />
        <Route path="/ajuda" element={<Ajuda />} />
        <Route path="/forum" element={<Forum />} />
        <Route path="/forum/:id" element={<Forum />} />
        <Route path="/termos" element={<Termos />} />
        <Route path="/impacto" element={<Impacto />} />
        <Route path="/carrinho" element={<Carrinho />} />
        <Route path="/perfil" element={<RequireAuth><Perfil /></RequireAuth>} />
        <Route path="/produtora" element={<RequireAuth><Produtora /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
}
