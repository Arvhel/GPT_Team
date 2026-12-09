import "server-only";

import type { AuditLogRow } from "@/utils/supabase/database.types";
import { requireSuperadmin } from "@/utils/supabase/superadmin-access";

const auditLogPageSize = 50;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export type AuditLogFilters = {
  userId: string;
  actionType: string;
  module: string;
  startDate: string;
  endDate: string;
  page: number;
};

export type AuditLogSearchParams = {
  user?: string;
  action?: string;
  module?: string;
  from?: string;
  to?: string;
  page?: string;
};

export type AuditLogUserOption = {
  id: string;
  email: string;
  name: string;
};

export type AuditLogEntry = AuditLogRow & {
  userName: string;
  userEmail: string | null;
};

export type AuditLogPageResult =
  | {
      success: true;
      entries: AuditLogEntry[];
      users: AuditLogUserOption[];
      filters: AuditLogFilters;
      page: number;
      pageCount: number;
      totalCount: number;
      rangeStart: number;
      rangeEnd: number;
    }
  | {
      success: false;
      error: "invalid-filters" | "load-failed";
      filters: AuditLogFilters;
      users: AuditLogUserOption[];
    };

function isValidDate(value: string) {
  if (!datePattern.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function parseFilters(params: AuditLogSearchParams) {
  const userId = params.user?.trim() ?? "";
  const actionType = params.action?.trim() ?? "";
  const moduleName = params.module?.trim() ?? "";
  const startDate = params.from?.trim() ?? "";
  const endDate = params.to?.trim() ?? "";
  const parsedPage = params.page ? Number(params.page) : 1;
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 100_000
      ? parsedPage
      : 1;
  const filters = {
    userId,
    actionType,
    module: moduleName,
    startDate,
    endDate,
    page,
  };

  const valid =
    (!userId || userId === "__system" || uuidPattern.test(userId)) &&
    actionType.length <= 64 &&
    moduleName.length <= 64 &&
    (!startDate || isValidDate(startDate)) &&
    (!endDate || isValidDate(endDate)) &&
    (!startDate || !endDate || startDate <= endDate) &&
    page === parsedPage;

  return { filters, valid };
}

function getEndExclusive(endDate: string) {
  if (!endDate) {
    return null;
  }

  const endExclusive = new Date(`${endDate}T00:00:00.000Z`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  return endExclusive.toISOString();
}

function getUserName(user: { full_name: string | null; email: string }) {
  return user.full_name?.trim() || user.email;
}

export async function getAuditLogPageData(
  params: AuditLogSearchParams,
): Promise<AuditLogPageResult> {
  const { supabase } = await requireSuperadmin();
  const parsed = parseFilters(params);
  const { filters } = parsed;

  if (!parsed.valid) {
    return {
      success: false,
      error: "invalid-filters",
      filters,
      users: [],
    };
  }

  let countQuery = supabase
    .from("audit_logs")
    .select("id", { count: "exact", head: true });

  if (filters.userId === "__system") {
    countQuery = countQuery.is("user_id", null);
  } else if (filters.userId) {
    countQuery = countQuery.eq("user_id", filters.userId);
  }
  if (filters.actionType) {
    countQuery = countQuery.eq("action_type", filters.actionType);
  }
  if (filters.module) {
    countQuery = countQuery.eq("module", filters.module);
  }
  if (filters.startDate) {
    countQuery = countQuery.gte(
      "created_at",
      `${filters.startDate}T00:00:00.000Z`,
    );
  }
  const endExclusive = getEndExclusive(filters.endDate);
  if (endExclusive) {
    countQuery = countQuery.lt("created_at", endExclusive);
  }

  const [profilesResult, countResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name")
      .order("full_name", { ascending: true }),
    countQuery,
  ]);

  if (profilesResult.error) {
    console.error("[audit-logs.users] Unable to load profile options.", profilesResult.error);
    return {
      success: false,
      error: "load-failed",
      filters,
      users: [],
    };
  }
  if (countResult.error) {
    console.error("[audit-logs.count] Unable to count audit logs.", countResult.error);
    return {
      success: false,
      error: "load-failed",
      filters,
      users: [],
    };
  }

  const users = profilesResult.data.map((profile) => ({
    id: profile.id,
    email: profile.email,
    name: getUserName(profile),
  }));
  const totalCount = countResult.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / auditLogPageSize));
  const page = Math.min(filters.page, pageCount);
  const offset = (page - 1) * auditLogPageSize;

  let logsQuery = supabase
    .from("audit_logs")
    .select("id, user_id, action_type, module, record_id, details, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + auditLogPageSize - 1);

  if (filters.userId === "__system") {
    logsQuery = logsQuery.is("user_id", null);
  } else if (filters.userId) {
    logsQuery = logsQuery.eq("user_id", filters.userId);
  }
  if (filters.actionType) {
    logsQuery = logsQuery.eq("action_type", filters.actionType);
  }
  if (filters.module) {
    logsQuery = logsQuery.eq("module", filters.module);
  }
  if (filters.startDate) {
    logsQuery = logsQuery.gte(
      "created_at",
      `${filters.startDate}T00:00:00.000Z`,
    );
  }
  if (endExclusive) {
    logsQuery = logsQuery.lt("created_at", endExclusive);
  }

  const { data: logs, error } = await logsQuery;
  if (error) {
    console.error("[audit-logs.list] Unable to load audit log records.", error);
    return {
      success: false,
      error: "load-failed",
      filters,
      users,
    };
  }

  const usersById = new Map(users.map((user) => [user.id, user]));
  const entries = logs.map((log) => {
    const user = log.user_id ? usersById.get(log.user_id) : null;

    return {
      ...log,
      userName: user?.name ?? (log.user_id ? "Unknown user" : "System"),
      userEmail: user?.email ?? null,
    };
  });

  return {
    success: true,
    entries,
    users,
    filters: { ...filters, page },
    page,
    pageCount,
    totalCount,
    rangeStart: offset + 1,
    rangeEnd: offset + entries.length,
  };
}
