import { Client, FollowUp, Project } from '../models/index.js';
import { COMMITTED_STATUSES, PROJECT_STATUSES } from '../utils/constants.js';
import { addDays, todayUtc } from '../utils/dates.js';
import { FOLLOW_UP_POPULATE } from './followUp.controller.js';

/**
 * GET /api/dashboard/summary?today=YYYY-MM-DD
 *
 * Everything the dashboard shows, in one request. The independent queries run
 * in parallel. Money totals are computed inside MongoDB with an aggregation
 * pipeline, so we never load every project into memory just to add numbers.
 *
 * Definitions (also in docs/ARCHITECTURE.md):
 *  - activeProjectCount: projects with status "active"
 *  - totalBudget / totalReceived / pendingPayments: committed projects only
 *    (active, on hold, completed); leads and cancelled work are excluded
 *  - followUps.agenda: pending follow-ups that are overdue or due within 7 days
 */
export async function getSummary(req, res) {
  const owner = req.user._id;
  const today = req.valid.query.today ?? todayUtc();
  const weekEnd = addDays(today, 7);

  const [clientCount, statusRows, overdueCount, dueThisWeekCount, agenda, recentProjects] = await Promise.all([
    Client.countDocuments({ owner }),
    Project.aggregate([
      { $match: { owner } },
      { $project: { status: 1, budget: 1, received: { $sum: '$payments.amount' } } },
      { $group: { _id: '$status', count: { $sum: 1 }, budget: { $sum: '$budget' }, received: { $sum: '$received' } } },
    ]),
    FollowUp.countDocuments({ owner, status: 'pending', dueDate: { $lt: today } }),
    FollowUp.countDocuments({ owner, status: 'pending', dueDate: { $gte: today, $lt: weekEnd } }),
    FollowUp.find({ owner, status: 'pending', dueDate: { $lt: weekEnd } })
      .sort({ dueDate: 1, _id: 1 })
      .limit(6)
      .populate(FOLLOW_UP_POPULATE),
    Project.find({ owner, status: { $in: ['active', 'on_hold'] } })
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate({ path: 'client', select: 'name company' }),
  ]);

  const projectsByStatus = Object.fromEntries(PROJECT_STATUSES.map((status) => [status, 0]));
  let totalBudget = 0;
  let totalReceived = 0;
  for (const row of statusRows) {
    projectsByStatus[row._id] = row.count;
    if (COMMITTED_STATUSES.includes(row._id)) {
      totalBudget += row.budget;
      totalReceived += row.received;
    }
  }

  res.json({
    data: {
      clientCount,
      projectCount: Object.values(projectsByStatus).reduce((sum, count) => sum + count, 0),
      activeProjectCount: projectsByStatus.active,
      projectsByStatus,
      totalBudget,
      totalReceived,
      pendingPayments: totalBudget - totalReceived,
      followUps: { overdueCount, dueThisWeekCount, agenda },
      recentProjects,
    },
  });
}
