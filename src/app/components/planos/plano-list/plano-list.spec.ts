import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Plano } from '../../../models/plano.model';
import { criarImagem, criarPlano } from '../../../testing/planos-falsos';
import { PlanoList } from './plano-list';

describe('PlanoList', () => {
  let fixture: ComponentFixture<PlanoList>;
  let http: HttpTestingController;

  function abrirCom(planos: Plano[]): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanoList);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === 'http://localhost:8080/planos')
      .flush({ items: planos, page: 0, pageSize: 10, totalItems: planos.length, totalPages: 1 });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => http.verify());

  it('mostra a miniatura de cada plano ou o marcador sem imagem', () => {
    const elemento = abrirCom([
      criarPlano({ id: 1, nome: 'Gratuito' }),
      criarPlano({ id: 2, nome: 'Essencial', imagem: criarImagem({ versao: 'v-9' }) }),
    ]);

    const miniaturas = elemento.querySelectorAll('app-plano-imagem.miniatura');
    expect(miniaturas.length).toBe(2);
    expect(miniaturas[0].textContent).toContain('Sem imagem');
    expect(miniaturas[1].querySelector('img')?.getAttribute('src')).toBe(
      'http://localhost:8080/planos/2/imagem?v=v-9',
    );
  });

  it('tem o botao Ver catalogo', () => {
    const elemento = abrirCom([]);

    expect(elemento.querySelector('a[href="/planos/catalogo"]')?.textContent).toContain('Ver catálogo');
  });
});
