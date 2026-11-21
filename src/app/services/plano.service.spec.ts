import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { criarImagem, criarPlano } from '../testing/planos-falsos';
import { PlanoService } from './plano.service';

describe('PlanoService (imagem e catalogo)', () => {
  const API = 'http://localhost:8080/planos';
  let service: PlanoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PlanoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envia a imagem num PUT multipart com a parte "arquivo"', () => {
    const arquivo = new File([new Uint8Array([0x89, 0x50])], 'logo.png', { type: 'image/png' });
    const resposta = criarPlano({ id: 3, imagem: criarImagem() });
    let recebido: unknown;

    service.enviarImagem(3, arquivo).subscribe((plano) => (recebido = plano));

    const req = http.expectOne(`${API}/3/imagem`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('arquivo')).toBe(arquivo);
    // sem Content-Type manual: o navegador coloca o boundary do multipart
    expect(req.request.headers.has('Content-Type')).toBe(false);
    req.flush(resposta);
    expect(recebido).toEqual(resposta);
  });

  it('remove a imagem com DELETE', () => {
    service.removerImagem(3).subscribe();

    const req = http.expectOne(`${API}/3/imagem`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('busca o catalogo paginado', () => {
    service.catalogo(1, 6).subscribe();

    const req = http.expectOne((r) => r.url === `${API}/catalogo`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('6');
    req.flush({ items: [], page: 1, pageSize: 6, totalItems: 0, totalPages: 0 });
  });

  it('monta a URL da imagem com a versao e, se pedido, com download', () => {
    const plano = criarPlano({ id: 2, imagem: criarImagem({ versao: 'abc-123' }) });

    expect(service.urlImagem(plano)).toBe(`${API}/2/imagem?v=abc-123`);
    expect(service.urlImagem(plano, { download: true })).toBe(`${API}/2/imagem?v=abc-123&download=true`);
  });

  it('nao tem URL quando o plano nao tem imagem', () => {
    expect(service.urlImagem(criarPlano({ imagem: null }))).toBeNull();
  });
});
