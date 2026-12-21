import { Routes, Route } from 'react-router-dom';
import { Layout } from '../Paginas/Layout';
import { Home } from '../Paginas/Home';
import { ExcelViewer } from '../Paginas/ExcelViewer';

export function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="carregar" element={<ExcelViewer/>}/>
      </Route>
    </Routes>
  );
}