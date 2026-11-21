// Metadados da imagem do plano no catalogo (ImagemPlanoResponseDTO do back). A chave do S3 nunca chega
// aqui: a URL e montada pelo PlanoService com a versao (?v=), que muda a cada envio.
export interface ImagemPlano {
  nome: string;
  // Content-Type detectado pelo back (image/jpeg, image/png ou image/webp)
  tipo: string;
  // bytes
  tamanho: number;
  // "yyyy-MM-ddTHH:mm:ss"
  enviadaEm: string;
  versao: string;
}

export interface Plano {
  id: number;
  nome: string;
  precoMensal: number;
  precoAnual: number;
  limiteTransacoes: number;
  limiteMetas: number;
  liberaRecorrencias: boolean;
  liberaFiscal: boolean;
  liberaExportacao: boolean;
  ativo: boolean;
  // nula quando o plano ainda nao tem imagem
  imagem: ImagemPlano | null;
}

// Corpo enviado no POST/PUT (formato do PlanoRequestDTO do back). A imagem tem endpoint proprio.
export type PlanoRequest = Omit<Plano, 'id' | 'imagem'>;
