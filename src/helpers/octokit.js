import { Octokit } from '@octokit/core'
import { createAppAuth } from '@octokit/auth-app'
import { paginateGraphQL } from '@octokit/plugin-paginate-graphql'

import { config } from '../config/config.js'
import { createCdpAuth } from './github/octokit-cdp-auth-stratergy.js'
import { fetchGitHubToken } from './github/github-token.js'

const octokitPlugin = {
  plugin: {
    name: 'octokit',
    version: '1.0.0',
    register: (server) => {
      const gitHubAppId = config.get('gitHubAppId')
      const gitHubAppPrivateKey = config.get('gitHubAppPrivateKey')
      const gitHubAppInstallationId = config.get('gitHubAppInstallationId')

      server.logger.info('Setting up octokit')

      const commonConfig = {
        authStrategy: createAppAuth,
        auth: {
          appId: gitHubAppId,
          privateKey: Buffer.from(gitHubAppPrivateKey, 'base64').toString(
            'utf8'
          ),
          installationId: gitHubAppInstallationId
        }
      }

      const cfg = config.get('github.baseUrl')
        ? {
            ...commonConfig,
            // Test Mode, for use with cdp-portal-stubs
            baseUrl: config.get('github.baseUrl')
          }
        : commonConfig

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

export const cdpOctokitPlugin = {
  plugin: {
    name: 'cdp-octokit',
    version: '1.0.0',
    register: (server) => {
      const monoLambdaHost = config.get('monoLambda.host')

      if (!monoLambdaHost) {
        server.logger.info('MONOLAMBDA_HOST not set')
        return
      }

      server.logger.info('Setting up octokit with cdp auth')
      const commonConfig = {
        authStrategy: () =>
          createCdpAuth({
            fetchToken: fetchGitHubToken,
            monoLambdaHost,
            logger: server.logger
          })
      }

      const cfg = config.get('github.baseUrl')
        ? {
            ...commonConfig,
            // Test Mode, for use with cdp-portal-stubs
            baseUrl: config.get('github.baseUrl')
          }
        : commonConfig

      if (config.get('github.baseUrl')) {
        server.logger.info(
          `Overriding GitHub base URL: ${config.get('github.baseUrl')}`
        )
      }

      const OctokitExtra = Octokit.plugin(paginateGraphQL)
      const octokit = new OctokitExtra(cfg)
      server.logger.info(`Created cdp octokit client ${octokit}`)
      server.decorate('request', 'cdpOctokit', octokit)
    }
  }
}

export { octokitPlugin }
