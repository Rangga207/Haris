/**
 * Shared client fetch helpers with timeout protection and safe JSON/text error extraction
 * so submit buttons never hang indefinitely or crash on non-JSON proxy error responses.
 */

const DEFAULT_TIMEOUT_MS = 25000;

async function parseApiPayload(res: Response): Promise<Record<string, unknown>> {
  const rawText = await res.text().catch(() => "");
  if (!rawText) return {};

  try {
    return JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return { rawText };
  }
}

function buildFriendlyHttpError(res: Response, data: Record<string, unknown>): string {
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (res.status === 413) {
    return "Uploaded image exceeds the server request limit (~4.5 MB). Please choose a smaller photo.";
  }
  if (res.status === 504 || res.status === 502) {
    return "Server timed out while processing the request. Please try again.";
  }
  return `Request failed (HTTP ${res.status}).`;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...rest } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...rest,
      signal: options.signal ?? controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(headers || {}),
      },
    });

    const data = await parseApiPayload(res);
    if (!res.ok) {
      throw new Error(buildFriendlyHttpError(res, data));
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out. Check your connection and try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function submitFormDataWithTimeout<T>(
  url: string,
  formData: FormData,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    const data = await parseApiPayload(res);
    if (!res.ok) {
      throw new Error(buildFriendlyHttpError(res, data));
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Upload/request timed out. Check your connection or try a smaller image.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
