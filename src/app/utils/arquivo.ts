import { HttpErrorResponse } from '@angular/common/http';
import { ApiProblem } from '../models/api-problem.model';

// Validacao e formatacao de arquivos enviados pelo front (imagens dos planos).
// E so o feedback imediato: o back confere de novo pelo conteudo (magic bytes) e e quem decide.

// 2 MiB, o mesmo numero do RegrasImagem.LIMITE_BYTES do back (mostrado como "2 MB")
export const LIMITE_IMAGEM_BYTES = 2 * 1024 * 1024;

export const TIPOS_IMAGEM: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

// valor do atributo accept do <input type="file">
export const ACEITA_IMAGEM = TIPOS_IMAGEM.join(',');

// mensagem do primeiro problema (mesmas mensagens e mesma ordem do back) ou null se o arquivo pode ir
export function validarImagem(arquivo: Pick<File, 'type' | 'size'>): string | null {
  if (arquivo.size <= 0) return 'O arquivo está vazio.';
  if (arquivo.size > LIMITE_IMAGEM_BYTES) return 'A imagem pode ter no máximo 2 MB.';
  if (!TIPOS_IMAGEM.includes(arquivo.type)) return 'Envie uma imagem JPEG, PNG ou WebP.';
  return null;
}

// "850 bytes", "512 KB", "1,5 MB" (igual ao RegrasImagem.tamanhoLegivel do back)
export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

// Mensagem para o usuario quando enviar ou remover a imagem falha:
// - 0: sem resposta (servidor fora do ar; o 413 do Vert.x tambem pode chegar assim, sem CORS)
// - 413: corpo maior que o limite do servidor (o front normalmente barra antes)
// - 503: o S3 esta fora do ar
// - 400 com erro no campo "arquivo": a validacao do back (tipo pelo conteudo, tamanho)
export function mensagemDeErroDoEnvio(erro: unknown, padrao = 'Não foi possível enviar a imagem.'): string {
  if (!(erro instanceof HttpErrorResponse)) return padrao;
  if (erro.status === 0) return 'Sem conexão com o servidor.';
  if (erro.status === 413) return 'A imagem pode ter no máximo 2 MB.';

  const problem = erro.error as ApiProblem | null;
  const doCampo = problem?.errors?.find((e) => e.field === 'arquivo')?.message;
  if (doCampo) return doCampo;
  if (erro.status === 503) {
    return problem?.detail || 'O armazenamento de imagens está indisponível no momento. Tente novamente.';
  }
  return problem?.detail || padrao;
}
