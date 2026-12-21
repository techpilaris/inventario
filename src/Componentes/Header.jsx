import estilo from './Header.module.css';
import { Navbar } from './Navbar';

export function Header() {
  return (
    <header className={estilo.header}>
      <h1 className={estilo.titulo}>Prateleiras</h1>
      <Navbar />
    </header>
  );
}