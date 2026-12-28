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
import {
  carregarBaseItens,
  lerLocalStorageSeguro,
  salvarLocalStorageSeguro,
  STORAGE_CICLO_ATUAL_KEY,
  STORAGE_CONFERIDOS_KEY,
  STORAGE_HISTORICO_KEY
} from '../storage/inventarioStorage';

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

function pegarCampo(dados, chaves) {
  for (const chave of chaves) {
    const val = dados?.[chave];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function compactarDadosItem(dados = {}) {
  return {
    codigo: pegarCampo(dados, ['codigo', 'código', 'cod', 'sku', 'c_SKU', 'ean', 'EAN', 'isbn', 'ISBN']),
    nome: pegarCampo(dados, ['nome', 'descricao', 'descrição', 'Descricao_Produto_M', 'titulo', 'título']),
    referencia: pegarCampo(dados, ['referencia', 'referência', 'autor', 'Nome_Fantasia', 'marca']),
    local: pegarCampo(dados, ['local', 'localizacao', 'localização', 'estante', 'Departamento', 'setor']),
    grupo: pegarCampo(dados, ['grupo', 'categoria', 'familia', 'família', 'Família']),
    destaque: pegarCampo(dados, ['destaque', 'marca_propria', 'c_Marca_Propria'])
  };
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
    let ativo = true;

    carregarBaseItens().then((base) => {
      if (ativo && base.totalRegistros > 0) {
        setTotalBase(base.totalRegistros);
      }
    });

    const confSalvo = lerLocalStorageSeguro(STORAGE_CONFERIDOS_KEY, { itens: [] });
    if (Array.isArray(confSalvo?.itens)) {
      setConferidosSalvos(confSalvo.itens);
    }

    const histSalvo = lerLocalStorageSeguro(STORAGE_HISTORICO_KEY, []);
    if (Array.isArray(histSalvo)) {
      setHistorico(histSalvo);
    }

    const candidatos =
      Array.isArray(location.state?.itensSelecionados) &&
      location.state.itensSelecionados.length > 0
        ? location.state.itensSelecionados
        : lerLocalStorageSeguro(STORAGE_CICLO_ATUAL_KEY, []);

    if (Array.isArray(candidatos)) {
      setItensCiclo(
        candidatos.map((item) => ({
          ...item,
          quantidade: 0,
          avariado: Boolean(item.avariado),
          contado: false
        }))
      );
    }

    return () => {
      ativo = false;
    };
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

  function abrirRecontagem(itemBase) {
    setMensagem('');
    setErro('');

    const chave = itemBase.chaveItem || itemBase.id;
    const novaLinha = {
      id: chave,
      chaveItem: chave,
      rowId: itemBase.rowId,
      dados: compactarDadosItem(itemBase.dados),
      quantidade: 0,
      avariado: false,
      contado: false,
      tipoAcao: 'Recontagem',
      contagemAnterior: {
        quantidade: itemBase.quantidade,
        avariado: itemBase.avariado,
        atualizadoEm: itemBase.atualizadoEm
      }
    };

    setItensCiclo((prev) => {
      const existe = prev.some((i) => i.id === chave);
      const atualizado = existe
        ? prev.map((i) => (i.id === chave ? novaLinha : i))
        : [novaLinha, ...prev];
      salvarLocalStorageSeguro(STORAGE_CICLO_ATUAL_KEY, atualizado);
      return atualizado;
    });
  }

  function salvarConferencia() {
    setMensagem('');
    setErro('');
    if (itensCiclo.length === 0) return;

    const agoraIso = new Date().toISOString();
    const mapaConsolidado = new Map(
      conferidosSalvos.map((item) => [item.chaveItem || item.id, item])
    );
    const novasLinhasHistorico = [];

    itensCiclo.forEach((item, idx) => {
      const chave = item.chaveItem || item.id;
      const jaExistia = mapaConsolidado.has(chave);
      const tipoAcaoFinal =
        item.tipoAcao === 'Recontagem' || jaExistia ? 'Recontagem' : 'Contagem inicial';

      const compactado = compactarDadosItem(item.dados);
      const qtd = Math.max(0, Number.parseInt(item.quantidade, 10) || 0);
      const avariado = Boolean(item.avariado);

      mapaConsolidado.set(chave, {
        id: chave,
        chaveItem: chave,
        rowId: item.rowId,
        dados: compactado,
        quantidade: qtd,
        avariado,
        contado: true,
        tipoAcao: tipoAcaoFinal,
        atualizadoEm: agoraIso
      });

      novasLinhasHistorico.push({
        historicoId: `${agoraIso}-${chave}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        dataHora: agoraIso,
        dataFormatada: formatarDataHora(agoraIso),
        tipoAcao: tipoAcaoFinal,
        chaveItem: chave,
        codigo: compactado.codigo || '-',
        nome: compactado.nome || '-',
        local: compactado.local || '-',
        quantidade: qtd,
        avariado
      });
    });

    const listaConsolidada = Array.from(mapaConsolidado.values());
    const historicoAtualizado = [...novasLinhasHistorico, ...historico];

    const payloadConferidos = {
      atualizadoEm: agoraIso,
      totalBase,
      totalContados: listaConsolidada.filter((i) => i.contado).length,
      totalAvariados: listaConsolidada.filter((i) => i.contado && i.avariado).length,
      itens: listaConsolidada
    };

    const okConf = salvarLocalStorageSeguro(STORAGE_CONFERIDOS_KEY, payloadConferidos);
    const okHist = salvarLocalStorageSeguro(STORAGE_HISTORICO_KEY, historicoAtualizado);

    if (!okConf || !okHist) {
      setErro('Não foi possível salvar no localStorage (limite de espaço atingido).');
      return;
    }

    try {
      localStorage.removeItem(STORAGE_CICLO_ATUAL_KEY);
    } catch {
      // ignora
    }

    setConferidosSalvos(listaConsolidada);
    setHistorico(historicoAtualizado);
    setItensCiclo([]);
    setMensagem(
      `${novasLinhasHistorico.length} item(ns) salvo(s). A contagem foi feita em ${formatarDataHora(agoraIso)}.`
    );
  }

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
              Conferência e Recontagem
            </Typography>
            <Typography color="text.secondary">
              Preencha a quantidade (inicia em 0) e o estado de avaria. Cada salvamento gera uma linha no histórico.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5} flexWrap="wrap">
            <Button variant="outlined" startIcon={<PlaylistAdd />} onClick={() => navigate('/inventario')}>
              Novo ciclo
            </Button>
            <Button variant="outlined" startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
              Voltar
            </Button>
            <Button
              variant="contained"
              startIcon={<Save />}
              disabled={itensCiclo.length === 0}
              onClick={salvarConferencia}
            >
              Salvar contagem ({itensCiclo.length})
            </Button>
          </Stack>
        </Stack>

        {mensagem && <Alert severity="success" sx={{ mb: 3 }}>{mensagem}</Alert>}
        {erro && <Alert severity="error" sx={{ mb: 3 }}>{erro}</Alert>}

        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} sx={{ mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Ciclo Atual
              </Typography>
              <Stack direction="row" spacing={1.5}>
                <Chip label={`${itensCiclo.length} no ciclo`} color="primary" />
                <Chip label={`${conferidosSalvos.filter((i) => i.contado).length} já contabilizados`} color="success" variant="outlined" />
                <Chip label={`${itensCiclo.filter((i) => i.avariado).length} avariados`} color="error" variant="outlined" />
              </Stack>
            </Stack>

            {itensCiclo.length === 0 ? (
              <Alert severity="info">
                Nenhum item em aberto neste ciclo. Clique em <strong>Novo ciclo</strong> ou em <strong>Recontar</strong> em um item já conferido.
              </Alert>
            ) : (
              <TableContainer component={Paper} elevation={0}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Ação</TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Código</TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Nome / Descrição</TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Local</TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Quantidade</TableCell>
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#1565c0', color: 'white' }}>Avariado?</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {itensCiclo.map((item) => {
                      const comp = compactarDadosItem(item.dados);
                      return (
                        <TableRow key={item.id} hover>
                          <TableCell>
                            <Chip
                              size="small"
                              color={item.tipoAcao === 'Recontagem' ? 'warning' : 'info'}
                              label={item.tipoAcao || 'Contagem inicial'}
                            />
                          </TableCell>
                          <TableCell>{comp.codigo || item.id}</TableCell>
                          <TableCell>{comp.nome || '-'}</TableCell>
                          <TableCell>{comp.local || '-'}</TableCell>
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
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        {conferidosSalvos.length > 0 && (
          <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb', mb: 4 }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                <Replay color="warning" />
                <Typography variant="h6" fontWeight={700}>
                  Itens Já Contados (Abrir Recontagem)
                </Typography>
              </Stack>
              <TableContainer component={Paper} elevation={0}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Código</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Nome / Descrição</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Última Qtd.</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Avariado</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Data</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {conferidosSalvos.map((item) => (
                      <TableRow key={item.id} hover>
                        <TableCell>{item.dados?.codigo || item.id}</TableCell>
                        <TableCell>{item.dados?.nome || '-'}</TableCell>
                        <TableCell>{item.quantidade}</TableCell>
                        <TableCell>{item.avariado ? 'Sim' : 'Não'}</TableCell>
                        <TableCell>{formatarDataHora(item.atualizadoEm)}</TableCell>
                        <TableCell>
                          <Button size="small" variant="outlined" color="warning" onClick={() => abrirRecontagem(item)}>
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

        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
              <History color="primary" />
              <Typography variant="h6" fontWeight={700}>
                Histórico de Contagens e Recontagens ({historico.length})
              </Typography>
            </Stack>
            <Divider sx={{ mb: 2 }} />
            {historico.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Nenhuma contagem registrada ainda.
              </Typography>
            ) : (
              <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 420 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Registro de Data</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ação</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Código</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Nome / Descrição</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Local</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Qtd.</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Avariado</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {historico.map((linha) => (
                      <TableRow key={linha.historicoId} hover>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          A contagem foi feita em <strong>{linha.dataFormatada}</strong>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={linha.tipoAcao === 'Recontagem' ? 'warning' : 'primary'}
                            variant="outlined"
                            label={linha.tipoAcao}
                          />
                        </TableCell>
                        <TableCell>{linha.codigo}</TableCell>
                        <TableCell>{linha.nome}</TableCell>
                        <TableCell>{linha.local}</TableCell>
                        <TableCell>{linha.quantidade}</TableCell>
                        <TableCell>{linha.avariado ? 'Sim' : 'Não'}</TableCell>
                      </TableRow>
                    ))}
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