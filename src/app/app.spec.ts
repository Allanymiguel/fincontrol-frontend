import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService, KEYCLOAK } from './services/auth.service';
import { TOKEN_USER, comoKeycloak, criarKeycloakFalso } from './testing/keycloak-falso';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the brand in the sidebar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.marca-nome')?.textContent).toContain('FinControl');
  });

  it('mostra o catalogo de planos no menu do usuario', async () => {
    TestBed.overrideProvider(KEYCLOAK, { useValue: comoKeycloak(criarKeycloakFalso(TOKEN_USER)) });
    await TestBed.inject(AuthService).iniciar();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector('a[href="/planos/catalogo"]');
    expect(link?.textContent).toContain('Catálogo de planos');
  });
});
