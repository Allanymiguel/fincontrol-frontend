import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ItemCatalogoPlano, modulosDoPlano } from '../../../models/plano.model';
import { AuthService } from '../../../services/auth.service';
import { PlanoService } from '../../../services/plano.service';
import { PlanoImagem } from '../plano-imagem/plano-imagem';

// Catalogo de planos: os planos ativos em cards com a imagem enviada pelo admin.
// O usuario ve o proprio plano destacado; o admin abre a mesma tela para conferir como fica.
@Component({
  selector: 'app-plano-catalogo',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, MatPaginatorModule, PlanoImagem, RouterLink],
  templateUrl: './plano-catalogo.html',
  styleUrl: './plano-catalogo.css',
})
export class PlanoCatalogo implements OnInit {
  private readonly planoService = inject(PlanoService);
  protected readonly auth = inject(AuthService);

  readonly itens = signal<ItemCatalogoPlano[]>([]);
  readonly totalItems = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = 12;
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly modulos = modulosDoPlano;

  ngOnInit(): void {
    this.carregar();
  }

  mudarPagina(evento: PageEvent): void {
    this.pageIndex.set(evento.pageIndex);
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.planoService.catalogo(this.pageIndex(), this.pageSize).subscribe({
      next: (pagina) => {
        this.itens.set(pagina.items);
        this.totalItems.set(pagina.totalItems);
        this.carregando.set(false);
      },
      error: () => {
        this.itens.set([]);
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }
}
