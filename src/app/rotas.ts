import { Component } from '@angular/core';
import { Routes } from '@angular/router';
import { PaginaJogos } from './pagina-jogos/pagina-jogos';
import {
  autenticadoGuard,
  perfilCompletoGuard,
  perfilIncompletoGuard,
  perfilProntoGuard,
} from './conta/guards';

@Component({
  selector: 'app-rota-painel',
  standalone: true,
  template: '',
})
class RotaPainel {}

export const rotas: Routes = [
  { path: 'criar-conta', loadComponent: () => import('./conta/autenticacao').then((modulo) => modulo.Autenticacao), data: { modo: 'criar-conta' } },
  { path: 'entrar', loadComponent: () => import('./conta/autenticacao').then((modulo) => modulo.Autenticacao), data: { modo: 'entrar' } },
  {
    path: 'configurar-perfil',
    canActivate: [autenticadoGuard, perfilIncompletoGuard],
    loadComponent: () => import('./conta/configurar-perfil').then((modulo) => modulo.ConfigurarPerfil),
  },
  {
    path: 'perfil-pronto',
    canActivate: [autenticadoGuard, perfilProntoGuard],
    loadComponent: () => import('./conta/perfil-pronto').then((modulo) => modulo.PerfilPronto),
  },
  {
    path: 'perfil',
    canActivate: [autenticadoGuard, perfilCompletoGuard],
    loadComponent: () => import('./conta/perfil').then((modulo) => modulo.Perfil),
  },
  {
    path: 'jogos',
    children: [
      { path: '', pathMatch: 'full', component: PaginaJogos },
      { path: 'caca-palavras', loadComponent: () => import('./caca-palavras/caca-palavras').then((modulo) => modulo.CacaPalavras) },
      { path: 'encontre-numero', loadComponent: () => import('./encontre-numero/encontre-numero').then((modulo) => modulo.EncontreNumero), data: { idJogo: 'encontre-numero' } },
      { path: 'contexto', loadComponent: () => import('./contexto/contexto').then((modulo) => modulo.Contexto), data: { idJogo: 'contexto' } },
      { path: 'termo', loadComponent: () => import('./termo/termo').then((modulo) => modulo.Termo), data: { idJogo: 'termo' } },
      { path: 'memoria', loadComponent: () => import('./memoria/memoria').then((modulo) => modulo.JogoMemoria), data: { idJogo: 'memoria' } },
      { path: 'anagramas', loadComponent: () => import('./anagramas/anagramas').then((modulo) => modulo.Anagramas), data: { idJogo: 'anagramas' } },
      { path: 'sequencia-numerica', loadComponent: () => import('./sequencia-numerica/sequencia-numerica').then((modulo) => modulo.SequenciaNumerica), data: { idJogo: 'sequencia-numerica' } },
      { path: 'calculo-mental', loadComponent: () => import('./calculo-mental/calculo-mental').then((modulo) => modulo.CalculoMental), data: { idJogo: 'calculo-mental' } },
      { path: 'forca', loadComponent: () => import('./forca/forca').then((modulo) => modulo.JogoForca), data: { idJogo: 'forca' } },
    ],
  },
  { path: '', pathMatch: 'full', component: RotaPainel },
  { path: '**', redirectTo: '' },
];
