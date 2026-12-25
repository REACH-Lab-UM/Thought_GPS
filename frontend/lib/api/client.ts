const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

const BACKEND_UNAVAILABLE_MESSAGE =
  "Could not reach the backend. Start it with: cd backend && uvicorn app.main:app --reload";

export async function postJson<TResponse>(
  path: string,
  payload?: unknown,
  method: "DELETE" | "PATCH" | "POST" | "PUT" = "POST",
): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      body: payload === undefined ? undefined : JSON.stringify(payload),
      credentials: "include",
      headers: payload === undefined ? undefined : { "Content-Type": "application/json" },
      method,
    });
  } catch {
    throw new Error(BACKEND_UNAVAILABLE_MESSAGE);
  }

  return parseResponse<TResponse>(response);
}

export async function getJson<TResponse>(path: string): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  } catch {
    throw new Error(BACKEND_UNAVAILABLE_MESSAGE);
  }

  return parseResponse<TResponse>(response);
}

export function toErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

async function parseResponse<TResponse>(response: Response): Promise<TResponse> {
  const responseBody: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(readErrorDetail(responseBody));
  }

  return responseBody as TResponse;
}

function readErrorDetail(responseBody: unknown) {
  if (
    typeof responseBody === "object" &&
    responseBody !== null &&
    "detail" in responseBody &&
    typeof responseBody.detail === "string"
  ) {
    return responseBody.detail;
  }

  return "Request failed.";
}
