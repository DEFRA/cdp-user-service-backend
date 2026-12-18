import { UTCDate } from '@date-fns/utc'
import { schedule } from 'node-cron'
import { disableInactiveUsers } from '../../api/users/helpers/disable-inactive-users.js'
import { acquireLock } from '../mongo-lock.js'
import { recordAudit } from '../audit/record-audit.js'

export const inactiveUsersScheduler = {
  plugin: {
    name: 'inactive-users-scheduler',
    version: '1.0.0',
    once: true,
    register: async function (server, options) {
      const { logger, events } = server
      if (!options.enabled) {
        logger.info('Inactive users scheduler disabled')
        return
      }

      logger.info(
        `Setting up inactive users cron scheduler: ${options.interval}`
      )

      const task = schedule(
        options.interval,
        () => disableInactiveUsersTask(server, options.thresholdDays),
        {
          noOverlap: true
        }
      )

      events.on('stop', async () => {
        logger.info('Stopping inactive users scheduler')
        task.stop()
      })
    }
  }
}

async function disableInactiveUsersTask(server, thresholdDays) {
  const { locker, logger, db } = server
  let lock
  try {
    lock = await acquireLock(locker, 'disable-inactive-users', logger)

    if (!lock) {
      return
    }

    const staleUsers = await disableInactiveUsers(db, thresholdDays)

    for (const staleUser of staleUsers) {
      await recordAudit({
        category: 'user',
        action: 'Disabled',
        performedBy: 'system',
        performedAt: new UTCDate(),
        details: {
          user: {
            userId: staleUser._id,
            displayName: staleUser.name
          },
          reason: 'inactivity',
          trigger: 'scheduled',
          lastActive: staleUser.lastActive ?? null
        }
      })
    }
  } catch (error) {
    logger.error(error, 'Failed to disable inactive users')
  } finally {
    lock?.free()
  }
}
