import { Routes, Route } from 'react-router-dom';
import { Layout } from '../Paginas/Layout';
import { Home } from '../Paginas/Home';
import { ConferenciaItens } from '../Paginas/ConferenciaItens';
import { ExcelViewer } from '../Paginas/ExcelViewer';
import { DashboardInventario } from '../Paginas/DashboardInventario';

export function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="carregar" element={<ExcelViewer/>}/>
        <Route path="conferencia-itens" element={<ConferenciaItens/>}/>
        <Route path="dashboard" element={<DashboardInventario/>}/>
      </Route>
    </Routes>
  );
}