import {
  adminService,
  API_BASE_URL,
  authService,
  getStoredToken,
  leaderboardService,
  resolveAssetUrl,
  setStoredToken,
  submissionsService,
} from '@/services';
import { ApiError } from '@/utils/error';

export { API_BASE_URL, ApiError, getStoredToken, resolveAssetUrl, setStoredToken };

export const apiClient = {
  register: authService.register,
  login: authService.login,
  getMe: authService.getMe,
  submitLivestream: submissionsService.submitLivestream,
  getMySubmissions: submissionsService.getMySubmissions,
  getLeaderboard: leaderboardService.getLeaderboard,
  getAdminOverview: adminService.getOverview,
  getAdminSubmissions: adminService.getSubmissions,
  getAdminSubmissionById: adminService.getSubmissionById,
  reviewSubmission: adminService.reviewSubmission,
  exportAdminSubmissionsCsv: adminService.exportSubmissionsCsv,
  getContestConfig: adminService.getConfig,
  updateContestConfig: adminService.updateConfig,
};
