import type {
  ApiErrorBody,
  Coach,
  Learner,
  LearnerProfile,
  Student,
  StudentDetail,
} from "@/lib/types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!isRecord(value) || !isRecord(value.error)) {
    return false;
  }
  return typeof value.error.message === "string" && typeof value.error.code === "string";
}

async function request<T>(
  path: string,
  options: {
    coachId?: string;
    learnerId?: string;
    method?: "GET" | "POST";
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers = new Headers();
  if (options.coachId) {
    headers.set("X-Coach-Id", options.coachId);
  }
  if (options.learnerId) {
    headers.set("X-Learner-Id", options.learnerId);
  }
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      "Unable to reach the server. Check that the backend is running and try again.",
      0,
      "network_error",
    );
  }

  let payload: unknown;
  try {
    const text = await response.text();
    payload = text.length > 0 ? (JSON.parse(text) as unknown) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (isApiErrorBody(payload)) {
      throw new ApiError(payload.error.message, response.status, payload.error.code);
    }
    throw new ApiError(
      `The server returned an unexpected response (${response.status}).`,
      response.status,
      "invalid_error_response",
    );
  }

  if (payload === null) {
    throw new ApiError(
      "The server returned an empty or invalid response. Please retry.",
      response.status,
      "invalid_response",
    );
  }
  return payload as T;
}

export function getCoaches(signal?: AbortSignal): Promise<Coach[]> {
  return request<Coach[]>("/api/coaches", { signal });
}

export function getStudents(coachId: string, signal?: AbortSignal): Promise<Student[]> {
  return request<Student[]>("/api/students", { coachId, signal });
}

export function getStudent(
  coachId: string,
  studentId: string,
  signal?: AbortSignal,
): Promise<StudentDetail> {
  return request<StudentDetail>(`/api/students/${encodeURIComponent(studentId)}`, {
    coachId,
    signal,
  });
}

export function enrollStudent(
  coachId: string,
  studentId: string,
  courseId: string,
  signal?: AbortSignal,
): Promise<StudentDetail> {
  return request<StudentDetail>(
    `/api/students/${encodeURIComponent(studentId)}/enrollments`,
    {
      coachId,
      method: "POST",
      body: { course_id: courseId },
      signal,
    },
  );
}

export function getLearners(signal?: AbortSignal): Promise<Learner[]> {
  return request<Learner[]>("/api/learners", { signal });
}

export function getLearnerProfile(
  learnerId: string,
  signal?: AbortSignal,
): Promise<LearnerProfile> {
  return request<LearnerProfile>(`/api/learners/${encodeURIComponent(learnerId)}/profile`, {
    learnerId,
    signal,
  });
}

export function submitCertificate(
  learnerId: string,
  code: string,
  signal?: AbortSignal,
): Promise<LearnerProfile> {
  return request<LearnerProfile>(
    `/api/learners/${encodeURIComponent(learnerId)}/certificate-submissions`,
    {
      learnerId,
      method: "POST",
      body: { code },
      signal,
    },
  );
}
