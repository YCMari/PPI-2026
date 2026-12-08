import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessaoContaService, type UsuarioAutenticado } from './sessao.service';

interface RespostaConta {
  user: UsuarioAutenticado;
}

@Injectable({ providedIn: 'root' })
export class AutenticacaoService {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoContaService);

  async criarConta(email: string, password: string): Promise<UsuarioAutenticado> {
    const { user } = await firstValueFrom(
      this.http.post<RespostaConta>('/api/auth/register', { email, password }),
    );
    this.sessao.definirUsuario(user);
    return user;
  }

  async entrar(email: string, password: string): Promise<UsuarioAutenticado> {
    const { user } = await firstValueFrom(
      this.http.post<RespostaConta>('/api/auth/login', { email, password }),
    );
    this.sessao.definirUsuario(user);
    return user;
  }

  async atualizarPerfil(username: string, avatar: string): Promise<UsuarioAutenticado> {
    const { user } = await firstValueFrom(
      this.http.patch<RespostaConta>('/api/auth/profile', { username, avatar }),
    );
    this.sessao.definirUsuario(user);
    return user;
  }

  async sair(): Promise<void> {
    await firstValueFrom(this.http.post<{ ok: boolean }>('/api/auth/logout', {}));
    this.sessao.definirUsuario(null);
  }
}
