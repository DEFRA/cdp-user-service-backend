import { subDays } from 'date-fns'
import { UTCDate } from '@date-fns/utc'
import { findAdminUserIds } from '../../permissions/helpers/relationships/relationships.js'

export async function findInactiveUsers(db, cutoffDate, includeDisabled) {
  const adminUserIds = await findAdminUserIds(db)

  const query = {
    _id: { $nin: adminUserIds },
    $or: [
      { lastActive: { $lt: cutoffDate } },
      {
        lastActive: { $exists: false },
        createdAt: { $lt: cutoffDate }
      }
    ]
  }

  if (!includeDisabled) {
    query.disabled = { $ne: true }
  }

  return db
    .collection('users')
    .find(query, {
      projection: {
        _id: 1,
        name: 1,
        lastActive: 1,
        externalAccounts: 1
      }
    })
    .toArray()
}

export async function disableInactiveUsers(db, thresholdDays) {
  const now = new UTCDate()
  const cutoffDate = subDays(now, thresholdDays)

  const staleUsers = await findInactiveUsers(db, cutoffDate, false)

  for (const staleUser of staleUsers) {
    await db.collection('users').updateOne(
      { _id: staleUser._id },
      {
        $set: {
          disabled: true,
          disabledAt: now,
          disabledBy: 'system',
          disabledReason: 'inactivity',
          updatedAt: now
        }
      }
    )
  }

  return staleUsers
}
