import { Outlet } from 'react-router-dom';
import { Header } from '../Componentes/Header';
import { Footer } from '../Componentes/Footer';

export function Layout() {
  return (
    <>
      <Header />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
      
    </>
  );
}