import { Octokit } from '@octokit/core'
import { createAppAuth } from '@octokit/auth-app'
import { paginateGraphQL } from '@octokit/plugin-paginate-graphql'

import { config } from '../config/config.js'
import { createOctokitCdpAuthStrategy } from './github/octokit-cdp-auth-stratergy.js'
import { fetchGitHubToken } from './github/github-token.js'

export const octokitPlugin = {
  plugin: {
    name: 'octokit',
    version: '1.0.0',
    register: (server) => {
      const authStrategy = config.get('gitHubAuthStrategy')
      const authConfig = {}

      if (authStrategy === 'monolambda') {
        const monoLambdaUrl = config.get('monoLambda.githubTokenUrl')
        server.logger.info(
          `Setting up octokit using mono-lambda token broker: ${monoLambdaUrl}`
        )
        authConfig.authStrategy = () =>
          createOctokitCdpAuthStrategy({
            fetchToken: fetchGitHubToken,
            monoLambdaUrl,
            logger: server.logger
          })
      } else {
        const gitHubAppId = config.get('gitHubAppId')
        const gitHubAppPrivateKey = config.get('gitHubAppPrivateKey')
        const gitHubAppInstallationId = config.get('gitHubAppInstallationId')

        server.logger.info('Setting up octokit')

        authConfig.authStrategy = createAppAuth
        authConfig.auth = {
          appId: gitHubAppId,
          privateKey: Buffer.from(gitHubAppPrivateKey, 'base64').toString(
            'utf8'
          ),
          installationId: gitHubAppInstallationId
        }
      }

      const cfg = config.get('github.baseUrl')
        ? {
            ...authConfig,
            // Test Mode, for use with cdp-portal-stubs
            baseUrl: config.get('github.baseUrl')
          }
        : authConfig

      if (config.get('github.baseUrl')) {
        server.logger.info(
          `Overriding GitHub base URL: ${config.get('github.baseUrl')}`
        )
      }

      const OctokitExtra = Octokit.plugin(paginateGraphQL)
      const octokit = new OctokitExtra(cfg)
      server.decorate('request', 'octokit', octokit)
      server.decorate('server', 'octokit', octokit)
    }
  }
}
