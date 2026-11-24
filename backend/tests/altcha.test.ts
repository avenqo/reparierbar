import { solveChallenge } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'
import { afterEach, describe, expect, it } from 'vitest'
import { altchaModus, neueAufgabe, pruefeAltcha } from '../src/lib/altcha'

async function geloest(): Promise<string> {
  const challenge = await neueAufgabe()
  const solution = await solveChallenge({ challenge, deriveKey })
  expect(solution).not.toBeNull()
  return Buffer.from(JSON.stringify({ challenge, solution })).toString('base64')
}

describe('altcha', () => {
  afterEach(() => {
    delete process.env.ALTCHA
  })

  it('nimmt eine gelöste Aufgabe genau einmal an', async () => {
    const payload = await geloest()
    await expect(pruefeAltcha(payload)).resolves.toBeUndefined()
    await expect(pruefeAltcha(payload)).rejects.toThrow(/schon verwendet/)
  }, 60_000)

  it('lehnt fehlende, kaputte und manipulierte Lösungen ab', async () => {
    await expect(pruefeAltcha(undefined)).rejects.toThrow(/kein Roboter/)
    await expect(pruefeAltcha('kein-base64-json')).rejects.toThrow(/kein Roboter/)
    const echt = JSON.parse(Buffer.from(await geloest(), 'base64').toString())
    const kodiert = (d: unknown) => Buffer.from(JSON.stringify(d)).toString('base64')
    const k = echt.solution.derivedKey as string
    const falscherSchluessel = { ...echt, solution: { ...echt.solution, derivedKey: k.slice(0, -1) + (k.endsWith('0') ? '1' : '0') } }
    await expect(pruefeAltcha(kodiert(falscherSchluessel))).rejects.toThrow(/fehlgeschlagen/)
    const leichter = { ...echt, challenge: { ...echt.challenge, parameters: { ...echt.challenge.parameters, cost: 1 } } }
    await expect(pruefeAltcha(kodiert(leichter))).rejects.toThrow(/fehlgeschlagen/)
    await expect(pruefeAltcha(kodiert(echt))).resolves.toBeUndefined()
  }, 60_000)

  it('liest den Modus aus ALTCHA (Vorgabe: web)', () => {
    expect(altchaModus()).toBe('web')
    process.env.ALTCHA = 'ALLE'
    expect(altchaModus()).toBe('alle')
    process.env.ALTCHA = 'aus'
    expect(altchaModus()).toBe('aus')
    process.env.ALTCHA = 'quatsch'
    expect(altchaModus()).toBe('web')
  })
})
