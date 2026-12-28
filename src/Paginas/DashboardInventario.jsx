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
import {
  carregarBaseItens,
  lerLocalStorageSeguro,
  STORAGE_CICLO_ATUAL_KEY,
  STORAGE_CONFERIDOS_KEY,
  STORAGE_HISTORICO_KEY
} from '../storage/inventarioStorage';

function agregarPorCampo(itens, modo) {
  const mapa = new Map();
  for (const item of itens) {
    let chave = 'Não informado';
    let inc = 1;
    if (modo === 'avariado') {
      chave = item.avariado ? 'Avariado' : 'Sem avaria';
    } else if (modo === 'local') {
      chave = String(item.dados?.local ?? '').trim() || 'Sem local';
    } else if (modo === 'qtd_local') {
      chave = String(item.dados?.local ?? '').trim() || 'Sem local';
      inc = Math.max(0, Number(item.quantidade) || 0);
    } else if (modo === 'grupo') {
      chave = String(item.dados?.grupo ?? '').trim() || 'Sem grupo';
    }
    mapa.set(chave, (mapa.get(chave) || 0) + inc);
  }
  return Array.from(mapa.entries())
    .map(([label, valor]) => ({ label, valor }))
    .sort((a, b) => b.valor - a.valor);
}

function BarraRanking({ titulo, subtitulo, dados, cor = '#1565c0', unidade = '' }) {
  const max = dados[0]?.valor || 1;
  return (
    <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
          <Typography variant="h6" fontWeight={700}>{titulo}</Typography>
          <BarChart color="primary" />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>{subtitulo}</Typography>
        {dados.length === 0 ? (
          <Typography variant="body2" color="text.secondary">Sem dados contados ainda.</Typography>
        ) : (
          <Stack spacing={2}>
            {dados.slice(0, 6).map((d) => (
              <Box key={d.label}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" fontWeight={600} noWrap sx={{ maxWidth: '75%' }}>{d.label}</Typography>
                  <Typography variant="body2" fontWeight={700} color="text.secondary">{d.valor} {unidade}</Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.round((d.valor / max) * 100)}
                  sx={{ height: 10, borderRadius: 5, bgcolor: '#eef2f6', '& .MuiLinearProgress-bar': { bgcolor: cor, borderRadius: 5 } }}
                />
              </Box>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardInventario() {
  const navigate = useNavigate();

  const [baseInfo, setBaseInfo] = useState({ arquivo: '', totalRegistros: 0 });
  const [itensSalvos, setItensSalvos] = useState([]);
  const [cicloAbertoCount, setCicloAbertoCount] = useState(0);
  const [historico, setHistorico] = useState([]);

  useEffect(() => {
    let ativo = true;
    carregarBaseItens().then((base) => {
      if (!ativo) return;
      setBaseInfo({ arquivo: base.arquivo, totalRegistros: base.totalRegistros });
    });

    const conf = lerLocalStorageSeguro(STORAGE_CONFERIDOS_KEY, { itens: [] });
    if (Array.isArray(conf?.itens)) setItensSalvos(conf.itens);

    const ciclo = lerLocalStorageSeguro(STORAGE_CICLO_ATUAL_KEY, []);
    if (Array.isArray(ciclo)) setCicloAbertoCount(ciclo.length);

    const hist = lerLocalStorageSeguro(STORAGE_HISTORICO_KEY, []);
    if (Array.isArray(hist)) setHistorico(hist);

    return () => { ativo = false; };
  }, []);

  const metricas = useMemo(() => {
    const contados = itensSalvos.filter((i) => Boolean(i.contado));
    const totalContados = contados.length;
    const somaUnidades = contados.reduce((acc, i) => acc + Math.max(0, Number(i.quantidade) || 0), 0);
    const avariados = contados.filter((i) => Boolean(i.avariado));
    const totalAvariados = avariados.length;
    const unidadesAvariadas = avariados.reduce((acc, i) => acc + Math.max(0, Number(i.quantidade) || 0), 0);
    const numeroRegistros = Math.max(baseInfo.totalRegistros, totalContados);
    const pendentes = Math.max(0, numeroRegistros - totalContados);
    const taxaAvaria = totalContados > 0 ? ((totalAvariados / totalContados) * 100).toFixed(1) : '0.0';
    const cobertura = numeroRegistros > 0 ? Math.min(100, Math.round((totalContados / numeroRegistros) * 100)) : 0;
    const totalRecontagens = historico.filter((h) => h.tipoAcao === 'Recontagem').length;

    return {
      numeroRegistros,
      totalContados,
      pendentes,
      somaUnidades,
      totalAvariados,
      unidadesAvariadas,
      taxaAvaria,
      cobertura,
      totalRecontagens,
      porLocal: agregarPorCampo(contados, 'local'),
      qtdPorLocal: agregarPorCampo(contados, 'qtd_local'),
      porGrupo: agregarPorCampo(contados, 'grupo'),
      statusAvaria: agregarPorCampo(contados, 'avariado'),
      listaAvariados: avariados
    };
  }, [itensSalvos, baseInfo.totalRegistros, historico]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6f9', py: 5 }}>
      <Container maxWidth="xl">
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2} sx={{ mb: 4 }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box sx={{ bgcolor: '#1565c0', color: 'white', p: 1.5, borderRadius: 3 }}>
              <Assessment fontSize="large" />
            </Box>
            <Box>
              <Typography variant="h4" fontWeight={700}>Dashboard de Inventário</Typography>
              <Typography color="text.secondary">
                {baseInfo.arquivo ? `Base: ${baseInfo.arquivo}` : 'Apenas itens contados e salvos entram na contagem'}
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1.5}>
            <Button variant="outlined" startIcon={<PlaylistAddCheck />} onClick={() => navigate('/inventario')}>
              Selecionar Ciclo
            </Button>
            <Button variant="contained" endIcon={<ArrowForward />} onClick={() => navigate('/conferencia-itens')}>
              Conferir / Recontar
            </Button>
          </Stack>
        </Stack>

        {cicloAbertoCount > 0 && (
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 3 }}>
            Há <strong>{cicloAbertoCount}</strong> item(ns) no ciclo atual ainda não salvos. Eles não entram em <strong>Itens Contados</strong> até salvar.
          </Alert>
        )}

        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography color="text.secondary" fontWeight={600}>Número de Registros</Typography>
                  <Inventory2 color="primary" />
                </Stack>
                <Typography variant="h3" fontWeight={800} sx={{ my: 1 }}>{metricas.numeroRegistros}</Typography>
                <Typography variant="body2" color="text.secondary">Pendentes: <strong>{metricas.pendentes}</strong></Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography color="text.secondary" fontWeight={600}>Itens Contados</Typography>
                  <FactCheck color="success" />
                </Stack>
                <Typography variant="h3" fontWeight={800} color="success.main" sx={{ my: 1 }}>{metricas.totalContados}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Unidades somadas: <strong>{metricas.somaUnidades}</strong>
                </Typography>
                <LinearProgress variant="determinate" value={metricas.cobertura} color="success" sx={{ height: 8, borderRadius: 4 }} />
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography color="text.secondary" fontWeight={600}>Estavam Avariados</Typography>
                  <ReportProblem color="error" />
                </Stack>
                <Typography variant="h3" fontWeight={800} color="error.main" sx={{ my: 1 }}>{metricas.totalAvariados}</Typography>
                <Chip size="small" color="error" variant="outlined" label={`${metricas.taxaAvaria}% (${metricas.unidadesAvariadas} un.)`} />
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <BarraRanking titulo="Itens Contados por Local" subtitulo="Distribuição de itens conferidos" dados={metricas.porLocal} unidade="itens" />
          </Grid>
          <Grid item xs={12} md={6}>
            <BarraRanking titulo="Unidades por Local" subtitulo="Soma das quantidades conferidas" dados={metricas.qtdPorLocal} cor="#2e7d32" unidade="un." />
          </Grid>
          <Grid item xs={12} md={6}>
            <BarraRanking titulo="Itens por Grupo" subtitulo="Agrupamento dos itens conferidos" dados={metricas.porGrupo} cor="#6a1b9a" unidade="itens" />
          </Grid>
          <Grid item xs={12} md={6}>
            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="h6" fontWeight={700}>Avariados vs. Sem Avaria</Typography>
                  <PieChart color="error" />
                </Stack>
                <Stack spacing={2}>
                  {metricas.statusAvaria.map((s) => {
                    const pct = metricas.totalContados > 0 ? Math.round((s.valor / metricas.totalContados) * 100) : 0;
                    return (
                      <Box key={s.label}>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                          <Typography variant="body2" fontWeight={600}>{s.label}</Typography>
                          <Typography variant="body2" fontWeight={700}>{s.valor} ({pct}%)</Typography>
                        </Stack>
                        <LinearProgress variant="determinate" value={pct} color={s.label === 'Avariado' ? 'error' : 'success'} sx={{ height: 10, borderRadius: 5 }} />
                      </Box>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Grid container spacing={3}>
          {metricas.listaAvariados.length > 0 && (
            <Grid item xs={12} lg={6}>
              <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Avariados ({metricas.listaAvariados.length})</Typography>
                  <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 320 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Nome / Descrição</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Local</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Qtd.</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {metricas.listaAvariados.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>{item.dados?.nome || item.id}</TableCell>
                            <TableCell>{item.dados?.local || '-'}</TableCell>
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
                  <Typography variant="h6" fontWeight={700}>Últimas Ações ({historico.length})</Typography>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 320 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Data</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Nome</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Qtd.</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {historico.slice(0, 10).map((h) => (
                        <TableRow key={h.historicoId}>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>{h.dataFormatada}</TableCell>
                          <TableCell>{h.tipoAcao}</TableCell>
                          <TableCell>{h.nome}</TableCell>
                          <TableCell>{h.quantidade}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}