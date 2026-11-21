import { HttpErrorResponse } from '@angular/common/http';
import {
  ACEITA_IMAGEM,
  LIMITE_IMAGEM_BYTES,
  formatarTamanho,
  mensagemDeErroDoEnvio,
  validarImagem,
} from './arquivo';

describe('validarImagem', () => {
  it('aceita JPEG, PNG e WebP dentro do limite', () => {
    expect(validarImagem({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validarImagem({ type: 'image/png', size: 1000 })).toBeNull();
    expect(validarImagem({ type: 'image/webp', size: 1000 })).toBeNull();
  });

  it('recusa GIF, SVG e tipo desconhecido', () => {
    const mensagem = 'Envie uma imagem JPEG, PNG ou WebP.';
    expect(validarImagem({ type: 'image/gif', size: 1000 })).toBe(mensagem);
    expect(validarImagem({ type: 'image/svg+xml', size: 1000 })).toBe(mensagem);
    expect(validarImagem({ type: '', size: 1000 })).toBe(mensagem);
  });

  it('aceita exatamente 2 MiB e recusa 1 byte a mais', () => {
    expect(LIMITE_IMAGEM_BYTES).toBe(2_097_152);
    expect(validarImagem({ type: 'image/png', size: LIMITE_IMAGEM_BYTES })).toBeNull();
    expect(validarImagem({ type: 'image/png', size: LIMITE_IMAGEM_BYTES + 1 })).toBe(
      'A imagem pode ter no máximo 2 MB.',
    );
  });

  it('recusa arquivo vazio', () => {
    expect(validarImagem({ type: 'image/png', size: 0 })).toBe('O arquivo está vazio.');
  });

  it('expoe os tipos aceitos para o atributo accept', () => {
    expect(ACEITA_IMAGEM).toBe('image/jpeg,image/png,image/webp');
  });
});

describe('formatarTamanho', () => {
  it('formata em bytes, KB e MB com virgula', () => {
    expect(formatarTamanho(850)).toBe('850 bytes');
    expect(formatarTamanho(512 * 1024)).toBe('512 KB');
    expect(formatarTamanho(1536 * 1024)).toBe('1,5 MB');
    expect(formatarTamanho(LIMITE_IMAGEM_BYTES)).toBe('2,0 MB');
  });
});

describe('mensagemDeErroDoEnvio', () => {
  const erro = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

  it('sem resposta do servidor (status 0)', () => {
    expect(mensagemDeErroDoEnvio(erro(0))).toBe('Sem conexão com o servidor.');
  });

  it('corpo grande demais (413)', () => {
    expect(mensagemDeErroDoEnvio(erro(413))).toBe('A imagem pode ter no máximo 2 MB.');
  });

  it('armazenamento fora do ar (503): usa o detail do back ou a mensagem padrao', () => {
    expect(mensagemDeErroDoEnvio(erro(503, { detail: 'O armazenamento caiu.' }))).toBe('O armazenamento caiu.');
    expect(mensagemDeErroDoEnvio(erro(503))).toBe(
      'O armazenamento de imagens está indisponível no momento. Tente novamente.',
    );
  });

  it('validacao do back no campo arquivo tem prioridade sobre o detail', () => {
    const problem = {
      status: 400,
      detail: 'Dados inválidos',
      errors: [{ field: 'arquivo', message: 'Envie uma imagem JPEG, PNG ou WebP.' }],
    };
    expect(mensagemDeErroDoEnvio(erro(400, problem))).toBe('Envie uma imagem JPEG, PNG ou WebP.');
  });

  it('outros erros: detail do back ou a mensagem padrao', () => {
    expect(mensagemDeErroDoEnvio(erro(404, { detail: 'Plano não encontrado.' }))).toBe('Plano não encontrado.');
    expect(mensagemDeErroDoEnvio(erro(500), 'Falhou.')).toBe('Falhou.');
    expect(mensagemDeErroDoEnvio(new Error('x'))).toBe('Não foi possível enviar a imagem.');
  });
});
