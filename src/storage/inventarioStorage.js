export const STORAGE_META_BASE_KEY = 'inv_base_meta_v1';
export const STORAGE_CICLO_ATUAL_KEY = 'inv_ciclo_atual_v1';
export const STORAGE_CONFERIDOS_KEY = 'inv_itens_conferidos_v1';
export const STORAGE_HISTORICO_KEY = 'inv_historico_contagens_v1';

const DB_NAME = 'InventarioGeralDB';
const DB_VERSION = 1;
const STORE_BASE = 'base_itens';

function abrirDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BASE)) {
        db.createObjectStore(STORE_BASE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function salvarBaseItens(payload) {
  const meta = {
    arquivo: payload.arquivo || '',
    colunas: payload.colunas || [],
    totalRegistros: Array.isArray(payload.dados) ? payload.dados.length : 0,
    atualizadoEm: new Date().toISOString()
  };

  try {
    localStorage.setItem(STORAGE_META_BASE_KEY, JSON.stringify(meta));
  } catch (e) {
    console.warn('Falha ao salvar metadados no localStorage:', e);
  }

  try {
    const db = await abrirDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BASE, 'readwrite');
      tx.objectStore(STORE_BASE).put({ id: 'atual', ...payload });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return { ok: true, armazenamento: 'indexeddb' };
  } catch (err) {
    console.warn('IndexedDB indisponível; base fica apenas em memória:', err);
    return { ok: false, armazenamento: 'memoria' };
  }
}

export async function carregarBaseItens() {
  let meta = null;
  try {
    const raw = localStorage.getItem(STORAGE_META_BASE_KEY);
    if (raw) meta = JSON.parse(raw);
  } catch {
    meta = null;
  }

  try {
    const db = await abrirDB();
    const registro = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BASE, 'readonly');
      const req = tx.objectStore(STORE_BASE).get('atual');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (registro && Array.isArray(registro.dados)) {
      return {
        arquivo: registro.arquivo || meta?.arquivo || '',
        colunas: registro.colunas || meta?.colunas || [],
        dados: registro.dados,
        totalRegistros: registro.dados.length
      };
    }
  } catch (err) {
    console.warn('Não foi possível ler base do IndexedDB:', err);
  }

  return {
    arquivo: meta?.arquivo || '',
    colunas: meta?.colunas || [],
    dados: [],
    totalRegistros: meta?.totalRegistros || 0
  };
}

export function lerLocalStorageSeguro(chave, fallback) {
  try {
    const raw = localStorage.getItem(chave);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Erro ao ler ${chave}:`, err);
    return fallback;
  }
}

export function salvarLocalStorageSeguro(chave, valor, limiteHistorico = 1000) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch (err) {
    if (chave === STORAGE_HISTORICO_KEY && Array.isArray(valor)) {
      const reduzido = valor.slice(0, limiteHistorico);
      try {
        localStorage.setItem(chave, JSON.stringify(reduzido));
        return true;
      } catch {
        return false;
      }
    }
    console.error(`Quota excedida ao salvar ${chave}:`, err);
    return false;
  }
}