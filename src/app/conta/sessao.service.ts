import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface UsuarioAutenticado {
  id: string;
  email: string;
  username: string;
  avatar: string;
  provider: string;
  profileComplete: boolean;
  createdAt: string;
}

export type EstadoSessao = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export function mensagemDeErroApi(erro: unknown, padrao: string): string {
  if (erro instanceof HttpErrorResponse) {
    const mensagem = erro.error && typeof erro.error === 'object'
      ? erro.error.error
      : null;
    if (typeof mensagem === 'string') return mensagem;
    if (erro.status === 0) return 'Não foi possível conectar ao servidor. Tente novamente.';
  }
  return padrao;
}

@Injectable({ providedIn: 'root' })
export class SessaoContaService {
  private readonly http = inject(HttpClient);
  readonly usuario = signal<UsuarioAutenticado | null>(null);
  readonly estado = signal<EstadoSessao>('loading');
  readonly erro = signal('');
  private carregado = false;
  private requisicao?: Promise<void>;

  inicializar(recarregar = false): Promise<void> {
    if (recarregar) this.carregado = false;
    if (this.carregado) return Promise.resolve();
    if (this.requisicao) return this.requisicao;

    this.estado.set('loading');
    this.erro.set('');
    const requisicao = firstValueFrom(
      this.http.get<{ user: UsuarioAutenticado | null }>('/api/auth/session'),
    )
      .then(({ user }) => this.definirUsuario(user))
      .catch((erro: unknown) => {
        this.usuario.set(null);
        this.estado.set('error');
        this.erro.set(mensagemDeErroApi(erro, 'Não foi possível verificar sua sessão.'));
        this.carregado = false;
      })
      .finally(() => {
        this.requisicao = undefined;
      });
    this.requisicao = requisicao;
    return requisicao;
  }

  definirUsuario(usuario: UsuarioAutenticado | null): void {
    this.usuario.set(usuario);
    this.estado.set(usuario ? 'authenticated' : 'unauthenticated');
    this.erro.set('');
    this.carregado = true;
  }
}
