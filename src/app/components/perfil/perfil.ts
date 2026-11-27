import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Usuario } from '../../models/usuario.model';
import { AuthService } from '../../services/auth.service';
import { formatarCep, formatarDocumento } from '../../utils/documento';

// Dados do usuario logado, consultados em GET /auth/me (somente leitura)
@Component({
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  selector: 'app-perfil',
  styleUrl: './perfil.css',
  templateUrl: './perfil.html',
})
export class Perfil {
  private readonly authService = inject(AuthService);

  readonly usuario = signal<Usuario | null>(null);
  readonly falhou = signal(false);

  protected readonly formatarDocumento = formatarDocumento;
  protected readonly formatarCep = formatarCep;

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.falhou.set(false);
    this.authService.usuarioLogado().subscribe({
      next: (usuario) => this.usuario.set(usuario),
      error: () => this.falhou.set(true),
    });
  }
}
