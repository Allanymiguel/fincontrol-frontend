import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Plano } from '../../../models/plano.model';
import { PlanoService } from '../../../services/plano.service';

// Imagem do plano (formulario, lista e catalogo). Sem imagem, ou se ela nao carregar (S3 fora do ar,
// objeto apagado), mostra o marcador "Sem imagem". O tamanho vem do elemento pai; a proporcao e 16:9.
@Component({
  selector: 'app-plano-imagem',
  imports: [NgOptimizedImage, MatIconModule],
  template: `
    @let src = url();
    @if (src && !falhou()) {
      <img [ngSrc]="src" fill [alt]="'Imagem do plano ' + plano().nome" (error)="falhou.set(true)" />
    } @else {
      <div class="sem-imagem">
        <mat-icon aria-hidden="true">image</mat-icon>
        <span>Sem imagem</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      border-radius: var(--radius-md);
      background: var(--color-divider);
    }
    img {
      object-fit: cover;
    }
    .sem-imagem {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      color: var(--color-text-primary);
      font-size: 0.8rem;
    }
    .sem-imagem mat-icon {
      color: var(--color-text-secondary);
    }
  `,
})
export class PlanoImagem {
  private readonly planoService = inject(PlanoService);

  readonly plano = input.required<Plano>();

  protected readonly url = computed(() => this.planoService.urlImagem(this.plano()));

  // volta a tentar quando a URL muda (imagem nova = versao nova)
  protected readonly falhou = linkedSignal({ source: this.url, computation: () => false });
}
