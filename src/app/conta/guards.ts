import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoContaService } from './sessao.service';

function urlDeLogin(router: Router, returnUrl: string) {
  return router.createUrlTree(['/entrar'], { queryParams: { returnUrl } });
}

export const autenticadoGuard: CanActivateFn = async (_rota, estado) => {
  const sessao = inject(SessaoContaService);
  const router = inject(Router);
  await sessao.inicializar();
  return sessao.usuario() ? true : urlDeLogin(router, estado.url);
};

export const perfilCompletoGuard: CanActivateFn = (_rota, estado) => {
  const sessao = inject(SessaoContaService);
  const router = inject(Router);
  const usuario = sessao.usuario();
  if (!usuario) return urlDeLogin(router, estado.url);
  return usuario.profileComplete
    ? true
    : router.createUrlTree(['/configurar-perfil'], { queryParams: { returnUrl: estado.url } });
};

export const perfilIncompletoGuard: CanActivateFn = (_rota, estado) => {
  const sessao = inject(SessaoContaService);
  const router = inject(Router);
  const usuario = sessao.usuario();
  if (!usuario) return urlDeLogin(router, estado.url);
  return usuario.profileComplete
    ? router.createUrlTree(['/perfil'])
    : true;
};

export const perfilProntoGuard: CanActivateFn = (_rota, estado) => {
  const sessao = inject(SessaoContaService);
  const router = inject(Router);
  const usuario = sessao.usuario();
  if (!usuario) return urlDeLogin(router, estado.url);
  return usuario.profileComplete
    ? true
    : router.createUrlTree(['/configurar-perfil'], { queryParams: { returnUrl: estado.url } });
};
