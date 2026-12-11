import test from 'node:test'
import assert from 'node:assert/strict'
import { lerValor } from '../src/lib/checkins'

// Auditoria do dinheiro (11/12/2026). Os erros que so aparecem na tela estao no robo (e2e/dinheiro.mjs).
test('valor digitado: os jeitos que ja funcionam', () => {
  assert.equal(lerValor('1.500,00'), 1500)
  assert.equal(lerValor('R$ 25'), 25)
  assert.equal(lerValor('25,5'), 25.5)
  assert.equal(lerValor('12.5'), 12.5)
  assert.equal(lerValor(''), null)
})

// ERRO CONHECIDO, esperando o OK do conserto: tire o todo quando consertar
test('valor com ponto de milhar e sem centavos: "1.500" e R$ 1.500, nao R$ 1,50', { todo: 'erro conhecido da auditoria de 11/12' }, () => {
  assert.equal(lerValor('1.500'), 1500)
  assert.equal(lerValor('2.400'), 2400)
})
