import { createOctokitCdpAuthStrategy } from './octokit-cdp-auth-stratergy.js'

describe('octokit-cdp-auth-stratergy', () => {
  test('gets new token when one isnt cached', async () => {
    const oneHourFromNow = new Date(new Date().getTime() + 1000 * 60 * 60)

    const strategy = createOctokitCdpAuthStrategy({
      fetchToken: async () => ({ token: '1234', expires_at: oneHourFromNow }),
      monoLambdaUrl: 'http://localhost:3939/fake/url',
      logger: { info: () => {}, error: () => {} }
    })

    const response = await strategy()
    expect(response.token).toEqual('1234')
  })

  test('only performs one token request if one is inflight', async () => {
    const oneHourFromNow = new Date(new Date().getTime() + 1000 * 60 * 60)

    const strategy = createOctokitCdpAuthStrategy({
      fetchToken: async () => {
        const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
        await delay(100)
        return { token: crypto.randomUUID(), expires_at: oneHourFromNow }
      },
      monoLambdaUrl: 'http://localhost:3939/fake/url',
      logger: { info: () => {}, error: () => {} }
    })

    const responses = await Promise.all([strategy(), strategy()])
    expect(responses[0].token).toEqual(responses[1].token)
  })
})
