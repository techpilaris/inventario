import estilo from './Navbar.module.css';
import { Link } from 'react-router-dom';

export function Navbar() {
  return (
    <nav className={estilo.nav}>
      <ul className={estilo.lista}>
        <li><Link className={estilo.link} to="/">Home</Link></li>
        <li><Link className={estilo.link} to="/carregar">Cadastrar Itens</Link></li>
        <li><Link className={estilo.link} to="/conferencia-itens">Inventário</Link></li>
        <li><Link className={estilo.link} to="/dashboard">Relatório</Link></li>
      </ul>
    </nav>
  );
}