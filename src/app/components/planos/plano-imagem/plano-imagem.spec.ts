import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Plano } from '../../../models/plano.model';
import { criarImagem, criarPlano } from '../../../testing/planos-falsos';
import { PlanoImagem } from './plano-imagem';

describe('PlanoImagem', () => {
  let fixture: ComponentFixture<PlanoImagem>;

  function renderizar(plano: Plano): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    fixture = TestBed.createComponent(PlanoImagem);
    fixture.componentRef.setInput('plano', plano);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra o marcador quando o plano nao tem imagem', () => {
    const elemento = renderizar(criarPlano({ imagem: null }));

    expect(elemento.querySelector('img')).toBeNull();
    expect(elemento.textContent).toContain('Sem imagem');
  });

  it('mostra a imagem com a URL versionada e o texto alternativo', () => {
    const plano = criarPlano({ id: 2, nome: 'Empreendedor', imagem: criarImagem({ versao: 'v-1' }) });
    const img = renderizar(plano).querySelector('img') as HTMLImageElement;

    expect(img.getAttribute('src')).toBe('http://localhost:8080/planos/2/imagem?v=v-1');
    expect(img.getAttribute('alt')).toBe('Imagem do plano Empreendedor');
  });

  it('troca pela marcacao quando a imagem nao carrega', () => {
    const elemento = renderizar(criarPlano({ imagem: criarImagem() }));

    elemento.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(elemento.querySelector('img')).toBeNull();
    expect(elemento.textContent).toContain('Sem imagem');
  });

  it('tenta de novo quando chega uma versao nova da imagem', () => {
    const elemento = renderizar(criarPlano({ imagem: criarImagem({ versao: 'v-1' }) }));
    elemento.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    fixture.componentRef.setInput('plano', criarPlano({ imagem: criarImagem({ versao: 'v-2' }) }));
    fixture.detectChanges();

    expect(elemento.querySelector('img')?.getAttribute('src')).toContain('v=v-2');
  });
});
