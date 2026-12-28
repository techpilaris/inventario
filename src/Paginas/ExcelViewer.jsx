import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  Chip,
  Alert,
  Stack,
  Container,
  TextField,
  Checkbox
} from '@mui/material';
import {
  CloudUpload,
  TableChart,
  Description,
  PlaylistAddCheck,
  ArrowForward,
  Replay
} from '@mui/icons-material';
import {
  carregarBaseItens,
  salvarBaseItens,
  lerLocalStorageSeguro,
  salvarLocalStorageSeguro,
  STORAGE_CICLO_ATUAL_KEY,
  STORAGE_CONFERIDOS_KEY
} from '../storage/inventarioStorage';

function formatarValorCelula(valor) {
  if (valor === null || valor === undefined) return '';
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? '' : valor.toISOString().split('T')[0];
  }
  if (typeof valor === 'object') {
    return JSON.stringify(valor);
  }
  return String(valor);
}

function pegarPrimeiroCampo(campos, chaves) {
  for (const chave of chaves) {
    const val = campos?.[chave];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function construirChaveItem(campos, rowId) {
  const codigo = pegarPrimeiroCampo(campos, [
    'codigo', 'código', 'cod', 'sku', 'c_SKU', 'ean', 'EAN', 'isbn', 'ISBN', 'id'
  ]);
  if (codigo) return `COD:${codigo}`;
  const nome = pegarPrimeiroCampo(campos, [
    'nome', 'descricao', 'descrição', 'Descricao_Produto_M', 'titulo', 'título'
  ]);
  if (nome) return `NOM:${nome.slice(0, 40)}#${rowId}`;
  return `ROW:${rowId}`;
}

export function ExcelViewer() {
  const navigate = useNavigate();

  const [dados, setDados] = useState([]);
  const [colunas, setColunas] = useState([]);
  const [arquivo, setArquivo] = useState('');
  const [erro, setErro] = useState('');
  const [avisoStorage, setAvisoStorage] = useState('');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(0);
  const [linhasPorPagina, setLinhasPorPagina] = useState(50);
  const [selecionadosIds, setSelecionadosIds] = useState(() => new Set());
  const [conferidosMap, setConferidosMap] = useState(() => new Map());

  useEffect(() => {
    let ativo = true;

    carregarBaseItens().then((base) => {
      if (!ativo) return;
      if (base.dados.length > 0) {
        setDados(base.dados);
        setColunas(base.colunas);
        setArquivo(base.arquivo);
      }
    });

    const confSalvo = lerLocalStorageSeguro(STORAGE_CONFERIDOS_KEY, { itens: [] });
    if (Array.isArray(confSalvo?.itens)) {
      const mapa = new Map();
      confSalvo.itens.forEach((item) => {
        if (item.contado) {
          mapa.set(item.chaveItem, item);
        }
      });
      setConferidosMap(mapa);
    }

    return () => {
      ativo = false;
    };
  }, []);

  function lerExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setArquivo(file.name);
    setErro('');
    setAvisoStorage('');
    setBusca('');
    setPagina(0);
    setSelecionadosIds(new Set());

    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const buffer = e.target?.result;
        if (!buffer) {
          setErro('Não foi possível ler o conteúdo do arquivo.');
          return;
        }

        const workbook = XLSX.read(buffer, {
          type: 'array',
          cellDates: true
        });

        const nomePlanilha = workbook.SheetNames?.[0];
        if (!nomePlanilha) {
          setErro('Nenhuma planilha encontrada no arquivo.');
          setDados([]);
          setColunas([]);
          return;
        }

        const planilha = workbook.Sheets[nomePlanilha];
        const linhas = XLSX.utils.sheet_to_json(planilha, {
          header: 1,
          defval: '',
          raw: false
        });

        if (!linhas.length) {
          setErro('A planilha está vazia.');
          setDados([]);
          setColunas([]);
          return;
        }

        const linhaCabecalho = Array.isArray(linhas[0]) ? linhas[0] : [];
        const cabecalho = linhaCabecalho.map((col, index) => {
          const texto = formatarValorCelula(col).trim();
          return texto || `Coluna ${index + 1}`;
        });

        const registros = [];
        for (let i = 1; i < linhas.length; i += 1) {
          const linha = linhas[i];
          if (!Array.isArray(linha)) continue;

          const temConteudo = linha.some(
            (valor) => formatarValorCelula(valor).trim() !== ''
          );
          if (!temConteudo) continue;

          const campos = {};
          for (let colIdx = 0; colIdx < cabecalho.length; colIdx += 1) {
            const nomeColuna = cabecalho[colIdx];
            campos[nomeColuna] = formatarValorCelula(linha[colIdx]);
          }

          const chaveItem = construirChaveItem(campos, i);
          registros.push({
            __rowId: i,
            __chaveItem: chaveItem,
            ...campos
          });
        }

        setColunas(cabecalho);
        setDados(registros);

        const resStorage = await salvarBaseItens({
          arquivo: file.name,
          colunas: cabecalho,
          dados: registros
        });

        if (!resStorage.ok) {
          setAvisoStorage(
            'Base carregada apenas em memória (se recarregar a página, importe o arquivo novamente).'
          );
        }

        if (registros.length === 0) {
          setErro('A planilha contém apenas cabeçalhos ou linhas vazias.');
        }
      } catch (error) {
        console.error(error);
        setErro('Não foi possível ler o arquivo Excel ou a memória excedeu o limite.');
        setDados([]);
        setColunas([]);
      } finally {
        event.target.value = '';
      }
    };

    reader.onerror = () => {
      setErro('Erro ao abrir o arquivo no navegador.');
    };

    reader.readAsArrayBuffer(file);
  }

  const dadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return dados;

    return dados.filter((registro) =>
      colunas.some((coluna) =>
        String(registro[coluna] ?? '').toLowerCase().includes(termo)
      )
    );
  }, [dados, colunas, busca]);

  const dadosPaginados = useMemo(() => {
    const inicio = pagina * linhasPorPagina;
    return dadosFiltrados.slice(inicio, inicio + linhasPorPagina);
  }, [dadosFiltrados, pagina, linhasPorPagina]);

  const todosFiltradosSelecionados =
    dadosFiltrados.length > 0 &&
    dadosFiltrados.every((item) => selecionadosIds.has(item.__rowId));

  const algunsFiltradosSelecionados =
    dadosFiltrados.some((item) => selecionadosIds.has(item.__rowId)) &&
    !todosFiltradosSelecionados;

  function toggleItem(rowId) {
    setSelecionadosIds((prev) => {
      const proximo = new Set(prev);
      if (proximo.has(rowId)) proximo.delete(rowId);
      else proximo.add(rowId);
      return proximo;
    });
  }

  function toggleSelecionarFiltrados() {
    setSelecionadosIds((prev) => {
      const proximo = new Set(prev);
      if (todosFiltradosSelecionados) {
        dadosFiltrados.forEach((item) => proximo.delete(item.__rowId));
      } else {
        dadosFiltrados.forEach((item) => proximo.add(item.__rowId));
      }
      return proximo;
    });
  }

  function selecionarNaoContados() {
    const ids = dados
      .filter((item) => !conferidosMap.has(item.__chaveItem))
      .map((item) => item.__rowId);
    setSelecionadosIds(new Set(ids));
  }

  function selecionarTodos() {
    setSelecionadosIds(new Set(dados.map((item) => item.__rowId)));
  }

  function iniciarCiclo(forcarRecontagem = false) {
    const itensCiclo = dados
      .filter((item) => selecionadosIds.has(item.__rowId))
      .map(({ __rowId, __chaveItem, ...campos }) => {
        const anterior = conferidosMap.get(__chaveItem);
        const jaContado = Boolean(anterior?.contado);
        const tipoAcao = forcarRecontagem || jaContado ? 'Recontagem' : 'Contagem inicial';

        return {
          id: __chaveItem,
          chaveItem: __chaveItem,
          rowId: __rowId,
          dados: campos,
          quantidade: 0,
          avariado: false,
          contado: false,
          tipoAcao,
          contagemAnterior: jaContado
            ? {
                quantidade: anterior.quantidade,
                avariado: anterior.avariado,
                atualizadoEm: anterior.atualizadoEm
              }
            : null
        };
      });

    if (itensCiclo.length === 0) return;

    salvarLocalStorageSeguro(STORAGE_CICLO_ATUAL_KEY, itensCiclo);

    navigate('/conferencia-itens', {
      state: {
        itensSelecionados: itensCiclo,
        totalBase: dados.length
      }
    });
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6f9', py: 5 }}>
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 4 }}>
          <Box sx={{ bgcolor: '#1565c0', color: 'white', p: 1.5, borderRadius: 3 }}>
            <TableChart fontSize="large" />
          </Box>
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Inventário — Seleção de Ciclo
            </Typography>
            <Typography color="text.secondary">
              Selecione os itens deste ciclo (iniciam em 0). Itens não enviados ficam pendentes para o próximo ciclo.
            </Typography>
          </Box>
        </Stack>

        <Card elevation={0} sx={{ borderRadius: 4, mb: 4, border: '1px solid #e0e5eb' }}>
          <CardContent sx={{ p: 4 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={3}
            >
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Importar planilha de itens
                </Typography>
                <Typography color="text.secondary">
                  Selecione um arquivo .xls ou .xlsx
                </Typography>
              </Box>

              <Button
                variant="contained"
                component="label"
                startIcon={<CloudUpload />}
                sx={{ borderRadius: 2, px: 3, py: 1.5, textTransform: 'none', fontWeight: 600 }}
              >
                Selecionar Excel
                <input hidden type="file" accept=".xls,.xlsx" onChange={lerExcel} />
              </Button>
            </Stack>

            {arquivo && (
              <Alert severity="success" sx={{ mt: 3, borderRadius: 2 }} icon={<Description />}>
                Arquivo carregado: <strong>{arquivo}</strong> ({dados.length} itens na base •{' '}
                <strong>{conferidosMap.size}</strong> já contados)
              </Alert>
            )}

            {avisoStorage && (
              <Alert severity="warning" sx={{ mt: 2, borderRadius: 2 }}>
                {avisoStorage}
              </Alert>
            )}

            {erro && (
              <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
                {erro}
              </Alert>
            )}
          </CardContent>
        </Card>

        {dados.length > 0 && (
          <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', overflow: 'hidden' }}>
            <Box
              sx={{
                p: 3,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 2
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                <Typography variant="h6" fontWeight={600}>
                  Itens da base
                </Typography>
                <Chip label={`${selecionadosIds.size} selecionados`} color="secondary" />
                <Chip label={`${conferidosMap.size} já contados`} color="success" variant="outlined" />
                <Chip label={`${dadosFiltrados.length} exibidos`} color="primary" variant="outlined" />
              </Stack>

              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                <TextField
                  size="small"
                  label="Pesquisar / Filtrar"
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value);
                    setPagina(0);
                  }}
                />

                <Button variant="outlined" size="small" startIcon={<PlaylistAddCheck />} onClick={toggleSelecionarFiltrados}>
                  {todosFiltradosSelecionados ? 'Desmarcar filtrados' : 'Selecionar filtrados'}
                </Button>

                <Button variant="outlined" size="small" onClick={selecionarNaoContados}>
                  Selecionar não contados
                </Button>

                <Button variant="outlined" size="small" onClick={selecionarTodos}>
                  Selecionar todos ({dados.length})
                </Button>

                {selecionadosIds.size > 0 && (
                  <Button variant="text" size="small" color="inherit" onClick={() => setSelecionadosIds(new Set())}>
                    Limpar
                  </Button>
                )}

                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<Replay />}
                  disabled={selecionadosIds.size === 0}
                  onClick={() => iniciarCiclo(true)}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Recontar ({selecionadosIds.size})
                </Button>

                <Button
                  variant="contained"
                  color="success"
                  endIcon={<ArrowForward />}
                  disabled={selecionadosIds.size === 0}
                  onClick={() => iniciarCiclo(false)}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Iniciar contagem ({selecionadosIds.size})
                </Button>
              </Stack>
            </Box>

            <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 550 }}>
              <Table stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox" sx={{ bgcolor: '#1565c0', color: 'white' }}>
                      <Checkbox
                        checked={todosFiltradosSelecionados}
                        indeterminate={algunsFiltradosSelecionados}
                        onChange={toggleSelecionarFiltrados}
                        sx={{ color: 'white', '&.Mui-checked': { color: 'white' } }}
                      />
                    </TableCell>
                    <TableCell sx={{ bgcolor: '#1565c0', color: 'white', fontWeight: 700 }}>
                      Status
                    </TableCell>
                    {colunas.map((coluna, index) => (
                      <TableCell
                        key={index}
                        sx={{ bgcolor: '#1565c0', color: 'white', fontWeight: 700, whiteSpace: 'nowrap' }}
                      >
                        {coluna}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {dadosPaginados.map((registro) => {
                    const estaSelecionado = selecionadosIds.has(registro.__rowId);
                    const itemContado = conferidosMap.get(registro.__chaveItem);
                    const jaContado = Boolean(itemContado?.contado);

                    return (
                      <TableRow
                        key={registro.__rowId}
                        hover
                        selected={estaSelecionado}
                        onClick={() => toggleItem(registro.__rowId)}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            checked={estaSelecionado}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleItem(registro.__rowId)}
                          />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {jaContado ? (
                            <Chip size="small" color="success" label={`Contado (${itemContado.quantidade})`} />
                          ) : (
                            <Chip size="small" variant="outlined" label="Não contado (0)" />
                          )}
                        </TableCell>
                        {colunas.map((coluna, colIndex) => (
                          <TableCell key={colIndex} sx={{ whiteSpace: 'nowrap', borderBottom: '1px solid #e8edf3' }}>
                            {registro[coluna]}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={dadosFiltrados.length}
              page={pagina}
              onPageChange={(_e, novaPagina) => setPagina(novaPagina)}
              rowsPerPage={linhasPorPagina}
              onRowsPerPageChange={(e) => {
                setLinhasPorPagina(parseInt(e.target.value, 10));
                setPagina(0);
              }}
              rowsPerPageOptions={[25, 50, 100]}
              labelRowsPerPage="Linhas por página:"
            />
          </Card>
        )}
      </Container>
    </Box>
  );
}