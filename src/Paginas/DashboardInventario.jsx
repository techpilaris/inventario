import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Grid,
  Stack,
  Container,
  Chip,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
  Divider
} from '@mui/material';
import {
  Inventory2,
  FactCheck,
  ReportProblem,
  Assessment,
  BarChart,
  PieChart,
  History,
  ArrowForward,
  PlaylistAddCheck
} from '@mui/icons-material';

const STORAGE_BASE_PRODUTOS_KEY = 'dsgo_base_produtos_v1';
const STORAGE_CONFERIDOS_KEY = 'dsgo_itens_conferidos_v1';
const STORAGE_SELECIONADOS_KEY = 'dsgo_itens_selecionados_v1';
const STORAGE_HISTORICO_KEY = 'dsgo_historico_contagens_v1';

function agregarPorCampo(itens, modo) {
  const mapa = new Map();

  for (const item of itens) {
    let chave = 'Não informado';
    let incremento = 1;

    if (modo === 'avariado') {
      chave = item.avariado ? 'Avariado' : 'Sem avaria';
      incremento = 1;
    } else if (modo === 'quantidade_departamento') {
      chave = String(item.dados?.Departamento ?? '').trim() || 'Sem departamento';
      incremento = Math.max(0, Number(item.quantidade) || 0);
    } else if (modo === 'Departamento') {
      chave = String(item.dados?.Departamento ?? '').trim() || 'Sem departamento';
      incremento = 1;
    } else if (modo === 'Família') {
      chave = String(item.dados?.Família ?? '').trim() || 'Sem família';
      incremento = 1;
    } else if (modo === 'c_Marca_Propria') {
      const val = String(item.dados?.c_Marca_Propria ?? '').trim().toUpperCase();
      chave = val === 'SIM' ? 'SIM' : val === 'NÃO' || val === 'NAO' ? 'NÃO' : val || 'Não informado';
      incremento = 1;
    }

    mapa.set(chave, (mapa.get(chave) || 0) + incremento);
  }

  return Array.from(mapa.entries())
    .map(([label, valor]) => ({ label, valor }))
    .sort((a, b) => b.valor - a.valor);
}

