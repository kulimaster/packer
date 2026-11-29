import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, invalidateCsrfToken, toApiError } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type CurrentUser = components['schemas']['UserResponse'];

export const authKeys = {
  me: ['auth', 'me'] as const,
};

/**
 * Vrací `null` pro nepřihlášeného – 401 je běžný stav, ne chyba, a stránka podle něj
 * zobrazí přihlášení. Ostatní chyby se propagují do `error`.
 */
export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: async (): Promise<CurrentUser | null> => {
      const { data, error, response } = await api.GET('/api/auth/me');

      if (data) {
        return data;
      }

      if (response.status === 401) {
        return null;
      }

      throw toApiError(error, response.status);
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = LoginInput & {
  displayName: string;
};

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: LoginInput): Promise<CurrentUser> => {
      const { data, error, response } = await api.POST('/api/auth/login', { body: input });

      if (!data) {
        throw toApiError(error, response.status);
      }

      invalidateCsrfToken();
      return data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RegisterInput): Promise<CurrentUser> => {
      const { data, error, response } = await api.POST('/api/auth/register', { body: input });

      if (!data) {
        throw toApiError(error, response.status);
      }

      invalidateCsrfToken();
      return data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (displayName: string): Promise<CurrentUser> => {
      const { data, error, response } = await api.PUT('/api/auth/profile', {
        body: { displayName },
      });

      if (!data) {
        throw toApiError(error, response.status);
      }

      return data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
    },
  });
}

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export function useChangePassword() {
  return useMutation({
    mutationFn: async (input: ChangePasswordInput): Promise<void> => {
      const { error, response } = await api.PUT('/api/auth/password', { body: input });

      if (error) {
        throw toApiError(error, response.status);
      }
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error, response } = await api.POST('/api/auth/logout');

      // 401 = session už neexistuje, takže cíl (být odhlášený) je splněný.
      // Jiná chyba znamená, že server uživatele pořád drží přihlášeného – UI nesmí tvrdit opak.
      if (error && response.status !== 401) {
        throw toApiError(error, response.status);
      }

      invalidateCsrfToken();
    },
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me, null);
      queryClient.removeQueries({ queryKey: ['trips'] });
    },
  });
}
