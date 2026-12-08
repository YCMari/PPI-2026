import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { ConfiguracoesJogo } from '../configuracoes-jogo/configuracoes-jogo';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-sequencia-numerica',
  standalone: true,
  imports: [FormsModule, ControlesPartida, ConfiguracoesJogo],
  templateUrl: './sequencia-numerica.html',
  styleUrl: './sequencia-numerica.scss',
})
export class SequenciaNumerica extends PaginaJogos {}
