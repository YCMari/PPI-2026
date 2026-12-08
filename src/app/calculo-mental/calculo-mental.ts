import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { ConfiguracoesJogo } from '../configuracoes-jogo/configuracoes-jogo';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-calculo-mental',
  standalone: true,
  imports: [FormsModule, ControlesPartida, ConfiguracoesJogo],
  templateUrl: './calculo-mental.html',
  styleUrl: './calculo-mental.scss',
})
export class CalculoMental extends PaginaJogos {}
