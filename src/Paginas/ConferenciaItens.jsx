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
  Chip
} from '@mui/material';
import { ArrowBack, Save } from '@mui/icons-material';

const STORAGE_SELECIONADOS_KEY = 'dsgo_itens_selecionados_v1';
const STORAGE_CONFERIDOS_KEY = 'dsgo_itens_conferidos_v1';

export function ConferenciaItens() {
  const location = useLocation();
  const navigate = useNavigate();

  const [itens, setItens] = useState([]);
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    if (Array.isArray(location.state?.itensSelecionados) && location.state.itensSelecionados.length > 0) {
      setItens(location.state.itensSelecionados);
      return;
    }

    try {
      const salvo = localStorage.getItem(STORAGE_SELECIONADOS_KEY);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) {
          setItens(parsed);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar itens do localStorage:', err);
    }
  }, [location.state]);

  function atualizarQuantidade(id, valor) {
    const numero = Math.max(0, Number.parseInt(valor, 10) || 0);
    setItens((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantidade: numero } : item))
    );
  }

  function atualizarAvariado(id, avariadoBool) {
    setItens((prev) =>
      prev.map((item) => (item.id === id ? { ...item, avariado: avariadoBool } : item))
    );
  }

  function salvarConferencia() {
    try {
      const payload = {
        atualizadoEm: new Date().toISOString(),
        totalItens: itens.length,
        totalAvariados: itens.filter((i) => i.avariado).length,
        itens
      };
      localStorage.setItem(STORAGE_CONFERIDOS_KEY, JSON.stringify(payload));
      setMensagem('Conferência (quantidade e avaria) salva no localStorage com sucesso!');
    } catch (err) {
      console.error('Erro ao salvar conferência:', err);
      setMensagem('Erro ao salvar no localStorage.');
    }
  }

  // Exibe colunas principais primeiro para não estourar a largura da tabela
  const chavesResumo = itens[0]?.dados ? Object.keys(itens[0].dados).slice(0, 4) : [];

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
              Conferência de Itens
            </Typography>
            <Typography color="text.secondary">
              Informe a quantidade e se o item está avariado ou não
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5}>
            <Button
              variant="outlined"
              startIcon={<ArrowBack />}
              onClick={() => navigate(-1)}
            >
              Voltar
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Save />}
              disabled={itens.length === 0}
              onClick={salvarConferencia}
            >
              Salvar conferência
            </Button>
          </Stack>
        </Stack>

        {mensagem && (
          <Alert severity="success" sx={{ mb: 3 }}>
            {mensagem}
          </Alert>
        )}

        {itens.length === 0 ? (
          <Alert severity="info">
            Nenhum item selecionado foi enviado para esta tela.
          </Alert>
        ) : (
          <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e0e5eb' }}>
            <CardContent>
              <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
                <Chip label={`${itens.length} itens selecionados`} color="primary" />
                <Chip
                  label={`${itens.filter((i) => i.avariado).length} avariados`}
                  color={itens.some((i) => i.avariado) ? 'error' : 'default'}
                  variant="outlined"
                />
              </Stack>

              <TableContainer component={Paper} elevation={0}>
                <Table>
                  <TableHead>
                    <TableRow>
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
                    {itens.map((item) => (
                      <TableRow key={item.id} hover>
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
            </CardContent>
          </Card>
        )}
      </Container>
    </Box>
  );
}