function BarraProgressoRanking({ titulo, subtitulo, dados, corBarra = '#1565c0', unidade = '' }) {
  const maxValor = dados[0]?.valor || 1;

  return (
    <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
          <Typography variant="h6" fontWeight={700}>
            {titulo}
          </Typography>
          <BarChart color="primary" />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          {subtitulo}
        </Typography>

        {dados.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Sem dados contados suficientes para exibir este gráfico.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {dados.slice(0, 6).map((entry) => {
              const percentual = Math.round((entry.valor / maxValor) * 100);
              return (
                <Box key={entry.label}>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                    <Typography variant="body2" fontWeight={600} noWrap sx={{ maxWidth: '75%' }}>
                      {entry.label}
                    </Typography>
                    <Typography variant="body2" fontWeight={700} color="text.secondary">
                      {entry.valor} {unidade}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={percentual}
                    sx={{
                      height: 10,
                      borderRadius: 5,
                      bgcolor: '#eef2f6',
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 5,
                        bgcolor: corBarra
                      }
                    }}
                  />
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardInventario({ totalRegistrosBase = 0 }) {
  const navigate = useNavigate();

  const [baseInfo, setBaseInfo] = useState({
    arquivo: '',
    totalRegistros: 0
  });
  const [itensSalvos, setItensSalvos] = useState([]);
  const [cicloAbertoCount, setCicloAbertoCount] = useState(0);
  const [historico, setHistorico] = useState([]);

  useEffect(() => {
    try {
      const baseRaw = localStorage.getItem(STORAGE_BASE_PRODUTOS_KEY);
      if (baseRaw) {
        const parsedBase = JSON.parse(baseRaw);
        setBaseInfo({
          arquivo: parsedBase?.arquivo || '',
          totalRegistros: Number(parsedBase?.totalRegistros) || (Array.isArray(parsedBase?.dados) ? parsedBase.dados.length : 0)
        });
      }

      const confRaw = localStorage.getItem(STORAGE_CONFERIDOS_KEY);
      if (confRaw) {
        const parsedConf = JSON.parse(confRaw);
        if (Array.isArray(parsedConf?.itens)) {
          setItensSalvos(parsedConf.itens);
        }
      }

      const selRaw = localStorage.getItem(STORAGE_SELECIONADOS_KEY);
      if (selRaw) {
        const parsedSel = JSON.parse(selRaw);
        if (Array.isArray(parsedSel)) {
          setCicloAbertoCount(parsedSel.length);
        }
      }

      const histRaw = localStorage.getItem(STORAGE_HISTORICO_KEY);
      if (histRaw) {
        const parsedHist = JSON.parse(histRaw);
        if (Array.isArray(parsedHist)) {
          setHistorico(parsedHist);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard no localStorage:', err);
    }
  }, []);

  const metricas = useMemo(() => {
    // Apenas produtos efetivamente conferidos/salvos entram na contabilidade de contados
    const itensContados = itensSalvos.filter((item) => Boolean(item.contado));
    const totalContados = itensContados.length;

    const somaUnidades = itensContados.reduce(
      (acc, item) => acc + Math.max(0, Number(item.quantidade) || 0),
      0
    );

    const itensAvariados = itensContados.filter((item) => Boolean(item.avariado));
    const totalAvariados = itensAvariados.length;
    const unidadesAvariadas = itensAvariados.reduce(
      (acc, item) => acc + Math.max(0, Number(item.quantidade) || 0),
      0
    );

    const numeroRegistros = Math.max(
      Number(totalRegistrosBase) || 0,
      Number(baseInfo.totalRegistros) || 0,
      totalContados
    );

    const pendentesContagem = Math.max(0, numeroRegistros - totalContados);

    const taxaAvaria =
      totalContados > 0 ? ((totalAvariados / totalContados) * 100).toFixed(1) : '0.0';

    const coberturaContagem =
      numeroRegistros > 0
        ? Math.min(100, Math.round((totalContados / numeroRegistros) * 100))
        : 0;

    const totalRecontagens = historico.filter((h) => h.tipoAcao === 'Recontagem').length;

    return {
      numeroRegistros,
      totalContados,
      pendentesContagem,
      somaUnidades,
      totalAvariados,
      unidadesAvariadas,
      taxaAvaria,
      coberturaContagem,
      totalRecontagens,
      porDepartamento: agregarPorCampo(itensContados, 'Departamento'),
      unidadesPorDepartamento: agregarPorCampo(itensContados, 'quantidade_departamento'),
      porFamilia: agregarPorCampo(itensContados, 'Família'),
      porMarcaPropria: agregarPorCampo(itensContados, 'c_Marca_Propria'),
      statusAvaria: agregarPorCampo(itensContados, 'avariado'),
      listaAvariados: itensAvariados
    };
  }, [itensSalvos, totalRegistrosBase, baseInfo.totalRegistros, historico]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6f9', py: 5 }}>
      <Container maxWidth="xl">
        {/* Cabeçalho */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box sx={{ bgcolor: '#1565c0', color: 'white', p: 1.5, borderRadius: 3 }}>
              <Assessment fontSize="large" />
            </Box>
            <Box>
              <Typography variant="h4" fontWeight={700}>
                Dashboard de Inventário
              </Typography>
              <Typography color="text.secondary">
                {baseInfo.arquivo
                  ? `Base: ${baseInfo.arquivo} • Apenas itens contados e salvos entram na contagem`
                  : 'Acompanhamento de registros, itens contados, avarias e recontagens'}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} flexWrap="wrap">
            <Button
              variant="outlined"
              startIcon={<PlaylistAddCheck />}
              onClick={() => navigate('/inventario')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Selecionar Ciclo
            </Button>
            <Button
              variant="contained"
              endIcon={<ArrowForward />}
              onClick={() => navigate('/conferencia-itens')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Conferir / Recontar
            </Button>
          </Stack>
        </Stack>

        {cicloAbertoCount > 0 && (
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 3 }}>
            Existem <strong>{cicloAbertoCount}</strong> produto(s) no ciclo atual ainda não salvos.
            Eles só entram na contabilidade de <strong>Itens Contados</strong> após salvar na tela de
            conferência.
          </Alert>
        )}

        {metricas.totalContados === 0 && (
          <Alert severity="info" sx={{ mb: 4, borderRadius: 3 }}>
            Nenhum produto foi contado e salvo ainda. Vá a <strong>Selecionar Ciclo</strong>,
            escolha os produtos deste ciclo, informe a quantidade e a avaria e clique em{' '}
            <strong>Salvar contagem</strong>.
          </Alert>
        )}

        {/* Cartões Principais */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography color="text.secondary" fontWeight={600}>
                    Número de Registros
                  </Typography>
                  <Inventory2 color="primary" />
                </Stack>
                <Typography variant="h3" fontWeight={800} sx={{ my: 1 }}>
                  {metricas.numeroRegistros}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Pendentes para próximos ciclos: <strong>{metricas.pendentesContagem}</strong>
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography color="text.secondary" fontWeight={600}>
                    Itens Contados
                  </Typography>
                  <FactCheck color="success" />
                </Stack>
                <Typography variant="h3" fontWeight={800} color="success.main" sx={{ my: 1 }}>
                  {metricas.totalContados}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Total de unidades apuradas: <strong>{metricas.somaUnidades} un.</strong>
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={metricas.coberturaContagem}
                  color="success"
                  sx={{ height: 8, borderRadius: 4 }}
                />
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography color="text.secondary" fontWeight={600}>
                    Estavam Avariados
                  </Typography>
                  <ReportProblem color="error" />
                </Stack>
                <Typography variant="h3" fontWeight={800} color="error.main" sx={{ my: 1 }}>
                  {metricas.totalAvariados}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Chip
                    size="small"
                    color="error"
                    variant="outlined"
                    label={`${metricas.taxaAvaria}% dos contados`}
                  />
                  <Typography variant="body2" color="text.secondary">
                    ({metricas.unidadesAvariadas} un. avariadas)
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Novos Cartões Sugeridos */}
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Novos Cartões Sugeridos
        </Typography>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  PENDENTES DE CICLO
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.pendentesContagem}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Produtos ainda sem contagem para os próximos ciclos
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  RECONTAGENS REALIZADAS
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.totalRecontagens}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Ações de recontagem registadas no histórico
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  MARCA PRÓPRIA (CONTADOS)
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.porMarcaPropria.find((m) => m.label === 'SIM')?.valor ?? 0}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Itens conferidos com marca própria = SIM
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  COBERTURA DO INVENTÁRIO
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.coberturaContagem}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Percentual da base já contado e salvo
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Gráficos Sugeridos */}
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Gráficos Sugeridos
        </Typography>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Itens Contados por Departamento"
              subtitulo="Quantidade de produtos distintos contados por Departamento"
              dados={metricas.porDepartamento}
              corBarra="#1565c0"
              unidade="itens"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Unidades Contadas por Departamento"
              subtitulo="Soma da quantidade física apurada por Departamento"
              dados={metricas.unidadesPorDepartamento}
              corBarra="#2e7d32"
              unidade="un."
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Itens Contados por Família"
              subtitulo="Concentração dos itens conferidos por Família de produto"
              dados={metricas.porFamilia}
              corBarra="#6a1b9a"
              unidade="itens"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                  <Typography variant="h6" fontWeight={700}>
                    Avariados vs. Sem Avaria
                  </Typography>
                  <PieChart color="error" />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                  Proporção entre itens contados avariados e sem avaria
                </Typography>

                <Stack spacing={2}>
                  {metricas.statusAvaria.map((s) => {
                    const pct =
                      metricas.totalContados > 0
                        ? Math.round((s.valor / metricas.totalContados) * 100)
                        : 0;
                    const ehAvariado = s.label === 'Avariado';
                    return (
                      <Box key={s.label}>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                          <Typography variant="body2" fontWeight={600}>
                            {s.label}
                          </Typography>
                          <Typography variant="body2" fontWeight={700}>
                            {s.valor} ({pct}%)
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={pct}
                          color={ehAvariado ? 'error' : 'success'}
                          sx={{ height: 10, borderRadius: 5 }}
                        />
                      </Box>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Avariados e Últimas Ações do Histórico */}
        <Grid container spacing={3}>
          {metricas.listaAvariados.length > 0 && (
            <Grid item xs={12} lg={6}>
              <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                    Produtos Contados Avariados ({metricas.listaAvariados.length})
                  </Typography>
                  <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 340 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Descrição</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Departamento</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Qtd.</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {metricas.listaAvariados.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>{item.dados?.c_SKU || item.id}</TableCell>
                            <TableCell>{item.dados?.Descricao_Produto_M || '-'}</TableCell>
                            <TableCell>{item.dados?.Departamento || '-'}</TableCell>
                            <TableCell>{item.quantidade}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            </Grid>
          )}

          <Grid item xs={12} lg={metricas.listaAvariados.length > 0 ? 6 : 12}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                  <History color="primary" />
                  <Typography variant="h6" fontWeight={700}>
                    Últimas Ações no Histórico ({historico.length})
                  </Typography>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                {historico.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Nenhuma contagem ou recontagem registada ainda.
                  </Typography>
                ) : (
                  <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 340 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Data</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Qtd.</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Avariado</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {historico.slice(0, 10).map((h) => (
                          <TableRow key={h.historicoId}>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>{h.dataFormatada}</TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                color={h.tipoAcao === 'Recontagem' ? 'warning' : 'primary'}
                                variant="outlined"
                                label={h.tipoAcao}
                              />
                            </TableCell>
                            <TableCell>{h.sku}</TableCell>
                            <TableCell>{h.quantidade}</TableCell>
                            <TableCell>{h.avariado ? 'Sim' : 'Não'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}