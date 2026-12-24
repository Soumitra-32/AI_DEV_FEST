import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useQuery } from "@/lib/use-query";

it("drops an answer that arrives after the view has moved on", async () => {
  const answers = new Map<string, (value: string) => void>();
  const load = (key: string) => () => new Promise<string>((resolve) => answers.set(key, resolve));
  const { result, rerender } = renderHook(({ key }) => useQuery(key, load(key)), { initialProps: { key: "old" } });
  rerender({ key: "new" });
  await act(async () => answers.get("new")?.("new answer"));
  await act(async () => answers.get("old")?.("old answer"));
  expect(result.current.data).toBe("new answer");
});

it("can be tried again after a failure", async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("ok");
  const { result } = renderHook(() => useQuery("x", fetcher));
  await waitFor(() => expect(result.current.failed).toBe(true));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current).toMatchObject({ data: "ok", failed: false, loading: false }));
});
