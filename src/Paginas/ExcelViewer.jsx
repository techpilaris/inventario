import { useMemo, useState } from 'react';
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
  TextField
} from '@mui/material';

import {
  CloudUpload,
  TableChart,
  Description
} from '@mui/icons-material';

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

export function ExcelViewer() {
  const [dados, setDados] = useState([]);
  const [colunas, setColunas] = useState([]);
  const [arquivo, setArquivo] = useState('');
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(0);
  const [linhasPorPagina, setLinhasPorPagina] = useState(50);

  function lerExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setArquivo(file.name);
    setErro('');
    setBusca('');
    setPagina(0);

    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        if (!buffer) {
          setErro('Não foi possível ler o conteúdo do ficheiro.');
          return;
        }

        const workbook = XLSX.read(buffer, {
          type: 'array',
          cellDates: true
        });

        const nomePlanilha = workbook.SheetNames?.[0];
        if (!nomePlanilha) {
          setErro('Nenhuma planilha encontrada no ficheiro.');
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

          const registro = {};
          for (let colIdx = 0; colIdx < cabecalho.length; colIdx += 1) {
            const nomeColuna = cabecalho[colIdx];
            registro[nomeColuna] = formatarValorCelula(linha[colIdx]);
          }
          registros.push(registro);
        }

        setColunas(cabecalho);
        setDados(registros);

        if (registros.length === 0) {
          setErro('A planilha contém apenas cabeçalhos ou linhas vazias.');
        }
      } catch (error) {
        console.error(error);
        setErro('Não foi possível ler o ficheiro Excel ou a memória excedeu o limite.');
        setDados([]);
        setColunas([]);
      } finally {
        // Permite reenviar o mesmo ficheiro novamente se necessário
        event.target.value = '';
      }
    };

    reader.onerror = () => {
      setErro('Erro ao abrir o ficheiro no navegador.');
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

  const handleChangePage = (_event, novaPagina) => {
    setPagina(novaPagina);
  };

  const handleChangeRowsPerPage = (event) => {
    setLinhasPorPagina(parseInt(event.target.value, 10));
    setPagina(0);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#f4f6f9',
        py: 5
      }}
    >
      <Container maxWidth="xl">
        {/* Título */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Box
            sx={{
              bgcolor: '#1565c0',
              color: 'white',
              p: 1.5,
              borderRadius: 3
            }}
          >
            <TableChart fontSize="large" />
          </Box>

          <Box>
            <Typography variant="h4" fontWeight={700}>
              Excel Viewer
            </Typography>

            <Typography color="text.secondary">
              Importe e visualize os seus dados Excel com paginação
            </Typography>
          </Box>
        </Stack>

        {/* Upload */}
        <Card
          elevation={0}
          sx={{
            borderRadius: 4,
            mb: 4,
            border: '1px solid #e0e5eb'
          }}
        >
          <CardContent sx={{ p: 4 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={3}
            >
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Importar planilha
                </Typography>

                <Typography color="text.secondary">
                  Selecione um ficheiro .xls ou .xlsx
                </Typography>
              </Box>

              <Button
                variant="contained"
                component="label"
                startIcon={<CloudUpload />}
                sx={{
                  borderRadius: 2,
                  px: 3,
                  py: 1.5,
                  textTransform: 'none',
                  fontWeight: 600
                }}
              >
                Selecionar Excel
                <input
                  hidden
                  type="file"
                  accept=".xls,.xlsx"
                  onChange={lerExcel}
                />
              </Button>
            </Stack>

            {arquivo && (
              <Alert
                severity="success"
                sx={{ mt: 3, borderRadius: 2 }}
                icon={<Description />}
              >
                Ficheiro carregado: <strong>{arquivo}</strong>
              </Alert>
            )}

            {erro && (
              <Alert severity="error" sx={{ mt: 3 }}>
                {erro}
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Resumo */}
        {dados.length > 0 && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ mb: 3 }}
          >
            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                flex: 1,
                border: '1px solid #e0e5eb'
              }}
            >
              <CardContent>
                <Typography color="text.secondary">
                  Total de registos
                </Typography>
                <Typography variant="h4" fontWeight={700}>
                  {dados.length}
                </Typography>
              </CardContent>
            </Card>

            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                flex: 1,
                border: '1px solid #e0e5eb'
              }}
            >
              <CardContent>
                <Typography color="text.secondary">
                  Total de colunas
                </Typography>
                <Typography variant="h4" fontWeight={700}>
                  {colunas.length}
                </Typography>
              </CardContent>
            </Card>
          </Stack>
        )}

        {/* Tabela com paginação */}
        {dados.length > 0 && (
          <Card
            elevation={0}
            sx={{
              borderRadius: 4,
              border: '1px solid #e0e5eb',
              overflow: 'hidden'
            }}
          >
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
              <Typography variant="h6" fontWeight={600}>
                Dados da planilha
              </Typography>

              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <TextField
                  size="small"
                  label="Pesquisar"
                  variant="outlined"
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value);
                    setPagina(0);
                  }}
                />

                <Chip
                  label={`${dadosFiltrados.length} registos`}
                  color="primary"
                  variant="outlined"
                />
              </Stack>
            </Box>

            <TableContainer
              component={Paper}
              elevation={0}
              sx={{ maxHeight: 550 }}
            >
              <Table stickyHeader>
                <TableHead>
                  <TableRow>
                    {colunas.map((coluna, index) => (
                      <TableCell
                        key={index}
                        sx={{
                          bgcolor: '#1565c0',
                          color: 'white',
                          fontWeight: 700,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {coluna}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {dadosPaginados.map((registro, index) => (
                    <TableRow
                      key={pagina * linhasPorPagina + index}
                      hover
                      sx={{
                        '&:nth-of-type(even)': {
                          bgcolor: '#f5f8fc'
                        }
                      }}
                    >
                      {colunas.map((coluna, colIndex) => (
                        <TableCell
                          key={colIndex}
                          sx={{
                            whiteSpace: 'nowrap',
                            borderBottom: '1px solid #e8edf3'
                          }}
                        >
                          {registro[coluna]}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={dadosFiltrados.length}
              page={pagina}
              onPageChange={handleChangePage}
              rowsPerPage={linhasPorPagina}
              onRowsPerPageChange={handleChangeRowsPerPage}
              rowsPerPageOptions={[25, 50, 100]}
              labelRowsPerPage="Linhas por página:"
            />
          </Card>
        )}
      </Container>
    </Box>
  );
}