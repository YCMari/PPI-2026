import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-controles-partida',
  standalone: true,
  templateUrl: './controles-partida.html',
  styleUrl: './controles-partida.scss',
})
export class ControlesPartida {
  @Input() pausada = false;
  @Input() emAndamento = false;
  @Output() readonly voltarInicio = new EventEmitter<void>();
  @Output() readonly reiniciar = new EventEmitter<void>();
  @Output() readonly alternarPausa = new EventEmitter<void>();
  confirmandoAcao: 'inicio' | 'reiniciar' | null = null;

  solicitarAcao(acao: 'inicio' | 'reiniciar'): void {
    if (!this.emAndamento) {
      this.emitirAcao(acao);
      return;
    }
    this.confirmandoAcao = acao;
  }

  confirmarAcao(): void {
    const acao = this.confirmandoAcao;
    this.confirmandoAcao = null;
    if (acao) this.emitirAcao(acao);
  }

  cancelarAcao(): void {
    this.confirmandoAcao = null;
  }

  private emitirAcao(acao: 'inicio' | 'reiniciar'): void {
    if (acao === 'inicio') this.voltarInicio.emit();
    else this.reiniciar.emit();
  }
}
