import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ItemCatalogoPlano } from '../../../models/plano.model';
import { criarImagem, criarPlano } from '../../../testing/planos-falsos';
import { TOKEN_ADMIN, TOKEN_USER, entrarComo } from '../../../testing/sessao-falsa';
import { PlanoCatalogo } from './plano-catalogo';

describe('PlanoCatalogo', () => {
  const URL_CATALOGO = 'http://localhost:8080/planos/catalogo';
  let fixture: ComponentFixture<PlanoCatalogo>;
  let http: HttpTestingController;

  function abrir(token: string): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    entrarComo(token);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanoCatalogo);
    fixture.detectChanges();
  }

  function responder(itens: ItemCatalogoPlano[], totalItems = itens.length): HTMLElement {
    http
      .expectOne((r) => r.url === URL_CATALOGO)
      .flush({ items: itens, page: 0, pageSize: 12, totalItems, totalPages: Math.ceil(totalItems / 12) });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const catalogo: ItemCatalogoPlano[] = [
    { plano: criarPlano({ id: 1, nome: 'Gratuito', precoMensal: 0, precoAnual: 0 }), atual: false },
    {
      plano: criarPlano({ id: 2, nome: 'Empreendedor', liberaFiscal: true, imagem: criarImagem({ versao: 'v-7' }) }),
      atual: true,
    },
  ];

  afterEach(() => http.verify());

  it('mostra um card por plano com nome, preco e recursos', () => {
    abrir(TOKEN_USER);
    const elemento = responder(catalogo);

    const cards = elemento.querySelectorAll('article.card');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('h2')?.textContent).toContain('Gratuito');
    expect(cards[0].textContent).toContain('Grátis');
    expect(cards[1].textContent).toContain('Módulo Fiscal');
  });

  it('marca so o plano atual com o selo em texto', () => {
    abrir(TOKEN_USER);
    const cards = responder(catalogo).querySelectorAll('article.card');

    expect(cards[0].querySelector('.selo')).toBeNull();
    expect(cards[1].querySelector('.selo')?.textContent).toContain('Seu plano');
    expect(cards[1].classList).toContain('atual');
  });

  it('mostra a imagem com a URL versionada ou o marcador', () => {
    abrir(TOKEN_USER);
    const cards = responder(catalogo).querySelectorAll('article.card');

    expect(cards[0].querySelector('app-plano-imagem')?.textContent).toContain('Sem imagem');
    expect(cards[1].querySelector('img')?.getAttribute('src')).toBe('http://localhost:8080/planos/2/imagem?v=v-7');
  });

  it('mostra o estado vazio quando nao ha planos', () => {
    abrir(TOKEN_USER);

    expect(responder([]).textContent).toContain('Nenhum plano disponível no momento.');
  });

  it('so mostra a paginacao quando ha mais planos que cabem numa pagina', () => {
    abrir(TOKEN_USER);
    expect(responder(catalogo).querySelector('mat-paginator')).toBeNull();

    fixture.destroy();
    TestBed.resetTestingModule();
    abrir(TOKEN_USER);
    expect(responder(catalogo, 30).querySelector('mat-paginator')).not.toBeNull();
  });

  it('o admin ve o link de volta para os planos e nao o aviso do atendimento', () => {
    abrir(TOKEN_ADMIN);
    const elemento = responder([{ plano: criarPlano(), atual: false }]);

    expect(elemento.querySelector('a[href="/planos"]')?.textContent).toContain('Voltar para Planos');
    expect(elemento.textContent).not.toContain('fale com o atendimento');
  });
});
