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
