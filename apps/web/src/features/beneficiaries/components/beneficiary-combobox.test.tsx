import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../test/render';
import type { Beneficiary, BeneficiaryPage } from '../schemas/beneficiary.schemas';

const getBeneficiaries = vi.fn();
const createBeneficiary = vi.fn();

vi.mock('../api/beneficiaries.api', () => ({
  getBeneficiaries: (...args: unknown[]) => getBeneficiaries(...args),
  createBeneficiary: (...args: unknown[]) => createBeneficiary(...args),
}));

const { BeneficiaryCombobox } = await import('./beneficiary-combobox');

const sampleBeneficiary: Beneficiary = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Awa Ndiaye',
  channel: 'MOBILE_MONEY',
  accountNumber: '+221 77 412 88 90',
  provider: 'Wave',
  country: 'SN',
  email: 'awa@example.sn',
  notes: null,
  transactionsCount: 2,
  createdAt: '2026-12-09T08:00:00.000Z',
  updatedAt: '2026-12-09T08:00:00.000Z',
};

function pageOf(data: Beneficiary[]): BeneficiaryPage {
  return { data, meta: { page: 1, limit: 15, total: data.length, totalPages: 1 } };
}

describe('BeneficiaryCombobox', () => {
  it('permet de sélectionner un bénéficiaire existant depuis la liste', async () => {
    getBeneficiaries.mockResolvedValue(pageOf([sampleBeneficiary]));
    const onChangeText = vi.fn();
    const onSelectBeneficiary = vi.fn();

    renderWithProviders(
      <BeneficiaryCombobox
        id="counterparty"
        value=""
        selectedBeneficiary={null}
        onChangeText={onChangeText}
        onSelectBeneficiary={onSelectBeneficiary}
      />,
    );

    const input = screen.getByRole('combobox');
    fireEvent.focus(input);

    const option = await screen.findByRole('option', { name: /Awa Ndiaye/i });
    fireEvent.click(option);

    expect(onSelectBeneficiary).toHaveBeenCalledWith(sampleBeneficiary);
    expect(onChangeText).toHaveBeenCalledWith('Awa Ndiaye');
  });

  it('permet de créer et valider un nouveau bénéficiaire directement dans le champ', async () => {
    const created: Beneficiary = {
      ...sampleBeneficiary,
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Boutique Akwa',
      accountNumber: '+237 6 99 00 11 22',
      provider: 'Orange Money',
      country: 'CM',
      transactionsCount: 0,
    };
    getBeneficiaries.mockResolvedValue(pageOf([]));
    createBeneficiary.mockResolvedValue(created);
    const onChangeText = vi.fn();
    const onSelectBeneficiary = vi.fn();

    renderWithProviders(
      <BeneficiaryCombobox
        id="counterparty"
        value="Boutique Akwa"
        selectedBeneficiary={null}
        onChangeText={onChangeText}
        onSelectBeneficiary={onSelectBeneficiary}
      />,
    );

    fireEvent.focus(screen.getByRole('combobox'));
    const createTrigger = await screen.findByRole('button', {
      name: /Créer « Boutique Akwa » comme nouveau bénéficiaire/i,
    });
    fireEvent.click(createTrigger);

    fireEvent.change(screen.getByLabelText(/Numéro Mobile Money/i), {
      target: { value: '+237 6 99 00 11 22' },
    });
    fireEvent.change(screen.getByLabelText(/Opérateur/i), {
      target: { value: 'Orange Money' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Valider le bénéficiaire/i }));

    await waitFor(() => {
      expect(createBeneficiary).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Boutique Akwa',
        channel: 'MOBILE_MONEY',
        accountNumber: '+237 6 99 00 11 22',
        provider: 'Orange Money',
      }));
    });
    expect(onSelectBeneficiary).toHaveBeenCalledWith(created);
  });
});
