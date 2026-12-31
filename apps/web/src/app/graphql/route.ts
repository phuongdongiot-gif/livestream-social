import { NextResponse } from 'next/server';
import {
  AdminReviewInput,
  ContestConfigInput,
  LeaderboardPeriod,
  LeaderboardSortBy,
  Platform,
  SubmissionStatus,
} from 'shared';
import {
  requireAdmin,
  requireAuth,
  ServerHttpError,
} from '@/server/auth';
import {
  deleteSubmissions,
  getAdminOverview,
  getAdminSubmissionById,
  getAdminSubmissions,
  getLeaderboard,
  getMySubmissions,
  getOrCreateConfig,
  getUserProfile,
  loginUser,
  registerLiveLink,
  registerUser,
  reviewSubmission,
  updateConfig,
} from '@/server/contest-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface GraphQLRequestBody {
  query?: string;
  operationName?: string;
  variables?: Record<string, unknown>;
}

function detectOperation(query: string, explicitName?: string): string {
  if (explicitName) return explicitName;
  const match = /\b(?:query|mutation)\s+([A-Za-z0-9_]+)/.exec(query);
  if (match?.[1]) return match[1];
  if (query.includes('leaderboard')) return 'Leaderboard';
  if (query.includes('mySubmissions')) return 'MySubmissions';
  if (query.includes('registerLiveLink')) return 'RegisterLiveLink';
  if (query.includes('login')) return 'Login';
  if (query.includes('register')) return 'Register';
  if (query.includes('me')) return 'Me';
  return 'Unknown';
}

function graphqlError(statusCode: number, message: string) {
  const code =
    statusCode === 401
      ? 'UNAUTHENTICATED'
      : statusCode === 403
        ? 'FORBIDDEN'
        : 'BAD_USER_INPUT';

  return NextResponse.json(
    {
      errors: [
        {
          message,
          extensions: {
            code,
            originalError: { statusCode, message },
          },
        },
      ],
    },
    { status: 200 },
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GraphQLRequestBody;
    const query = body?.query || '';
    const vars = (body?.variables || {}) as Record<string, unknown>;
    const op = detectOperation(query, body?.operationName);

    switch (op) {
      case 'Register': {
        const input = vars.input as {
          phone: string;
          fullName: string;
          employeeCode?: string | null;
          password: string;
        };
        const result = await registerUser(input);
        return NextResponse.json({ data: { register: result } });
      }

      case 'Login': {
        const input = vars.input as { phone: string; password: string };
        const result = await loginUser(input);
        return NextResponse.json({ data: { login: result } });
      }

      case 'Me': {
        const user = requireAuth(request);
        const profile = await getUserProfile(user.id);
        return NextResponse.json({ data: { me: profile } });
      }

      case 'Leaderboard': {
        const rawPeriod = String(vars.period || 'all');
        const period: LeaderboardPeriod =
          rawPeriod === 'day' || rawPeriod === 'week' || rawPeriod === 'all'
            ? rawPeriod
            : 'all';
        const rawSort = String(vars.sortBy || 'score');
        const sortBy: LeaderboardSortBy =
          rawSort === 'duration' || rawSort === 'sessions' || rawSort === 'score'
            ? rawSort
            : 'score';
        const platform =
          vars.platform === Platform.TIKTOK ||
          vars.platform === Platform.FACEBOOK
            ? (vars.platform as Platform)
            : undefined;
        const search =
          typeof vars.search === 'string' ? vars.search : undefined;
        const entries = await getLeaderboard({
          period,
          platform,
          search,
          sortBy,
        });
        return NextResponse.json({ data: { leaderboard: entries } });
      }

      case 'MySubmissions': {
        const user = requireAuth(request);
        const status =
          typeof vars.status === 'string'
            ? (vars.status as SubmissionStatus)
            : undefined;
        const result = await getMySubmissions(user.id, status);
        return NextResponse.json({ data: { mySubmissions: result } });
      }

      case 'RegisterLiveLink': {
        const user = requireAuth(request);
        const input = vars.input as {
          platform: Platform;
          channelUrl: string;
          sessionSlot?: number | null;
        };
        const result = await registerLiveLink(user.id, input);
        return NextResponse.json({ data: { registerLiveLink: result } });
      }

      case 'AdminOverview': {
        requireAdmin(request);
        const overview = await getAdminOverview();
        return NextResponse.json({ data: { adminOverview: overview } });
      }

      case 'AdminSubmissions': {
        requireAdmin(request);
        const filter = (vars.filter || {}) as {
          status?: SubmissionStatus;
          platform?: Platform;
          dateFrom?: string;
          dateTo?: string;
          search?: string;
          page?: number;
          pageSize?: number;
        };
        const result = await getAdminSubmissions(filter);
        return NextResponse.json({ data: { adminSubmissions: result } });
      }

      case 'AdminSubmission': {
        requireAdmin(request);
        const id = String(vars.id || '');
        const result = await getAdminSubmissionById(id);
        return NextResponse.json({ data: { adminSubmission: result } });
      }

      case 'ReviewSubmission': {
        const admin = requireAdmin(request);
        const id = String(vars.id || '');
        const input = vars.input as AdminReviewInput;
        const result = await reviewSubmission(id, admin.id, input);
        return NextResponse.json({ data: { reviewSubmission: result } });
      }

      case 'ContestConfig': {
        requireAdmin(request);
        const cfg = await getOrCreateConfig();
        return NextResponse.json({ data: { contestConfig: cfg } });
      }

      case 'UpdateContestConfig': {
        requireAdmin(request);
        const input = vars.input as ContestConfigInput;
        const cfg = await updateConfig(input);
        return NextResponse.json({ data: { updateContestConfig: cfg } });
      }

      case 'DeleteSubmissions': {
        requireAdmin(request);
        const ids = Array.isArray(vars.ids) ? (vars.ids as string[]) : [];
        const result = await deleteSubmissions(ids);
        return NextResponse.json({ data: { deleteSubmissions: result } });
      }

      default:
        return graphqlError(400, `Thao tác GraphQL "${op}" chưa được hỗ trợ ở chế độ Vercel Cloud.`);
    }
  } catch (err) {
    if (err instanceof ServerHttpError) {
      return graphqlError(err.statusCode, err.message);
    }
    const msg =
      err instanceof Error ? err.message : 'Lỗi xử lý GraphQL trên Vercel.';
    return graphqlError(500, msg);
  }
}
