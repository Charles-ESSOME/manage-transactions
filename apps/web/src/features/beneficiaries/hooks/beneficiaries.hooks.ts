import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../../../shared/http/api-error';
import { useToast } from '../../../shared/ui/toast';
import {
  createBeneficiary,
  deleteBeneficiary,
  getBeneficiaries,
  getBeneficiary,
  updateBeneficiary,
  type BeneficiaryFilters,
} from '../api/beneficiaries.api';
import type { CreateBeneficiaryInput } from '../schemas/beneficiary.schemas';

export const beneficiaryKeys = {
  all: ['beneficiaries'] as const,
  list: (filters: BeneficiaryFilters) => ['beneficiaries', 'list', filters] as const,
  detail: (id: string) => ['beneficiaries', 'detail', id] as const,
};

export function useBeneficiaries(filters: BeneficiaryFilters) {
  return useQuery({
    queryKey: beneficiaryKeys.list(filters),
    queryFn: ({ signal }) => getBeneficiaries(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useBeneficiary(id: string) {
  return useQuery({
    queryKey: beneficiaryKeys.detail(id),
    queryFn: ({ signal }) => getBeneficiary(id, signal),
    enabled: Boolean(id),
  });
}

export function useCreateBeneficiary() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  return useMutation({
    mutationFn: (input: CreateBeneficiaryInput) => createBeneficiary(input),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: beneficiaryKeys.all });
      notify(`Bénéficiaire « ${created.name} » enregistré.`);
    },
    onError: (error) => {
      notify(errorMessage(error), 'error');
    },
  });
}

export function useUpdateBeneficiary() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateBeneficiaryInput }) => updateBeneficiary(id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: beneficiaryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      notify(`Bénéficiaire « ${updated.name} » mis à jour.`);
    },
    onError: (error) => {
      notify(errorMessage(error), 'error');
    },
  });
}

export function useDeleteBeneficiary() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  return useMutation({
    mutationFn: (id: string) => deleteBeneficiary(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: beneficiaryKeys.all });
      notify('Bénéficiaire supprimé.');
    },
    onError: (error) => {
      notify(errorMessage(error), 'error');
    },
  });
}
