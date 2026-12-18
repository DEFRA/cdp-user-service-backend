import { EventEmitter } from 'node:events'

import { beforeEach, describe, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  schedule: vi.fn(),
  findInactiveUsers: vi.fn(),
  acquireLock: vi.fn(),
  EntraUserIdExists: vi.fn(),
  gitHubOrgMemberExists: vi.fn()
}))

vi.mock('node-cron', () => ({
  schedule: mocks.schedule
}))

vi.mock('../../api/users/helpers/disable-inactive-users.js', () => ({
  findInactiveUsers: mocks.findInactiveUsers
}))

vi.mock('../mongo-lock.js', () => ({
  acquireLock: mocks.acquireLock
}))

vi.mock('../../api/lookups/helpers/entra-user-id-exists.js', () => ({
  EntraUserIdExists: mocks.EntraUserIdExists
}))

vi.mock('../../api/lookups/helpers/git-hub-org-member-exists.js', () => ({
  gitHubOrgMemberExists: mocks.gitHubOrgMemberExists
}))

import { inactiveUsersExternalAccountsScheduler } from './inactive-users-external-accounts-scheduler.js'

describe('inactive-users-external-accounts-scheduler', () => {
  let server
  let scheduledCallback
  let stopTask
  let freeLock
  let updateOne

  const options = {
    enabled: true,
    interval: '0 8 * * *',
    thresholdDays: 60,
    recheckDays: 1
  }

  const userFixture = {
    _id: 'user-123',
    name: 'Test User',
    externalAccounts: {
      entra: {},
      github: {
        username: 'testuser'
      }
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()

    scheduledCallback = undefined
    stopTask = vi.fn()
    freeLock = vi.fn()
    updateOne = vi.fn().mockResolvedValue({ modifiedCount: 1 })

    const collection = {
      updateOne
    }

    server = {
      locker: {},
      logger: {
        info: vi.fn(),
        error: vi.fn()
      },
      events: new EventEmitter(),
      db: {
        collection: vi.fn().mockReturnValue(collection)
      },
      msGraph: {},
      octokit: {}
    }

    mocks.schedule.mockImplementation((interval, callback, scheduleOptions) => {
      scheduledCallback = callback

      return {
        stop: stopTask
      }
    })

    mocks.findInactiveUsers.mockResolvedValue([])
    mocks.acquireLock.mockResolvedValue({
      free: freeLock
    })
    mocks.EntraUserIdExists.mockResolvedValue(true)
    mocks.gitHubOrgMemberExists.mockResolvedValue(true)
  })

  async function registerScheduler(schedulerOptions = options) {
    await inactiveUsersExternalAccountsScheduler.plugin.register(
      server,
      schedulerOptions
    )
  }

  async function runScheduler(users, schedulerOptions = options) {
    mocks.findInactiveUsers.mockResolvedValue(users)

    await registerScheduler(schedulerOptions)
    await scheduledCallback()
  }

  describe('Registration', () => {
    test('Should not schedule when disabled', async () => {
      await registerScheduler({
        ...options,
        enabled: false
      })

      expect(mocks.schedule).not.toHaveBeenCalled()
      expect(server.logger.info).toHaveBeenCalledWith(
        'Inactive users external accounts scheduler disabled'
      )
    })

    test('Should schedule using the configured interval', async () => {
      await registerScheduler()

      expect(mocks.schedule).toHaveBeenCalledWith(
        options.interval,
        expect.any(Function),
        { noOverlap: true }
      )
    })

    test('Should stop the scheduled task when the server stops', async () => {
      await registerScheduler()

      server.events.emit('stop')

      expect(stopTask).toHaveBeenCalledOnce()
    })
  })

  describe('When checking inactive users', () => {
    test('Should find inactive users including disabled users', async () => {
      await runScheduler([userFixture])

      expect(mocks.findInactiveUsers).toHaveBeenCalledWith(
        server.db,
        expect.any(Date),
        true
      )
    })

    test('Should not process users when the lock cannot be acquired', async () => {
      mocks.acquireLock.mockResolvedValue(null)

      await runScheduler([userFixture])

      expect(mocks.findInactiveUsers).not.toHaveBeenCalled()
      expect(updateOne).not.toHaveBeenCalled()
      expect(freeLock).not.toHaveBeenCalled()
    })

    test('Should release the lock after processing users', async () => {
      await runScheduler([userFixture])

      expect(freeLock).toHaveBeenCalledOnce()
    })
  })

  describe('Entra checks', () => {
    test('Should check Entra and update the existence status', async () => {
      mocks.EntraUserIdExists.mockResolvedValue(true)

      await runScheduler([userFixture])

      expect(mocks.EntraUserIdExists).toHaveBeenCalledWith(
        server.msGraph,
        userFixture._id
      )

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.entra.exists': true,
            'externalAccounts.entra.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should record when the Entra account does not exist', async () => {
      mocks.EntraUserIdExists.mockResolvedValue(false)

      await runScheduler([userFixture])

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.entra.exists': false,
            'externalAccounts.entra.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should skip Entra when recently checked', async () => {
      const user = {
        ...userFixture,
        externalAccounts: {
          entra: {
            exists: true,
            checkedAt: new Date(Date.now() - 60 * 60 * 1000)
          }
        }
      }

      await runScheduler([user])

      expect(mocks.EntraUserIdExists).not.toHaveBeenCalled()
    })

    test('Should log an error when the Entra lookup fails', async () => {
      const error = new Error('Graph unavailable')
      mocks.EntraUserIdExists.mockRejectedValue(error)

      await runScheduler([userFixture])

      expect(server.logger.error).toHaveBeenCalledWith(
        error,
        `Failed to check Entra existence for user ${userFixture._id}`
      )

      expect(updateOne).not.toHaveBeenCalledWith(
        { _id: userFixture._id },
        expect.objectContaining({
          $set: expect.objectContaining({
            'externalAccounts.entra.checkedAt': expect.any(Date)
          })
        })
      )
    })
  })

  describe('GitHub checks', () => {
    test('Should check GitHub organisation membership', async () => {
      await runScheduler([userFixture])

      expect(mocks.gitHubOrgMemberExists).toHaveBeenCalledWith(
        server.octokit,
        'testuser'
      )

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.github.username': 'testuser',
            'externalAccounts.github.orgMember': true,
            'externalAccounts.github.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should record when the user is not an organisation member', async () => {
      mocks.gitHubOrgMemberExists.mockResolvedValue(false)

      await runScheduler([userFixture])

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.github.username': 'testuser',
            'externalAccounts.github.orgMember': false,
            'externalAccounts.github.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should skip GitHub when no username is linked', async () => {
      const user = {
        ...userFixture,
        externalAccounts: {
          entra: {}
        }
      }

      await runScheduler([user])

      expect(mocks.gitHubOrgMemberExists).not.toHaveBeenCalled()
    })

    test('Should skip GitHub when recently checked', async () => {
      const user = {
        ...userFixture,
        externalAccounts: {
          github: {
            username: 'testuser',
            orgMember: true,
            checkedAt: new Date(Date.now() - 60 * 60 * 1000)
          }
        }
      }

      await runScheduler([user])

      expect(mocks.gitHubOrgMemberExists).not.toHaveBeenCalled()
    })

    test('Should log an error when the GitHub lookup fails', async () => {
      const error = new Error('GitHub unavailable')
      mocks.gitHubOrgMemberExists.mockRejectedValue(error)

      await runScheduler([userFixture])

      expect(server.logger.error).toHaveBeenCalledWith(
        error,
        `Failed to check GitHub organisation membership for user ${userFixture._id}`
      )
    })
  })

  describe('Independent provider checks', () => {
    test('Should check GitHub when Entra was recently checked', async () => {
      const user = {
        ...userFixture,
        externalAccounts: {
          entra: {
            exists: true,
            checkedAt: new Date(Date.now() - 60 * 60 * 1000)
          },
          github: {
            username: 'testuser',
            checkedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
          }
        }
      }

      await runScheduler([user])

      expect(mocks.EntraUserIdExists).not.toHaveBeenCalled()
      expect(mocks.gitHubOrgMemberExists).toHaveBeenCalledOnce()
    })

    test('Should check Entra when GitHub was recently checked', async () => {
      const user = {
        ...userFixture,
        externalAccounts: {
          entra: {},
          github: {
            username: 'testuser',
            orgMember: true,
            checkedAt: new Date(Date.now() - 60 * 60 * 1000)
          }
        }
      }

      await runScheduler([user])

      expect(mocks.EntraUserIdExists).toHaveBeenCalledOnce()
      expect(mocks.gitHubOrgMemberExists).not.toHaveBeenCalled()
    })

    test('Should still check GitHub when the Entra lookup fails', async () => {
      mocks.EntraUserIdExists.mockRejectedValue(new Error('Graph unavailable'))

      await runScheduler([userFixture])

      expect(mocks.gitHubOrgMemberExists).toHaveBeenCalledOnce()

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.github.username': 'testuser',
            'externalAccounts.github.orgMember': true,
            'externalAccounts.github.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should still check Entra when the GitHub lookup fails', async () => {
      mocks.gitHubOrgMemberExists.mockRejectedValue(
        new Error('GitHub unavailable')
      )

      await runScheduler([userFixture])

      expect(mocks.EntraUserIdExists).toHaveBeenCalledOnce()

      expect(updateOne).toHaveBeenCalledWith(
        { _id: userFixture._id },
        {
          $set: {
            'externalAccounts.entra.exists': true,
            'externalAccounts.entra.checkedAt': expect.any(Date)
          }
        }
      )
    })

    test('Should preserve the other external account fields when updating', async () => {
      await runScheduler([userFixture])

      expect(updateOne).toHaveBeenCalledTimes(2)

      const updates = updateOne.mock.calls.map((call) => call[1].$set)

      expect(updates[0]).not.toHaveProperty('externalAccounts.github')
      expect(updates[1]).not.toHaveProperty('externalAccounts.entra')
    })
  })
})
