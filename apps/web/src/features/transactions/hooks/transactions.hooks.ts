import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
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
    staleTime: 15_000,
    retry: false,
  });
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: transactionKeys.detail(id),
    queryFn: ({ signal }) => getTransaction(id, signal),
    staleTime: 10_000,
    retry: false,
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { notify } = useToast();
  return useMutation({
    mutationFn: (input: CreateTransactionInput) => createTransaction(input),
    onSuccess: async (transaction) => {
      queryClient.setQueryData(transactionKeys.detail(transaction.id), transaction);
      await queryClient.invalidateQueries({ queryKey: transactionKeys.lists() });
      notify('Transaction créée avec succès.', 'success');
      await navigate(`/transactions/${transaction.id}`);
    },
  });
}

export function useDecideTransaction(id: string) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  return useMutation({
    mutationFn: ({ decision, reason }: { decision: 'approve' | 'reject'; reason?: string }) =>
      decideTransaction(id, decision, reason),
    onSuccess: async (transaction) => {
      queryClient.setQueryData(transactionKeys.detail(id), transaction);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.lists() }),
      ]);
      notify('Décision enregistrée.', 'success');
    },
    onError: async (error: unknown) => {
      if (error instanceof ApiError && error.status === 409) {
        await queryClient.invalidateQueries({ queryKey: transactionKeys.detail(id) });
        await queryClient.invalidateQueries({ queryKey: transactionKeys.lists() });
        notify('Cette transaction a déjà été traitée. Les informations ont été actualisées.', 'error');
        return;
      }
      notify(error instanceof Error ? error.message : 'La décision a échoué.', 'error');
    },
  });
}
