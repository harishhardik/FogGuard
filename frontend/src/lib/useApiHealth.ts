import { useQuery } from "@tanstack/react-query";

import { getHealth } from "@/services/api";

export type ApiState = "checking" | "online" | "offline";

export function useApiHealth() {
  const query = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const state: ApiState = query.isPending ? "checking" : query.isError ? "offline" : "online";
  return { state, health: query.data ?? null, refetch: query.refetch };
}
