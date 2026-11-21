import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ItemCatalogoPlano, Plano, PlanoRequest } from '../models/plano.model';
import { PagedResponse } from './categoria.service';

@Injectable({ providedIn: 'root' })
export class PlanoService {
  private readonly apiUrl: string = 'http://localhost:8080/planos';

  constructor(private http: HttpClient) {}

  findAll(page: number = 0, pageSize: number = 10, nome?: string): Observable<PagedResponse<Plano>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);

    if (nome && nome.trim().length > 0) {
      params = params.set('nome', nome.trim());
    }

    return this.http.get<PagedResponse<Plano>>(this.apiUrl, { params });
  }

  findById(id: number | string): Observable<Plano> {
    return this.http.get<Plano>(`${this.apiUrl}/${id}`);
  }

  create(plano: PlanoRequest): Observable<Plano> {
    return this.http.post<Plano>(this.apiUrl, plano);
  }

  update(id: number, plano: PlanoRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, plano);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  // ===== imagem do plano (uma por plano, guardada no S3 pelo back) =====

  // envia ou troca a imagem: multipart com a parte "arquivo" (o navegador define o boundary)
  enviarImagem(id: number, arquivo: File): Observable<Plano> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return this.http.put<Plano>(`${this.apiUrl}/${id}/imagem`, corpo);
  }

  removerImagem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/imagem`);
  }

  // URL publica da imagem (o <img> e o link de download nao passam pelo HttpClient, entao vao sem token).
  // O ?v= muda a cada envio: o navegador guarda a imagem em cache e busca a nova quando ela troca.
  urlImagem(plano: Plano, opcoes: { download?: boolean } = {}): string | null {
    if (!plano.imagem) return null;
    const download = opcoes.download ? '&download=true' : '';
    return `${this.apiUrl}/${plano.id}/imagem?v=${encodeURIComponent(plano.imagem.versao)}${download}`;
  }

  // ===== catalogo (usuario e admin) =====

  catalogo(page: number = 0, pageSize: number = 12): Observable<PagedResponse<ItemCatalogoPlano>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResponse<ItemCatalogoPlano>>(`${this.apiUrl}/catalogo`, { params });
  }
}
