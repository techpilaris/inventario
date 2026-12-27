import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  Paper,
  TextField,
  FormControl,
  Select,
  MenuItem,
  Stack,
  Container,
  Alert,
  Chip,
  Divider
} from '@mui/material';
import { ArrowBack, Save, Replay, History, PlaylistAdd } from '@mui/icons-material';

const STORAGE_BASE_PRODUTOS_KEY = 'dsgo_base_produtos_v1';
const STORAGE_SELECIONADOS_KEY = 'dsgo_itens_selecionados_v1';
const STORAGE_CONFERIDOS_KEY = 'dsgo_itens_conferidos_v1';
const STORAGE_HISTORICO_KEY = 'dsgo_historico_contagens_v1';

function formatarDataHora(isoString) {
  if (!isoString) return '-';
  const data = new Date(isoString);
  if (Number.isNaN(data.getTime())) return isoString;
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export function ConferenciaItens() {
  const location = useLocation();
  const navigate = useNavigate();

  const [itensCiclo, setItensCiclo] = useState([]);
  const [conferidosSalvos, setConferidosSalvos] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [totalBase, setTotalBase] = useState(0);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    try {
      const baseSalva = localStorage.getItem(STORAGE_BASE_PRODUTOS_KEY);
      if (baseSalva) {
        const parsedBase = JSON.parse(baseSalva);
        if (typeof parsedBase?.totalRegistros === 'number') {
          setTotalBase(parsedBase.totalRegistros);
        }
      }

      const confSalvo = localStorage.getItem(STORAGE_CONFERIDOS_KEY);
      if (confSalvo) {
        const parsedConf = JSON.parse(confSalvo);
        if (Array.isArray(parsedConf?.itens)) {
          setConferidosSalvos(parsedConf.itens);
        }
      }

      const histSalvo = localStorage.getItem(STORAGE_HISTORICO_KEY);
      if (histSalvo) {
        const parsedHist = JSON.parse(histSalvo);
        if (Array.isArray(parsedHist)) {
          setHistorico(parsedHist);
        }
      }

      const candidatos =
        Array.isArray(location.state?.itensSelecionados) &&
        location.state.itensSelecionados.length > 0
          ? location.state.itensSelecionados
          : (() => {
              const selSalvo = localStorage.getItem(STORAGE_SELECIONADOS_KEY);
              return selSalvo ? JSON.parse(selSalvo) : [];
            })();

      if (Array.isArray(candidatos)) {
        // Garante inicialização em 0 ao carregar um ciclo
        const normalizados = candidatos.map((item) => ({
          ...item,
          quantidade: Number.isFinite(Number(item.quantidade)) ? Number(item.quantidade) : 0,
          avariado: Boolean(item.avariado),
          contado: false
        }));
        setItensCiclo(normalizados);
      }
    } catch (err) {
      console.error('Erro ao carregar dados na ConferenciaItens:', err);
      setErro('Erro ao carregar os itens do ciclo.');
    }
  }, [location.state]);

  function atualizarQuantidade(id, valor) {
    const numero = Math.max(0, Number.parseInt(valor, 10) || 0);
    setItensCiclo((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantidade: numero } : item))
    );
  }

  function atualizarAvariado(id, avariadoBool) {
    setItensCiclo((prev) =>
      prev.map((item) => (item.id === id ? { ...item, avariado: avariadoBool } : item))
    );
  }

  // Abre uma nova ação de recontagem para um item que já foi contado antes (na sessão atual ou salvo)
  function abrirRecontagem(itemBase, origemSalva = false) {
    setMensagem('');
    setErro('');

    setItensCiclo((prev) => {
      const existente = prev.find((i) => i.id === itemBase.id);
      const novaLinhaRecontagem = {
        id: itemBase.id,
        chaveProduto: itemBase.chaveProduto || itemBase.id,
        rowId: itemBase.rowId,
        dados: itemBase.dados,
        quantidade: 0, // Reinicia em 0 para a nova recontagem
        avariado: false,
        contado: false,
        tipoAcao: 'Recontagem',
        contagemAnterior: origemSalva
          ? {
              quantidade: itemBase.quantidade,
              avariado: itemBase.avariado,
              atualizadoEm: itemBase.atualizadoEm
            }
          : itemBase.contagemAnterior || null
      };

      if (existente) {
        return prev.map((i) => (i.id === itemBase.id ? novaLinhaRecontagem : i));
      }
      return [novaLinhaRecontagem, ...prev];
    });
  }

  function salvarConferencia() {
    setMensagem('');
    setErro('');

    if (itensCiclo.length === 0) return;

    const agoraIso = new Date().toISOString();
    const mapaConsolidado = new Map(
      conferidosSalvos.map((item) => [item.chaveProduto || item.id, item])
    );
    const novasLinhasHistorico = [];

    itensCiclo.forEach((item, idx) => {
      const chave = item.chaveProduto || item.id;
      const jaExistiaConsolidado = mapaConsolidado.has(chave);
      const tipoAcaoFinal =
        item.tipoAcao === 'Recontagem' || jaExistiaConsolidado
          ? 'Recontagem'
          : 'Contagem inicial';

      const registroConsolidado = {
        id: chave,
        chaveProduto: chave,
        rowId: item.rowId,
        dados: item.dados || {},
        quantidade: Math.max(0, Number.parseInt(item.quantidade, 10) || 0),
        avariado: Boolean(item.avariado),
        contado: true, // Apenas itens salvos entram na contabilidade de itens contados
        tipoAcao: tipoAcaoFinal,
        atualizadoEm: agoraIso
      };

      mapaConsolidado.set(chave, registroConsolidado);

      novasLinhasHistorico.push({
        historicoId: `${agoraIso}-${chave}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        dataHora: agoraIso,
        dataFormatada: formatarDataHora(agoraIso),
        tipoAcao: tipoAcaoFinal,
        chaveProduto: chave,
        sku: item.dados?.c_SKU || '-',
        descricao: item.dados?.Descricao_Produto_M || item.dados?.Nome_Fantasia || '-',
        departamento: item.dados?.Departamento || '-',
        quantidade: registroConsolidado.quantidade,
        avariado: registroConsolidado.avariado
      });
    });

    const listaConsolidada = Array.from(mapaConsolidado.values());
    const historicoAtualizado = [...novasLinhasHistorico, ...historico];

    try {
      const payloadConferidos = {
        atualizadoEm: agoraIso,
        totalBase,
        totalContados: listaConsolidada.filter((i) => i.contado).length,
        totalAvariados: listaConsolidada.filter((i) => i.contado && i.avariado).length,
        itens: listaConsolidada
      };

      localStorage.setItem(STORAGE_CONFERIDOS_KEY, JSON.stringify(payloadConferidos));
      localStorage.setItem(STORAGE_HISTORICO_KEY, JSON.stringify(historicoAtualizado));
      localStorage.removeItem(STORAGE_SELECIONADOS_KEY);

      setConferidosSalvos(listaConsolidada);
      setHistorico(historicoAtualizado);
      setItensCiclo([]);
      setMensagem(
        `${novasLinhasHistorico.length} registro(s) salvo(s) e ${novasLinhasHistorico.length} linha(s) adicionada(s) ao histórico em ${formatarDataHora(agoraIso)}.`
      );
    } catch (err) {
      console.error('Erro ao salvar conferência/histórico:', err);
      setErro('Não foi possível salvar no localStorage.');
    }
  }

  const chavesResumo = itensCiclo[0]?.dados
    ? Object.keys(itensCiclo[0].dados).slice(0, 4)
    : conferidosSalvos[0]?.dados
      ? Object.keys(conferidosSalvos[0].dados).slice(0, 4)
      : [];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6f9', py: 5 }}>
      <Container maxWidth="xl">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Conferência e Recontagem de Itens
            </Typography>
            <Typography color="text.secondary">
              Preencha a quantidade (inicia em 0) e se está avariado. Cada ação gera uma linha no histórico com a data.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5} flexWrap="wrap">
            <Button
              variant="outlined"
              startIcon={<PlaylistAdd />}
              onClick={() => navigate('/inventario')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Selecionar mais produtos (Novo Ciclo)
            </Button>
            <Button
              variant="outlined"
              startIcon={<ArrowBack />}
              onClick={() => navigate(-1)}
              sx={{ textTransform: 'none' }}
            >
              Voltar
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Save />}
              disabled={itensCiclo.length === 0}
              onClick={salvarConferencia}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Salvar contagem ({itensCiclo.length})
            </Button>
          </Stack>
        </Stack>

        {mensagem && (
          <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
            {mensagem}
          </Alert>
        )}

        {erro && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {erro}
          </Alert>
        )}

        {/* Ciclo ativo de contagem / recontagem */}
        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} sx={{ mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Ciclo Atual de Contagem / Recontagem
              </Typography>
              <Stack direction="row" spacing={1.5}>
                <Chip label={`${itensCiclo.length} no ciclo atual`} color="primary" />
                <Chip
                  label={`${conferidosSalvos.filter((i) => i.contado).length} já contabilizados`}
                  color="success"
                  variant="outlined"
                />
                <Chip
                  label={`${itensCiclo.filter((i) => i.avariado).length} avariados neste ciclo`}
                  color={itensCiclo.some((i) => i.avariado) ? 'error' : 'default'}
                  variant="outlined"
                />
              </Stack>
            </Stack>

            {itensCiclo.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: 2 }}>
                Nenhum item em aberto neste ciclo. Vá para <strong>Selecionar mais produtos (Novo Ciclo)</strong> ou clique em <strong>Recontar</strong> em um item já conferido abaixo.
              </Alert>
            ) : (
              <TableContainer component={Paper} elevation={0}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>
                        Ação
                      </TableCell>
                      {chavesResumo.map((chave) => (
                        <TableCell key={chave} sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>
                          {chave}
                        </TableCell>
                      ))}
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>
                        Quantidade
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>
                        Avariado?
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {itensCiclo.map((item) => (
                      <TableRow key={item.id} hover>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          <Chip
                            size="small"
                            color={item.tipoAcao === 'Recontagem' ? 'warning' : 'info'}
                            label={item.tipoAcao || 'Contagem inicial'}
                          />
                        </TableCell>
                        {chavesResumo.map((chave) => (
                          <TableCell key={chave}>{item.dados?.[chave] ?? ''}</TableCell>
                        ))}
                        <TableCell sx={{ width: 140 }}>
                          <TextField
                            type="number"
                            size="small"
                            inputProps={{ min: 0 }}
                            value={item.quantidade}
                            onChange={(e) => atualizarQuantidade(item.id, e.target.value)}
                          />
                        </TableCell>
                        <TableCell sx={{ width: 160 }}>
                          <FormControl size="small" fullWidth>
                            <Select
                              value={item.avariado ? 'sim' : 'nao'}
                              onChange={(e) => atualizarAvariado(item.id, e.target.value === 'sim')}
                            >
                              <MenuItem value="nao">Não</MenuItem>
                              <MenuItem value="sim">Sim</MenuItem>
                            </Select>
                          </FormControl>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        {/* Produtos já contados: permite abrir nova ação de recontagem */}
        {conferidosSalvos.length > 0 && (
          <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', mb: 4 }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                <Replay color="warning" />
                <Typography variant="h6" fontWeight={700}>
                  Produtos Já Contados (Abrir Nova Recontagem)
                </Typography>
              </Stack>

              <TableContainer component={Paper} elevation={0}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Descrição</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Última Qtd.</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Avariado</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Última Contagem</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {conferidosSalvos.map((item) => (
                      <TableRow key={item.id} hover>
                        <TableCell>{item.dados?.c_SKU || item.id}</TableCell>
                        <TableCell>{item.dados?.Descricao_Produto_M || item.dados?.Nome_Fantasia || '-'}</TableCell>
                        <TableCell>{item.quantidade}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={item.avariado ? 'error' : 'success'}
                            variant="outlined"
                            label={item.avariado ? 'Sim' : 'Não'}
                          />
                        </TableCell>
                        <TableCell>{formatarDataHora(item.atualizadoEm)}</TableCell>
                        <TableCell>
                          <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            startIcon={<Replay />}
                            onClick={() => abrirRecontagem(item, true)}
                          >
                            Recontar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        )}

        {/* Histórico de linhas a cada ação de contagem ou recontagem */}
        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <History color="primary" />
                <Typography variant="h6" fontWeight={700}>
                  Histórico de Contagens e Recontagens ({historico.length})
                </Typography>
              </Stack>
            </Stack>
            <Divider sx={{ mb: 2 }} />

            {historico.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Nenhuma ação de contagem ou recontagem registrada ainda. Ao salvar uma contagem, cada item gera uma linha aqui com o dia e horário.
              </Typography>
            ) : (
              <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 420 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Data e Hora</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Produto</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Departamento</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Quantidade</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Avariado</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Nova Recontagem</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {historico.map((linha) => {
                      const itemRef = conferidosSalvos.find(
                        (c) => (c.chaveProduto || c.id) === linha.chaveProduto
                      );
                      return (
                        <TableRow key={linha.historicoId} hover>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            A contagem foi feita em <strong>{linha.dataFormatada}</strong>
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            <Chip
                              size="small"
                              color={linha.tipoAcao === 'Recontagem' ? 'warning' : 'primary'}
                              variant="outlined"
                              label={linha.tipoAcao}
                            />
                          </TableCell>
                          <TableCell>{linha.sku}</TableCell>
                          <TableCell>{linha.descricao}</TableCell>
                          <TableCell>{linha.departamento}</TableCell>
                          <TableCell>{linha.quantidade}</TableCell>
                          <TableCell>{linha.avariado ? 'Sim' : 'Não'}</TableCell>
                          <TableCell>
                            {itemRef && (
                              <Button
                                size="small"
                                variant="text"
                                color="warning"
                                onClick={() => abrirRecontagem(itemRef, true)}
                              >
                                Recontar
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}