import { ImagemPlano, Plano } from '../models/plano.model';

// Planos de exemplo para os testes: so o que muda vai no parametro
export function criarPlano(parcial: Partial<Plano> = {}): Plano {
  return {
    id: 1,
    nome: 'Essencial',
    precoMensal: 19.9,
    precoAnual: 199,
    limiteTransacoes: 500,
    limiteMetas: 5,
    liberaRecorrencias: false,
    liberaFiscal: false,
    liberaExportacao: false,
    ativo: true,
    imagem: null,
    ...parcial,
  };
}

export function criarImagem(parcial: Partial<ImagemPlano> = {}): ImagemPlano {
  return {
    nome: 'essencial.png',
    tipo: 'image/png',
    tamanho: 512 * 1024,
    enviadaEm: '2026-11-21T14:03:27',
    versao: '3f2a1c9e-8b7d-4e6f-9a01-23456789abcd',
    ...parcial,
  };
}
