import Joi from 'joi'
import Boom from '@hapi/boom'
import {
  userIdValidation,
  scopes,
  statusCodes
} from '@defra/cdp-validation-kit'
import { recordAudit } from '../../../helpers/audit/record-audit.js'
import { deleteUserRelationships } from '../../permissions/helpers/relationships/relationships.js'
import { deleteUser } from '../helpers/delete-user.js'
import { UTCDate } from '@date-fns/utc'
import { getUserOnly } from '../helpers/get-user.js'

const deleteUserController = {
  options: {
    validate: {
      params: Joi.object({
        userId: userIdValidation
      })
    },
    auth: {
      strategy: 'azure-oidc',
      access: {
        scope: [scopes.admin]
      }
    }
  },
  handler: async (request, h) => {
    try {
      const userId = request.params?.userId
      const existingUser = await getUserOnly(request.db, userId)
      if (!existingUser) {
        return Boom.notFound('User not found')
      }

      const deleted = await deleteUser(request.db, userId)
      await deleteUserRelationships(request.db, userId)
      if (!deleted) {
        return Boom.notFound('User not found')
      }

      await recordAudit({
        category: 'user',
        action: 'Deleted',
        performedBy: {
          id: request.auth.credentials.id,
          displayName: request.auth.credentials.displayName
        },
        performedAt: new UTCDate(),
        details: {
          user: {
            userId,
            displayName: existingUser.name
          },
          reason: null,
          trigger: 'manual'
        }
      })
      return h.response().code(statusCodes.ok)
    } catch (error) {
      if (error.isBoom) {
        return error
      }

      return Boom.notImplemented('Something went wrong. User not deleted!')
    }
  }
}

export { deleteUserController }
