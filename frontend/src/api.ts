import type { Data, Kind } from "./types";
function csrfToken() {
  return decodeURIComponent(
    document.cookie
      .split("; ")
      .find((s) => s.startsWith("csrftoken="))
      ?.split("=")[1] || "",
  );
}
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("Сервер недоступен. Проверьте запуск Django.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const details = data?.fields
      ? Object.values(data.fields).flat().join(" ")
      : "";
    throw new Error(
      [data?.error || "Сервер недоступен. Проверьте запуск Django.", details]
        .filter(Boolean)
        .join(" "),
    );
  }
  return data as T;
}
export function loadData(year: number) {
  return request<Data>("/api/data/?year=" + year);
}
export function save(kind: Kind, payload: Record<string, string>, id?: number) {
  return request("/api/" + kind + "/" + (id ? id + "/" : ""), {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
    body: JSON.stringify(payload),
  });
}
export function remove(kind: Kind, id: number) {
  return request("/api/" + kind + "/" + id + "/", {
    method: "DELETE",
    headers: { "X-CSRFToken": csrfToken() },
  });
}

export type Suggestion = { crop_id: number; name: string; warnings: string[] };
export function getSuggestions(field: string, year: string) {
  return request<{ options: Suggestion[] }>(
    "/api/suggestions/?" + new URLSearchParams({ field, year }),
  );
}
