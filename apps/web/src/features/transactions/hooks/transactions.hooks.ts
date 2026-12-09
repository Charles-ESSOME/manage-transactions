import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../../shared/http/api-error';
import { useToast } from '../../../shared/ui/toast';
import {
  createTransaction, decideTransaction, getTransaction, getTransactions,
  type CreateTransactionInput, type TransactionFilters,
} from '../api/transactions.api';

export const transactionKeys = {
  all: ['transactions'] as const,
  lists: () => [...transactionKeys.all, 'list'] as const,
  list: (filters: TransactionFilters) => [...transactionKeys.lists(), filters] as const,
  details: () => [...transactionKeys.all, 'detail'] as const,
  detail: (id: string) => [...transactionKeys.details(), id] as const,
};

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: transactionKeys.list(filters),
    queryFn: ({ signal }) => getTransactions(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: transactionKeys.detail(id),
    queryFn: ({ signal }) => getTransaction(id, signal),
    staleTime: 10_000,
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CreateTransactionInput; idempotencyKey: string }) =>
      createTransaction(input, idempotencyKey),
    onSuccess: async (transaction) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.detail(transaction.id) }),
      ]);
      notify('Transaction created successfully.', 'success');
    },
  });
}

function useDecision(id: string, decision: 'approve' | 'reject') {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  return useMutation({
    mutationFn: (reason?: string) => decideTransaction(id, decision, reason),
    onSuccess: async (transaction) => {
      queryClient.setQueryData(transactionKeys.detail(id), transaction);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.lists() }),
      ]);
      notify(decision === 'approve' ? 'Transaction approved.' : 'Transaction rejected.', 'success');
    },
    onError: async (error: unknown) => {
      if (error instanceof ApiError && error.status === 409 && error.code === 'INVALID_STATUS_TRANSITION') {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: transactionKeys.detail(id) }),
          queryClient.invalidateQueries({ queryKey: transactionKeys.lists() }),
        ]);
      }
    },
  });
}

export function useApproveTransaction(id: string) {
  return useDecision(id, 'approve');
}

export function useRejectTransaction(id: string) {
  return useDecision(id, 'reject');
}
