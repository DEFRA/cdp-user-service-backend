import { UTCDate } from '@date-fns/utc'
import { schedule } from 'node-cron'
import { subDays } from 'date-fns'
import { findInactiveUsers } from '../../api/users/helpers/disable-inactive-users.js'
import { acquireLock } from '../mongo-lock.js'
import { EntraUserIdExists } from '../../api/lookups/helpers/entra-user-id-exists.js'
import { gitHubOrgMemberExists } from '../../api/lookups/helpers/git-hub-org-member-exists.js'

export const inactiveUsersExternalAccountsScheduler = {
  plugin: {
    name: 'inactive-users-external-accounts-scheduler',
    version: '1.0.0',
    once: true,
    register: async function (server, options) {
      const { logger, events } = server

      if (!options.enabled) {
        logger.info('Inactive users external accounts scheduler disabled')
        return
      }

      logger.info(
        `Setting up inactive users external accounts cron scheduler: ${options.interval}`
      )

      const task = schedule(
        options.interval,
        () => checkInactiveUsersExternalAccountsTask(server, options),
        {
          noOverlap: true
        }
      )

      events.on('stop', async () => {
        logger.info('Stopping inactive users external accounts scheduler')
        task.stop()
      })
    }
  }
}

async function checkInactiveUsersExternalAccountsTask(server, options) {
  const { locker, logger, db } = server
  const { thresholdDays, recheckDays } = options

  let lock

  try {
    lock = await acquireLock(
      locker,
      'check-inactive-users-external-accounts',
      logger
    )

    if (!lock) {
      return
    }

    const now = new UTCDate()
    const cutoffDate = subDays(now, thresholdDays)
    const recheckDate = subDays(now, recheckDays)

    const staleUsers = await findInactiveUsers(db, cutoffDate, true)

    for (const staleUser of staleUsers) {
      await checkEntra(staleUser, now, recheckDate, server)
      await checkGitHub(staleUser, now, recheckDate, server)
    }
    logger.info(`Found ${staleUsers.length} inactive users to check`)
  } catch (error) {
    logger.error(error, 'Failed to check inactive users external accounts')
  } finally {
    lock?.free()
  }
}

async function checkEntra(user, now, recheckDate, { msGraph, db, logger }) {
  const entra = user.externalAccounts?.entra

  if (entra?.checkedAt && entra.checkedAt >= recheckDate) {
    return
  }

  try {
    const exists = await EntraUserIdExists(msGraph, user._id)

    await db.collection('users').updateOne(
      { _id: user._id },
      {
        $set: {
          'externalAccounts.entra.exists': exists,
          'externalAccounts.entra.checkedAt': now
        }
      }
    )
  } catch (error) {
    logger.error(error, `Failed to check Entra existence for user ${user._id}`)
  }
}

async function checkGitHub(user, now, recheckDate, { octokit, db, logger }) {
  if (!user.externalAccounts?.github?.username) {
    return
  }

  const { username, checkedAt } = user.externalAccounts.github

  if (checkedAt && checkedAt >= recheckDate) {
    return
  }

  try {
    const orgMember = await gitHubOrgMemberExists(octokit, username)

    await db.collection('users').updateOne(
      { _id: user._id },
      {
        $set: {
          'externalAccounts.github.username': username,
          'externalAccounts.github.orgMember': orgMember,
          'externalAccounts.github.checkedAt': now
        }
      }
    )
  } catch (error) {
    logger.error(
      error,
      `Failed to check GitHub organisation membership for user ${user._id}`
    )
  }
}
