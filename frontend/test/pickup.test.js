import { describe, it, expect } from 'vitest';
import { defaultChoice, validChoice, receiveText, fairWhen, fairLabel, pickupLabel } from '../src/data/pickup';
import { formatBRL, normalize } from '../src/data/products';

const FAIR = { id: 'f1', nome: 'Feira do Produtor', tipo: 'feira', endereco: 'Praça do Povo', data: '2026-12-12', inicio: '07:00', fim: '12:30' };
const withPoint = { pontos: [{ id: 'p1', tipo: 'casa', nome: 'Casa da Lúcia', endereco: 'Rua A, 10' }], fazEntrega: true };
const deliveryOnly = { pontos: [], fazEntrega: true };
const nothing = { pontos: [], fazEntrega: false };

describe('como receber: escolha padrão', () => {
  it('prefere o local fixo, depois a feira, depois a entrega', () => {
    expect(defaultChoice(withPoint, [FAIR])).toEqual({ tipo: 'retirada', pontoId: 'p1' });
    expect(defaultChoice(deliveryOnly, [FAIR])).toEqual({ tipo: 'feira', feiraId: 'f1' });
    expect(defaultChoice(deliveryOnly, [])).toEqual({ tipo: 'entrega' });
  });

  it('sem nenhuma forma de receber, não escolhe nada', () => {
    expect(defaultChoice(nothing, [])).toBeNull();
    expect(defaultChoice(undefined)).toBeNull();
  });
});

describe('como receber: a escolha ainda vale?', () => {
  it('confere local, feira e entrega contra o que a produtora oferece hoje', () => {
    expect(validChoice(withPoint, [], { tipo: 'retirada', pontoId: 'p1' })).toBe(true);
    expect(validChoice(withPoint, [], { tipo: 'retirada', pontoId: 'removido' })).toBe(false);
    expect(validChoice(deliveryOnly, [FAIR], { tipo: 'feira', feiraId: 'f1' })).toBe(true);
    expect(validChoice(deliveryOnly, [], { tipo: 'feira', feiraId: 'f1' })).toBe(false);
    expect(validChoice(nothing, [], { tipo: 'entrega' })).toBe(false);
    expect(validChoice(null, [], { tipo: 'entrega' })).toBe(false);
  });
});

describe('textos', () => {
  it('data e horário da feira em português', () => {
    expect(fairWhen(FAIR)).toMatch(/12\/12 · 7h às 12h30$/);
    expect(fairWhen(FAIR)).toMatch(/^sáb/);
  });

  it('descreve como o cliente recebe cada parte do pedido', () => {
    expect(receiveText({ tipo: 'entrega' })).toBe('A produtora entrega no seu endereço');
    expect(receiveText({ tipo: 'feira', feira: FAIR })).toMatch(/^Feira: Feira do Produtor · .* · Praça do Povo$/);
    expect(receiveText({ tipo: 'retirada', ponto: withPoint.pontos[0] })).toBe('Na casa da produtora: Casa da Lúcia · Rua A, 10');
  });

  it('rótulos desconhecidos caem num padrão legível', () => {
    expect(fairLabel('encontro')).toBe('Encontro');
    expect(fairLabel('???')).toBe('Feira');
    expect(pickupLabel('???')).toBe('Local da produtora');
  });

  it('formata reais e normaliza busca', () => {
    expect(formatBRL(1925.4).replace(/\s/g, ' ')).toBe('R$ 1.925,40');
    expect(normalize('Lã e REQUEIJÃO')).toBe('la e requeijao');
  });
});
