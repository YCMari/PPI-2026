import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Aplicacao } from './app/app';
import { rotas } from './app/rotas';

bootstrapApplication(Aplicacao, { providers: [provideHttpClient(), provideRouter(rotas)] })
  .catch((erro: unknown) => console.error(erro));
