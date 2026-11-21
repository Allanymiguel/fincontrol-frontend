import { criarPlano } from '../testing/planos-falsos';
import { modulosDoPlano } from './plano.model';

describe('modulosDoPlano', () => {
  it('lista os modulos liberados na ordem da tabela', () => {
    const plano = criarPlano({ liberaRecorrencias: true, liberaFiscal: true, liberaExportacao: true });

    expect(modulosDoPlano(plano)).toEqual(['Recorrências', 'Fiscal', 'Exportação']);
  });

  it('lista so os liberados', () => {
    expect(modulosDoPlano(criarPlano({ liberaFiscal: true }))).toEqual(['Fiscal']);
  });

  it('devolve lista vazia quando o plano nao libera nenhum modulo', () => {
    expect(modulosDoPlano(criarPlano())).toEqual([]);
  });
});
