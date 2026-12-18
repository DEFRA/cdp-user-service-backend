import { cwd } from 'node:process'
import convict from 'convict'

const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'
const isDevelopment = process.env.NODE_ENV === 'development'

const config = convict({
  env: {
    doc: 'The application environment.',
    format: ['production', 'development', 'test'],
    default: 'development',
    env: 'NODE_ENV'
  },
  port: {
    doc: 'The port to bind.',
    format: 'port',
    default: 3001,
    env: 'PORT'
  },
  service: {
    name: {
      doc: 'Api Service Name',
      format: String,
      default: 'cdp-user-service-backend'
    },
    version: {
      doc: 'The service version, this variable is injected into your docker container in CDP environments',
      format: String,
      nullable: true,
      default: null,
      env: 'SERVICE_VERSION'
    },
    environment: {
      doc: 'The environment the app is running in',
      format: String,
      nullable: true,
      default: null,
      env: 'ENVIRONMENT'
    }
  },
  root: {
    doc: 'Project root',
    format: String,
    default: cwd()
  },
  isProduction: {
    doc: 'If this application running in the production environment',
    format: Boolean,
    default: isProduction
  },
  isDevelopment: {
    doc: 'If this application running in the development environment',
    format: Boolean,
    default: isDevelopment
  },
  isTest: {
    doc: 'If this application running in the test environment',
    format: Boolean,
    default: isTest
  },
  log: {
    enabled: {
      doc: 'Is logging enabled',
      format: Boolean,
      default: !isTest,
      env: 'LOG_ENABLED'
    },
    level: {
      doc: 'Logging level',
      format: ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'],
      default: isProduction ? 'info' : 'debug',
      env: 'LOG_LEVEL'
    },
    format: {
      doc: 'Format to output logs in.',
      format: ['ecs', 'pino-pretty'],
      default: isProduction ? 'ecs' : 'pino-pretty',
      env: 'LOG_FORMAT'
    },
    redact: {
      doc: 'Log paths to redact',
      format: Array,
      default: isProduction
        ? ['req.headers.authorization', 'req.headers.cookie', 'res.headers']
        : []
    }
  },
  mongo: {
    mongoUrl: {
      doc: 'URL for mongodb',
      format: String,
      default: 'mongodb://127.0.0.1:27017/',
      env: 'MONGO_URI'
    },
    databaseName: {
      doc: 'database for mongodb',
      format: String,
      default: 'cdp-user-service-backend',
      env: 'MONGO_DATABASE'
    },
    mongoOptions: {
      retryWrites: {
        doc: 'enable mongo write retries',
        format: Boolean,
        nullable: true,
        default: null,
        env: 'MONGO_RETRY_WRITES'
      },
      readPreference: {
        doc: 'mongo read preference',
        format: [
          'primary',
          'primaryPreferred',
          'secondary',
          'secondaryPreferred',
          'nearest'
        ],
        nullable: true,
        default: null,
        env: 'MONGO_READ_PREFERENCE'
      }
    }
  },
  azureFederatedCredentials: {
    enabled: {
      doc: 'Use Azure Federated Credentials',
      format: Boolean,
      env: 'AZURE_FEDERATED_CREDENTIALS_ENABLED',
      default: false
    },
    identityPoolId: {
      doc: 'Azure Federated Credential Pool ID',
      format: String,
      env: 'AZURE_IDENTITY_POOL_ID',
      nullable: true,
      default: null
    }
  },
  azureTenantId: {
    doc: 'Azure Active Directory Tenant ID',
    format: String,
    env: 'AZURE_TENANT_ID',
    default: '6f504113-6b64-43f2-ade9-242e05780007'
  },
  azureServicePrincipalId: {
    doc: 'Azure Service Principal ID',
    format: String,
    env: 'AZURE_SERVICE_PRINCIPAL_ID',
    default: '0ddf3c00-ebab-4dad-aeb8-c07f2e3daeac'
  },
  azureClientId: {
    doc: 'Azure App Client ID',
    format: String,
    env: 'AZURE_CLIENT_ID',
    default: 'df53c4ec-92bf-4fc3-a672-cda33b0d9c00'
  },
  azureClientSecret: {
    doc: 'Azure App Client Secret',
    format: String,
    sensitive: true,
    env: 'AZURE_CLIENT_SECRET',
    default: 'test_value'
  },
  azureClientBaseUrl: {
    doc: 'MsGraph api endpoint',
    format: String,
    env: 'AZURE_CLIENT_BASE_URL',
    default: 'http://localhost:3939/msgraph/'
  },
  get oidcWellKnownConfigurationUrl() {
    return {
      doc: 'OIDC .well-known configuration URL',
      format: String,
      env: 'OIDC_WELL_KNOWN_CONFIGURATION_URL',
      default: `http://cdp.127.0.0.1.sslip.io:3939/${this.azureTenantId.default}/v2.0/.well-known/openid-configuration`
    }
  },
  oidcAudience: {
    doc: 'OIDC Audience for verification',
    format: String,
    env: 'OIDC_AUDIENCE',
    default: '26372ac9-d8f0-4da9-a17e-938eb3161d8e'
  },
  gitHubAppId: {
    doc: 'GitHub Api authentication App Id',
    format: String,
    env: 'GITHUB_APP_ID',
    default: '405317'
  },
  gitHubAppPrivateKey: {
    doc: 'GitHub Api authentication App Private Key. This key is a base64 encoded secret',
    format: '*',
    sensitive: true,
    env: 'GITHUB_APP_PRIVATE_KEY',
    // fake key for local dev and test
    default:
      'LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCk1JSUV2UUlCQURBTkJna3Foa2lHOXcwQkFRRUZBQVNDQktjd2dnU2pBZ0VBQW9JQkFRRDdDQVJzOTM1RjJCVmMKN09nSlhPa05sVHFnei96dFkxV012NHI1VFZVejFSUG1rM0c2SlpwTnFqZTJKR040NUZDWlRRWWV3VDA4SUNOdwp5dzJCVUdsNHJqWXp2Q2pNWWVMOGhGZWhSNDA0VmhMM0lFTTJ5RUUwWTE5VEZ5UnUvZ0Q4enR6VHdjblBRUjB0Ci9lZTJtRW5LZ0RYRGlLaGV5cXRIRU14dVNRMGhucFZGTll6YTM3UHJDbXZpZDUwY3lrMkpTNCs5QWpJdFNIeHEKOXcwNWdhVkllcHd2UnVBNS9sb1NoMnluRFQ1eGsyR0ZsT1lybitNMVFWTU1NdGtJaGQwNDF6NjFIbFMyOGNCcApTV1IwZG1iRHFGNSs4K2NrN1JIN0dBUXcwVCt5dHI2OS91TzdTMG9zei8wYjNEeXV6aDBqNE1FamYzZEw2S2NGClFmNko3U3RoQWdNQkFBRUNnZ0VBQnZOYWVtcTFmQ1g5VDlaZW55dSt6Y3pnTFV3YllWQVh5N1ZFWnRHRmlkRkQKaVprTXVucnUyOUFOVm5KV1NTWnVBbm82NDhCUExyMmFxbWlrNHVKVUdVaFJsRWZ1MkhVUy9hdFNBcUF2SndYNQpmblVCT3FCN29vR0IzNVIrcU1HdlMxQ3VMMmVibnhOQmVKUHVrcmVDdnIyalAzU05BMDRZM3NSRFRtWnRhSE53Ci9nVUZpYjg0dUZ4T1ZsWnB6VWxiUHc0d2RzZnQ4aU01aThTa2ZJRk1QNkUxWmRHYXczbGJyYmVCa3lOclBRMjMKVlJxQXlESElTZ3RyNGpST2NISEZ2VGs4Z1ZQcnpwN2ZWeVR4SUlDY3BaVXVXeTgxWnNJNHh3dXRBL25RSkkyeApmNURIbzM1UGQ5WlRaR3U0ZzZNeVFrT3d2T1pTYzNhNUgxWmpwYmpXY1FLQmdRRDl0aXI1b1dYdmJYWXJYdThOCkZkTnBURGdHSks5WVJIVTM2VDJ2Nmh2WFZmSDV6QlBpb0JPSW5JVVBKakJQUGFwWjBFeEhWaDN6bFYzdlpyQk4KUnNsamtYWE1QZStROUJnYy9ubzE3c3VBZkdycURwYWkzT1NZOGlQaE1FUEpaRXRpSDVkRnVSd1E5bG1LaVEvTQpJK1UrOU9wZFc5bTdVbTNmVm9rWTJWcER0UUtCZ1FEOVM2a1lvZG5OemVDQlF5NUF5S1JlMVdoQWhWWGhidjZZClR0cGVlWER0ang5R0FYMEFxbWY5UGJGdUZuMjgveno1TTlxUlRoUHBZcGFmOElsZU1nK1NpbURra3c1VGNXL2QKRm1lbUVMajhmQlY3WW9QenlYUm9DaWpPZlR1MGNSZGJVQUxHTFZ5TEM1cWszSFFiRldCS2QxN3RuVW1QbCtucwpVM1VSc0xzc2ZRS0JnQjVUMmt0QXljaVhFeHNZSEFjNlpxMGRtVXpTc2NzaFU4bTlMY3lMZFl5R0Q0akdwbEhlCnhMYjl6c0lDMUorRVJZcTY1WU5aZmZjU0VjcCtRZkRhMTFQNW5WVXV5aVpQcDFvLzZTZnRSWkkwVFN0eFZ2eGMKMzA2UkUwemwwaFNPMHB3R0hyVU03WmZ4ZXI2ZXA2N0ZVNi8wNHRjS0ZiclluWjJtNEhpQjh0SkpBb0dCQUtoUgpSTmJuaHJLcUlvd0ROcE02UVcvN1pFR3IyUHZySkNmV0RtcEZUUE92N2RvNVZ2WEFSMFlUWHZxRzI1dGlDUVNZCm5wOThRT01QN29QdDlYcXd6WVJWakRtWU55YmY5TFA0Rlh4WEZIWkRob3J0Vmo0RUd1U2dDNm5ic25jZng2T1kKTVorN3VRbDA5cGlqSGt4NUVmbXFCVnprN21NTFVoa0hCSDV5OEk2SkFvR0FWQ1V5Z1pYU1doaVNGYncvdjVMQgpkblErNnlsN0xDYXdnWDQ5b084ZE9sUjlrdCtBR05DblNjckxsdGtLQUF3MjVkd1dqVUhFQTUvRTd1VmxhRmdMCk1yNlVoY0M0aTBBQWVjSTZBS01JZ2dsOEJaMXhiNmNxTEZTMHpCc2hyNmQ2K2ticDN0WVgwczhhdjJ4eXplTVMKaWRoeEJrK21mbi9XdHJnWXNQYTREREE9Ci0tLS0tRU5EIFBSSVZBVEUgS0VZLS0tLS0K'
  },
  gitHubAppInstallationId: {
    doc: 'GitHub Api authentication App Installation Id',
    format: String,
    env: 'GITHUB_APP_INSTALLATION_ID',
    default: '42703033'
  },
  gitHubAuthStrategy: {
    doc: 'Which auth strategy to use',
    format: ['app', 'monolambda'],
    env: 'GITHUB_AUTH_STRATEGY',
    default: 'app'
  },
  github: {
    baseUrl: {
      doc: 'Override the github base url for local testing',
      format: String,
      env: 'GITHUB_BASE_URL',
      default: ''
    },
    org: {
      doc: 'GitHub Organisation',
      format: String,
      env: 'GITHUB_APP_ORG_ID',
      default: 'DEFRA'
    },
    cdpTenantConfigRepo: {
      doc: 'Repo that holds teams/users/tenants',
      format: String,
      env: 'GITHUB_TENANT_CONFIG_REPO',
      default: 'cdp-tenant-config'
    },
    createTeamWorkflow: {
      doc: 'Create Team workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_TEAM_CREATE',
      default: 'create-team.yml'
    },
    updateTeamWorkflow: {
      doc: 'Update Team workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_TEAM_UPDATE',
      default: 'update-team.yml'
    },
    removeTeamWorkflow: {
      doc: 'Remove Team workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_TEAM_DELETE',
      default: 'remove-team.yml'
    },
    createUserWorkflow: {
      doc: 'Create User workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_USER_CREATE',
      default: 'create-user.yml'
    },
    updateUserWorkflow: {
      doc: 'Update User workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_USER_UPDATE',
      default: 'update-user.yml'
    },
    removeUserWorkflow: {
      doc: 'Remove User workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_USER_DELETE',
      default: 'remove-user.yml'
    },
    genericCdpCliWorkflow: {
      doc: 'Remove User workflow',
      format: String,
      env: 'GITHUB_WORKFLOW_GENERIC_CDP_CLI',
      default: 'generic-cdp-cli-workflow.yml'
    },
    cache: {
      orgMembers: {
        expiresIn: {
          doc: 'How long GitHub organisation members remain cached in milliseconds',
          format: Number,
          default: 8 * 60 * 60 * 1000,
          env: 'GITHUB_ORG_MEMBERS_CACHE_EXPIRES_IN'
        },
        staleIn: {
          doc: 'How long before cached GitHub organisation members are considered stale in milliseconds',
          format: Number,
          default: 10 * 60 * 1000,
          env: 'GITHUB_ORG_MEMBERS_CACHE_STALE_IN'
        },
        staleTimeout: {
          doc: 'How long to wait for fresh GitHub organisation members before serving stale data in milliseconds',
          format: Number,
          default: 300, //trigger the cache to be updated in the background
          env: 'GITHUB_ORG_MEMBERS_CACHE_STALE_TIMEOUT'
        },
        generateTimeout: {
          doc: 'How long to wait for GitHub organisation members to be generated before timing out in milliseconds',
          format: Number,
          default: 2 * 60 * 1000,
          env: 'GITHUB_ORG_MEMBERS_CACHE_GENERATE_TIMEOUT'
        }
      }
    }
  },
  oidcKeysUrl: {
    doc: 'Url to the oidc JWT keys endpoint',
    format: String,
    default:
      'https://login.microsoftonline.com/6f504113-6b64-43f2-ade9-242e05780007/discovery/v2.0/keys',
    env: 'OIDC_KEYS_URL'
  },
  oidIssuerBaseUrl: {
    doc: 'Url to oidc issuer base url',
    format: String,
    default:
      'https://login.microsoftonline.com/6f504113-6b64-43f2-ade9-242e05780007/v2.0',
    env: 'OIDC_ISSUER_BASE_URL'
  },
  httpProxy: {
    doc: 'HTTP Proxy',
    format: String,
    nullable: true,
    default: null,
    env: 'HTTP_PROXY'
  },
  tracing: {
    header: {
      doc: 'Which header to track',
      format: String,
      default: 'x-cdp-request-id',
      env: 'TRACING_HEADER'
    }
  },
  enableDocumentation: {
    doc: 'Enable API documentation',
    format: Boolean,
    default: isDevelopment
  },
  portalBackendUrl: {
    doc: 'Portal backend for deployments and deployables root API url',
    format: String,
    default: 'http://localhost:5094',
    env: 'PORTAL_BACKEND_URL'
  },
  metrics: {
    enabled: {
      doc: 'Should the service send usage metrics to cloudwatch',
      format: Boolean,
      default: false,
      env: 'METRICS_ENABLED'
    },
    interval: {
      doc: 'How frequently to send metrics (cron schedule)',
      format: String,
      default: '0 * * * *',
      env: 'METRICS_INTERVAL'
    }
  },
  inactiveUsers: {
    enabled: {
      doc: 'Should the service disable inactive users',
      format: Boolean,
      default: false,
      env: 'INACTIVE_USERS_CHECK_ENABLED'
    },
    interval: {
      doc: 'How frequently to evaluate inactive users (cron schedule)',
      format: String,
      default: '0 8 * * *',
      env: 'INACTIVE_USERS_CHECK_INTERVAL'
    },
    thresholdDays: {
      doc: 'Disable users inactive for this many days',
      format: Number,
      default: 60,
      env: 'INACTIVE_USERS_THRESHOLD_DAYS'
    }
  },
  inactiveUsersExternalAccounts: {
    enabled: {
      doc: 'Enable the inactive users external accounts scheduler',
      format: Boolean,
      default: true,
      env: 'INACTIVE_USERS_EXTERNAL_ACCOUNTS_ENABLED'
    },
    interval: {
      doc: 'Cron interval for checking inactive users external accounts',
      format: String,
      default: '0 * * * *',
      env: 'INACTIVE_USERS_EXTERNAL_ACCOUNTS_INTERVAL'
    },
    recheckDays: {
      doc: 'Number of days before rechecking an external account',
      format: 'nat',
      default: 1,
      env: 'INACTIVE_USERS_EXTERNAL_ACCOUNTS_RECHECK_DAYS'
    }
  },
  monoLambda: {
    githubTokenUrl: {
      doc: 'URL of monolambda gh token broker api',
      format: String,
      default: 'http://localhost:3939/management/github/token',
      env: 'MONOLAMBDA_GITHUB_TOKEN_URL'
    }
  }
})

config.validate({ allowed: 'strict' })

export { config }
