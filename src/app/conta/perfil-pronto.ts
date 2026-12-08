import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { validarUrlDeRetorno } from './url-retorno';

@Component({
  selector: 'app-perfil-pronto',
  imports: [RouterLink],
  templateUrl: './perfil-pronto.html',
  styleUrl: './perfil-pronto.scss',
})
export class PerfilPronto {
  private readonly rota = inject(ActivatedRoute);
  readonly continuarPara = computed(() =>
    validarUrlDeRetorno(this.rota.snapshot.queryParamMap.get('returnUrl')) ?? '/',
  );
}
