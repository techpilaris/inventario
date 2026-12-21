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
  Alert
} from '@mui/material';
import {
  Inventory2,
  FactCheck,
  ReportProblem,
  Assessment,
  BarChart,
  PieChart,
  ArrowForward
} from '@mui/icons-material';

const STORAGE_CONFERIDOS_KEY = 'dsgo_itens_conferidos_v1';
const STORAGE_SELECIONADOS_KEY = 'dsgo_itens_selecionados_v1';

function agregarPorCampo(itens, caminhoCampo) {
  const contagem = new Map();

  for (const item of itens) {
    const raw =
      caminhoCampo === 'avariado'
        ? item.avariado
          ? 'Avariado'
          : 'Sem avaria'
        : caminhoCampo === 'quantidade'
          ? Number(item.quantidade) || 0
          : item.dados?.[caminhoCampo];

    if (caminhoCampo === 'quantidade') {
      const chave = item.dados?.Departamento || 'Sem departamento';
      contagem.set(chave, (contagem.get(chave) || 0) + (Number(raw) || 0));
      continue;
    }

    const chave = String(raw ?? '').trim() || 'Não informado';
    contagem.set(chave, (contagem.get(chave) || 0) + 1);
  }

  return Array.from(contagem.entries())
    .map(([label, valor]) => ({ label, valor }))
    .sort((a, b) => b.valor - a.valor);
}

function BarraProgressoRanking({ titulo, subtitulo, dados, corBarra = '#1565c0' }) {
  const maxValor = dados[0]?.valor || 1;

  return (
    <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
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
            Sem dados suficientes para exibir o gráfico.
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
                      {entry.valor}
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

  const [conferencia, setConferencia] = useState({
    atualizadoEm: null,
    itens: []
  });
  const [selecionadosCount, setSelecionadosCount] = useState(0);

  useEffect(() => {
    try {
      const salvoConferido = localStorage.getItem(STORAGE_CONFERIDOS_KEY);
      if (salvoConferido) {
        const parsed = JSON.parse(salvoConferido);
        if (Array.isArray(parsed?.itens)) {
          setConferencia({
            atualizadoEm: parsed.atualizadoEm || null,
            itens: parsed.itens
          });
        }
      }

      const salvoSelecionados = localStorage.getItem(STORAGE_SELECIONADOS_KEY);
      if (salvoSelecionados) {
        const parsedSel = JSON.parse(salvoSelecionados);
        if (Array.isArray(parsedSel)) {
          setSelecionadosCount(parsedSel.length);
        }
      }
    } catch (err) {
      console.error('Erro ao ler dados do localStorage no dashboard:', err);
    }
  }, []);

  const metricas = useMemo(() => {
    const itens = conferencia.itens || [];

    // Quantidade total de registros/itens contados (linhas conferidas) e soma de unidades
    const totalContados = itens.length;
    const somaUnidades = itens.reduce(
      (acc, item) => acc + (Number(item.quantidade) || 0),
      0
    );

    // Registros marcados como avariados e soma de unidades avariadas
    const itensAvariados = itens.filter((item) => Boolean(item.avariado));
    const totalAvariados = itensAvariados.length;
    const unidadesAvariadas = itensAvariados.reduce(
      (acc, item) => acc + (Number(item.quantidade) || 0),
      0
    );

    // Número de registros: usa base informada via prop, ou senão o maior entre selecionados/contados
    const numeroRegistros = Math.max(
      Number(totalRegistrosBase) || 0,
      selecionadosCount,
      totalContados
    );

    const taxaAvaria =
      totalContados > 0 ? ((totalAvariados / totalContados) * 100).toFixed(1) : '0.0';

    const coberturaContagem =
      numeroRegistros > 0
        ? Math.min(100, Math.round((totalContados / numeroRegistros) * 100))
        : 0;

    return {
      numeroRegistros,
      totalContados,
      somaUnidades,
      totalAvariados,
      unidadesAvariadas,
      taxaAvaria,
      coberturaContagem,
      porDepartamento: agregarPorCampo(itens, 'Departamento'),
      porFamilia: agregarPorCampo(itens, 'Família'),
      porMarcaPropria: agregarPorCampo(itens, 'c_Marca_Propria'),
      unidadesPorDepartamento: agregarPorCampo(itens, 'quantidade'),
      statusAvaria: agregarPorCampo(itens, 'avariado'),
      listaAvariados: itensAvariados
    };
  }, [conferencia, totalRegistrosBase, selecionadosCount]);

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
                Acompanhamento de registros, contagem e avarias em tempo real
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5}>
            <Button
              variant="outlined"
              onClick={() => navigate('/inventario')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Ler Planilha
            </Button>
            <Button
              variant="contained"
              endIcon={<ArrowForward />}
              onClick={() => navigate('/conferencia-itens')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Conferir Itens
            </Button>
          </Stack>
        </Stack>

        {metricas.totalContados === 0 && (
          <Alert severity="info" sx={{ mb: 4, borderRadius: 3 }}>
            Ainda não há itens conferidos salvos. Selecione itens na leitura do Excel, preencha
            quantidade e avaria na conferência e clique em <strong>Salvar conferência</strong>.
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
                  Base de registros acompanhados no fluxo
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography color="text.secondary" fontWeight={600}>
                    Registros Contados
                  </Typography>
                  <FactCheck color="success" />
                </Stack>
                <Typography variant="h3" fontWeight={800} color="success.main" sx={{ my: 1 }}>
                  {metricas.totalContados}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Soma das quantidades informadas: <strong>{metricas.somaUnidades} un.</strong>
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

        {/* Sugestão de Novos Cartões */}
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Cartões Sugeridos para o Operacional
        </Typography>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  SUGESTÃO 1 • VOLUME
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.somaUnidades}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total de unidades físicas contadas (soma do campo Quantidade)
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  SUGESTÃO 2 • QUALIDADE
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.taxaAvaria}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Taxa de avaria sobre o total de itens conferidos
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  SUGESTÃO 3 • MARCA PRÓPRIA
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.porMarcaPropria.find((m) => m.label.toUpperCase() === 'SIM')?.valor ?? 0}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Itens conferidos com <code>c_Marca_Propria = SIM</code>
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e0e5eb' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  SUGESTÃO 4 • COBERTURA
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {metricas.coberturaContagem}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Percentual de registros contados em relação à base
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Sugestão de Gráficos */}
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Gráficos Sugeridos com Base na Planilha
        </Typography>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Itens Conferidos por Departamento"
              subtitulo="Ajuda a identificar quais departamentos têm maior volume de contagem"
              dados={metricas.porDepartamento}
              corBarra="#1565c0"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Unidades Contadas por Departamento"
              subtitulo="Soma do campo Quantidade agrupada por Departamento"
              dados={metricas.unidadesPorDepartamento}
              corBarra="#2e7d32"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <BarraProgressoRanking
              titulo="Contagem por Família de Produto"
              subtitulo="Mostra concentração de itens por Família"
              dados={metricas.porFamilia}
              corBarra="#6a1b9a"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="h6" fontWeight={700}>
                    Avariados vs. Sem Avaria
                  </Typography>
                  <PieChart color="error" />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                  Distribuição rápida dos itens conferidos conforme o status de avaria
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

        {/* Lista rápida de itens avariados */}
        {metricas.listaAvariados.length > 0 && (
          <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                Itens Marcados como Avariados ({metricas.listaAvariados.length})
              </Typography>
              <TableContainer component={Paper} elevation={0}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Descrição</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Departamento</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Quantidade</TableCell>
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
        )}
      </Container>
    </Box>
  );
}