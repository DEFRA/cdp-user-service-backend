import Boom from '@hapi/boom'
import isNull from 'lodash/isNull.js'

import { config } from '#config/config.js'
import { UTCDate } from '@date-fns/utc'
import { updateUserValidationSchema } from '../helpers/update-user-validation-schema.js'
import { getUser } from '../helpers/get-user.js'
import { buildUpdateFields } from '../../../helpers/build-update-fields.js'
import { gitHubOrgMemberExists } from '../../lookups/helpers/git-hub-org-member-exists.js'
import { updateUser } from '../helpers/update-user.js'
import { requireLock } from '../../../helpers/mongo-lock.js'
import { scopes, statusCodes } from '@defra/cdp-validation-kit'

const updateUserController = {
  options: {
    validate: {
      payload: updateUserValidationSchema(config.get('isProduction'))
    },
    auth: {
      strategy: 'azure-oidc',
      access: {
        scope: [scopes.admin, 'user:{params.userId}']
      }
    }
  },
  handler: async (request, h) => {
    const payload = request.payload
    const userId = request.params.userId
    const existingUser = await getUser(request.db, userId)

    if (isNull(existingUser)) {
      throw Boom.notFound('User not found')
    }

    const updateFields = buildUpdateFields(existingUser, payload, [
      'name',
      'email',
      'github'
    ])

    if (Object.hasOwn(updateFields?.$set ?? {}, 'github')) {
      const username = updateFields.$set.github
      const orgMember = await gitHubOrgMemberExists(request.octokit, username)

      if (!orgMember) {
        throw Boom.badData('User is not a member of the GitHub organisation')
      }

      const now = new UTCDate()

      Object.assign(updateFields.$set, {
        'externalAccounts.github.username': username,
        'externalAccounts.github.orgMember': true,
        'externalAccounts.github.checkedAt': now
      })
    }

    // GitHub username removed
    if (Object.hasOwn(updateFields?.$unset ?? {}, 'github')) {
      updateFields.$unset['externalAccounts.github'] = ''
    }

    const lock = await requireLock(request.locker, 'users')
    let updatedUser
    try {
      updatedUser = await updateUser(request.db, userId, updateFields)
    } finally {
      lock.free()
    }
    return h.response(updatedUser).code(statusCodes.ok)
  }
}

export { updateUserController }
