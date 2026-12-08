import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { ConfiguracoesJogo } from '../configuracoes-jogo/configuracoes-jogo';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-jogo-forca',
  standalone: true,
  imports: [FormsModule, ControlesPartida, ConfiguracoesJogo],
  templateUrl: './forca.html',
  styleUrl: './forca.scss',
  host: { '(document:keydown)': 'capturarTeclaJogo($event)' },
})
export class JogoForca extends PaginaJogos {}
