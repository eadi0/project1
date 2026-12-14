import { navigate, useRoute } from "../router";

export function usePathname(): string {
  return useRoute().path;
}

export function useRouter() {
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => navigate(href),
    back: () => window.history.back(),
    refresh: () => undefined,
    prefetch: () => undefined,
  };
}
