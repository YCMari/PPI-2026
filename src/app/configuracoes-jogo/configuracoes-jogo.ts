import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-configuracoes-jogo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './configuracoes-jogo.html',
  styleUrl: './configuracoes-jogo.scss',
})
export class ConfiguracoesJogo {
  @Input() sonsAtivos = false;
  @Input() animacoesAtivas = true;
  @Input() intensidadeVisual: 'normal' | 'suave' = 'normal';
  @Output() readonly sonsAtivosChange = new EventEmitter<boolean>();
  @Output() readonly animacoesAtivasChange = new EventEmitter<boolean>();
  @Output() readonly intensidadeVisualChange = new EventEmitter<'normal' | 'suave'>();
}
