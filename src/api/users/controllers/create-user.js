import Boom from '@hapi/boom'

import { createUserValidationSchema } from '../helpers/create-user-validation-schema.js'
import { MongoErrors } from '../../../helpers/mongodb-errors.js'
import { EntraUserIdExists } from '../../lookups/helpers/entra-user-id-exists.js'
import { gitHubOrgMemberExists } from '../../lookups/helpers/git-hub-org-member-exists.js'
import { createUser } from '../helpers/create-user.js'
import { scopes } from '@defra/cdp-validation-kit'
import { UTCDate } from '@date-fns/utc'

export const createUserController = {
  options: {
    validate: {
      payload: createUserValidationSchema
    },
    auth: {
      strategy: 'azure-oidc',
      access: {
        scope: [scopes.admin]
      }
    }
  },
  handler: async (request, h) => {
    const { userId, name, email, github } = request.payload
    const userExists = await EntraUserIdExists(request.msGraph, userId)

    if (!userExists) {
      throw Boom.badData('User does not exist in Entra')
    }

    if (github) {
      const isOrgMember = await gitHubOrgMemberExists(request.octokit, github)
      if (!isOrgMember) {
        throw Boom.badData('User is not a member of the GitHub organisation')
      }
    }

    const now = new UTCDate()

    const dbUser = {
      _id: userId,
      name,
      email,
      github,
      externalAccounts: {
        entra: {
          exists: true,
          checkedAt: now
        },
        ...(github && {
          github: {
            username: github,
            orgMember: true,
            checkedAt: now
          }
        })
      }
    }

    try {
      const user = await createUser(request.db, dbUser)
      return h.response(user).code(201)
    } catch (error) {
      if (error?.code === MongoErrors.DuplicateKey) {
        return Boom.conflict('User already exists')
      }
      throw error
    }
  }
}
